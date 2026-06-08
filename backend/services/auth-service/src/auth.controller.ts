import { Body, Controller, Get, Post } from "@nestjs/common";
import { health } from "@drivingschool/common";
import { AuthService } from "./auth.service";

interface GoogleAuthBody {
  firebaseIdToken?: string;
}

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get("health")
  getHealth() {
    return health("auth-service");
  }

  @Get("auth/health")
  getAuthHealth() {
    return health("auth-service");
  }

  @Post("auth/google")
  loginWithGoogle(@Body() body: GoogleAuthBody) {
    return this.authService.loginWithGoogle(body.firebaseIdToken);
  }
}
