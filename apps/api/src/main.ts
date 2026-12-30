import "reflect-metadata";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { AppEnv } from "@designkardo/validation";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { StructuredLoggerService } from "./common/logger/structured-logger.service";
import { configureSecurityMiddleware } from "./config/security.config";

async function bootstrap() {
  const logger = new StructuredLoggerService();
  const app = await NestFactory.create(AppModule, {
    logger,
    bufferLogs: true,
    rawBody: true,
  });

  const configService = app.get(ConfigService<AppEnv, true>);
  const port = configService.get("API_PORT", { infer: true });
  const nodeEnv = configService.get("NODE_ENV", { infer: true });
  const allowedOrigins = configService
    .get("CORS_ALLOWED_ORIGINS", { infer: true })
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  configureSecurityMiddleware(app, configService);
  app.use(cookieParser());

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  });

  app.setGlobalPrefix("api");
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: "1",
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  if (nodeEnv !== "production") {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("DesignKardo API")
      .setDescription("Architecture & interior design marketplace API")
      .setVersion("1.0")
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("api/docs", app, document);
  }

  await app.listen(port);
  logger.log(`DesignKardo API listening on port ${port}`, "Bootstrap");
}

void bootstrap();
