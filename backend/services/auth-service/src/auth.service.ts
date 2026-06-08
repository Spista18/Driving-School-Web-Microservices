import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AppRole, signInternalToken } from "@drivingschool/common";
import { FirebaseAdminService } from "./firebase-admin.service";

interface IdentityUserProfile {
  id: string;
  firebaseUid: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
  role: AppRole;
  schoolId: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly firebaseAdminService: FirebaseAdminService
  ) {}

  async loginWithGoogle(firebaseIdToken?: string) {
    if (!firebaseIdToken) {
      throw new BadRequestException("firebaseIdToken is required");
    }

    const decodedToken = await this.firebaseAdminService.verifyIdToken(firebaseIdToken);

    if (!decodedToken.email) {
      throw new UnauthorizedException("Firebase token does not contain an email address");
    }

    const user = await this.upsertIdentityUser({
      firebaseUid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name ?? decodedToken.email,
      photoUrl: decodedToken.picture ?? null
    });
    const token = signInternalToken(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        schoolId: user.schoolId
      },
      this.configService.get<string>("JWT_SECRET") ?? ""
    );

    return {
      token,
      user
    };
  }

  private async upsertIdentityUser(payload: {
    firebaseUid: string;
    email: string;
    name: string;
    photoUrl: string | null;
  }): Promise<IdentityUserProfile> {
    const identityServiceUrl = this.configService.get<string>("IDENTITY_SERVICE_URL");

    if (!identityServiceUrl) {
      throw new BadGatewayException("IDENTITY_SERVICE_URL is not configured");
    }

    const response = await fetch(new URL("/internal/users/upsert", identityServiceUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new BadGatewayException(`Identity service failed with ${response.status}: ${await response.text()}`);
    }

    return response.json() as Promise<IdentityUserProfile>;
  }
}
