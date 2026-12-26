import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { validateApiEnv } from "./config/env.config";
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
})
export class AppModule {}
