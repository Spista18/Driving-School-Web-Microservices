import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtAuthGuard, PrismaService } from "@drivingschool/common";
import { LessonController } from "./lesson.controller";
import { LessonService } from "./lesson.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"]
    })
  ],
  controllers: [LessonController],
  providers: [LessonService, PrismaService, JwtAuthGuard]
})
export class AppModule {}
