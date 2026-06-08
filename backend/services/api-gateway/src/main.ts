import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const frontendOrigin = configService.get<string>("FRONTEND_ORIGIN") ?? "http://localhost:5173";

  app.enableCors({
    origin: [frontendOrigin, "http://localhost:5173"],
    credentials: true,
    allowedHeaders: ["Authorization", "Content-Type"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });

  const port = Number(configService.get<string>("PORT") ?? 8080);
  await app.listen(port, "0.0.0.0");
}

bootstrap();
