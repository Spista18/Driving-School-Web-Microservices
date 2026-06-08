import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService, decryptSecret, encryptSecret } from "@drivingschool/common";
import { google } from "googleapis";

const CALENDAR_SCOPES = ["https://www.googleapis.com/auth/calendar", "openid", "email"];

@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {}

  async getConnectionStatus(userId: string) {
    const token = await this.prisma.googleCalendarToken.findUnique({
      where: { userId },
      select: {
        id: true,
        email: true,
        scope: true,
        expiryDate: true,
        updatedAt: true
      }
    });

    return {
      connected: Boolean(token),
      email: token?.email ?? null,
      scopes: token?.scope ? token.scope.split(/\s+/).filter(Boolean) : null
    };
  }

  getOAuthUrl(userId: string, state?: string) {
    const client = this.createOAuth2Client();
    const url = client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: CALENDAR_SCOPES,
      state: state ?? userId
    });

    return { url };
  }

  async exchangeOAuthCode(
    userId: string,
    input: {
      code?: string;
      redirectUri?: string;
      state?: string;
    }
  ) {
    if (!input.code) {
      throw new BadRequestException("OAuth code is required");
    }

    const client = this.createOAuth2Client(input.redirectUri);
    const { tokens } = await client.getToken(input.code);
    const existing = await this.prisma.googleCalendarToken.findUnique({ where: { userId } });
    const refreshToken = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token, this.getEncryptionSecret())
      : existing?.refreshToken;
    const email = tokens.access_token ? await this.getGoogleAccountEmail(client, tokens.access_token, existing?.email ?? null) : existing?.email ?? null;

    if (!refreshToken) {
      throw new BadRequestException("Google did not return a refresh token. Re-authorize with consent prompt.");
    }

    await this.prisma.googleCalendarToken.upsert({
      where: { userId },
      update: {
        accessToken: tokens.access_token ?? existing?.accessToken ?? null,
        refreshToken,
        email,
        scope: tokens.scope ?? existing?.scope ?? null,
        tokenType: tokens.token_type ?? existing?.tokenType ?? null,
        expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : existing?.expiryDate ?? null
      },
      create: {
        userId,
        accessToken: tokens.access_token ?? null,
        refreshToken,
        email,
        scope: tokens.scope ?? CALENDAR_SCOPES.join(" "),
        tokenType: tokens.token_type ?? "Bearer",
        expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null
      },
      select: {
        id: true
      }
    });

    return {
      connected: true
    };
  }

  async disconnect(userId: string) {
    await this.prisma.googleCalendarToken.deleteMany({
      where: { userId }
    });

    return {
      connected: false
    };
  }

  async getFreeBusy(
    userId: string,
    input: {
      calendarId?: string;
      timeMin?: string;
      timeMax?: string;
    }
  ) {
    if (!input.timeMin || !input.timeMax) {
      throw new BadRequestException("timeMin and timeMax are required");
    }

    const timeMin = this.parseDate(input.timeMin, "timeMin");
    const timeMax = this.parseDate(input.timeMax, "timeMax");

    if (timeMin >= timeMax) {
      throw new BadRequestException("timeMin must be before timeMax");
    }

    const calendar = await this.createAuthorizedCalendar(userId);
    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: [{ id: input.calendarId ?? "primary" }]
      }
    });

    return response.data;
  }

  async createLessonEvent(userId: string, lessonId: string, calendarId = "primary") {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        instructor: {
          select: {
            email: true,
            name: true
          }
        },
        student: {
          select: {
            email: true,
            name: true
          }
        }
      }
    });

    if (!lesson) {
      throw new NotFoundException("Lesson not found");
    }

    const calendar = await this.createAuthorizedCalendar(userId);
    const response = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: `Driving lesson with ${lesson.student.name ?? lesson.student.email}`,
        description: lesson.notes ?? undefined,
        start: {
          dateTime: lesson.startAt.toISOString()
        },
        end: {
          dateTime: lesson.endAt.toISOString()
        },
        attendees: [
          { email: lesson.instructor.email, displayName: lesson.instructor.name ?? undefined },
          { email: lesson.student.email, displayName: lesson.student.name ?? undefined }
        ]
      }
    });

    const eventId = response.data.id ?? null;

    if (eventId) {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { calendarEventId: eventId }
      });
    }

    return {
      eventId,
      htmlLink: response.data.htmlLink ?? null
    };
  }

  private async createAuthorizedCalendar(userId: string) {
    const token = await this.prisma.googleCalendarToken.findUnique({
      where: { userId }
    });

    if (!token) {
      throw new BadRequestException("Google Calendar is not connected for this user");
    }

    const client = this.createOAuth2Client();
    client.setCredentials({
      access_token: token.accessToken ?? undefined,
      refresh_token: decryptSecret(token.refreshToken, this.getEncryptionSecret()),
      expiry_date: token.expiryDate?.getTime()
    });

    return google.calendar({
      version: "v3",
      auth: client
    });
  }

  private async getGoogleAccountEmail(client: ReturnType<CalendarService["createOAuth2Client"]>, accessToken: string, fallback: string | null) {
    try {
      const tokenInfo = await client.getTokenInfo(accessToken);
      return tokenInfo.email ?? fallback;
    } catch {
      return fallback;
    }
  }

  private createOAuth2Client(redirectUriOverride?: string) {
    const clientId = this.configService.get<string>("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = this.configService.get<string>("GOOGLE_OAUTH_CLIENT_SECRET");
    const redirectUri = redirectUriOverride ?? this.configService.get<string>("GOOGLE_OAUTH_REDIRECT_URI");

    if (!clientId || !clientSecret || !redirectUri) {
      throw new BadRequestException("Google OAuth environment variables are not configured");
    }

    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  private getEncryptionSecret() {
    return this.configService.get<string>("JWT_SECRET") ?? "";
  }

  private parseDate(value: string, field: string): Date {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${field} must be a valid ISO date`);
    }

    return date;
  }
}
