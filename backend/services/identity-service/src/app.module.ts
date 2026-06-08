import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtAuthGuard, PrismaService } from "@drivingschool/common";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"]
    })
  ],
  controllers: [IdentityController],
  providers: [IdentityService, PrismaService, JwtAuthGuard]
})
export class AppModule {}
