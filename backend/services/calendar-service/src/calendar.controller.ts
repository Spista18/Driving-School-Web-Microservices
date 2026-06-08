import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest, JwtAuthGuard, health } from "@drivingschool/common";
import { CalendarService } from "./calendar.service";

interface OAuthExchangeBody {
  code?: string;
  redirectUri?: string;
  state?: string;
}

interface FreeBusyBody {
  calendarId?: string;
  timeMin?: string;
  timeMax?: string;
}

interface CreateLessonEventBody {
  calendarId?: string;
}

@Controller()
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get("health")
  getHealth() {
    return health("calendar-service");
  }

  @Get("calendar/health")
  getCalendarHealth() {
    return health("calendar-service");
  }

  @UseGuards(JwtAuthGuard)
  @Get("calendar/status")
  getStatus(@Req() request: AuthenticatedRequest) {
    return this.calendarService.getConnectionStatus(request.user!.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("calendar/oauth/url")
  getOAuthUrl(@Req() request: AuthenticatedRequest, @Query("state") state?: string) {
    return this.calendarService.getOAuthUrl(request.user!.sub, state);
  }

  @UseGuards(JwtAuthGuard)
  @Post("calendar/oauth/exchange")
  exchangeOAuthCode(@Req() request: AuthenticatedRequest, @Body() body: OAuthExchangeBody) {
    return this.calendarService.exchangeOAuthCode(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("calendar/oauth/disconnect")
  disconnectCalendar(@Req() request: AuthenticatedRequest) {
    return this.calendarService.disconnect(request.user!.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("calendar/freebusy")
  getFreeBusy(@Req() request: AuthenticatedRequest, @Query() query: FreeBusyBody) {
    return this.calendarService.getFreeBusy(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Post("calendar/free-busy")
  getFreeBusyLegacy(@Req() request: AuthenticatedRequest, @Body() body: FreeBusyBody) {
    return this.calendarService.getFreeBusy(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post("calendar/events/lessons/:lessonId")
  createLessonEvent(
    @Req() request: AuthenticatedRequest,
    @Param("lessonId") lessonId: string,
    @Body() body: CreateLessonEventBody
  ) {
    return this.calendarService.createLessonEvent(request.user!.sub, lessonId, body.calendarId);
  }
}
