import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtAuthGuard, PrismaService } from "@drivingschool/common";
import { CalendarController } from "./calendar.controller";
import { CalendarService } from "./calendar.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"]
    })
  ],
  controllers: [CalendarController],
  providers: [CalendarService, PrismaService, JwtAuthGuard]
})
export class AppModule {}
