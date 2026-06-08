import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as admin from "firebase-admin";

@Injectable()
export class FirebaseAdminService {
  constructor(private readonly configService: ConfigService) {
    this.initialize();
  }

  async verifyIdToken(firebaseIdToken: string): Promise<admin.auth.DecodedIdToken> {
    if (!admin.apps.length) {
      throw new UnauthorizedException("Firebase Admin SDK is not configured");
    }

    return admin.auth().verifyIdToken(firebaseIdToken);
  }

  private initialize() {
    if (admin.apps.length) {
      return;
    }

    const projectId = this.configService.get<string>("FIREBASE_PROJECT_ID");
    const credentialsPath = this.configService.get<string>("GOOGLE_APPLICATION_CREDENTIALS");

    if (credentialsPath) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId
      });
      return;
    }

    if (projectId) {
      admin.initializeApp({ projectId });
    }
  }
}
