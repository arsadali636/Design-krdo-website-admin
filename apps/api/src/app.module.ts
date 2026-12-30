import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import type { AppEnv } from "@designkardo/validation";
import { validateApiEnv } from "./config/env.config";
import { ApiThrottlerGuard } from "./modules/security/api-throttler.guard";
import { RedisThrottlerStorage } from "./modules/security/redis-throttler.storage";
import { AssetsModule } from "./modules/assets/assets.module";
import { AuditModule } from "./modules/audit/audit.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CatalogModule } from "./modules/catalog/catalog.module";
import { DownloadsModule } from "./modules/downloads/downloads.module";
import { EntitlementsModule } from "./modules/entitlements/entitlements.module";
import { HealthModule } from "./modules/health/health.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { PrismaModule } from "./modules/prisma/prisma.module";
import { QueueModule } from "./modules/queue/queue.module";
import { StorageModule } from "./modules/storage/storage.module";
import { TestAccessModule } from "./modules/test-access/test-access.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateApiEnv,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => ({
        throttlers: [
          {
            name: "default",
            ttl: configService.get("RATE_LIMIT_GLOBAL_TTL_MS", { infer: true }),
            limit: configService.get("RATE_LIMIT_GLOBAL_LIMIT", { infer: true }),
          },
        ],
        storage: new RedisThrottlerStorage(configService),
      }),
    }),
    PrismaModule,
    AuditModule,
    AuthModule,
    StorageModule,
    QueueModule,
    CatalogModule,
    AssetsModule,
    OrdersModule,
    PaymentsModule,
    EntitlementsModule,
    TestAccessModule,
    DownloadsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ApiThrottlerGuard,
    },
  ],
})
export class AppModule {}
