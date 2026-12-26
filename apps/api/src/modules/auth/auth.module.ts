import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { CsrfService } from "./csrf.service";
import { CsrfGuard } from "./guards/csrf.guard";
import { PermissionsGuard } from "./guards/permissions.guard";
import { SessionAuthGuard } from "./guards/session-auth.guard";
import { LoginThrottleService } from "./login-throttle.service";
import { PasswordService } from "./password.service";
import { SessionStore } from "./session.store";

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    PasswordService,
    SessionStore,
    LoginThrottleService,
    CsrfService,
    AuthService,
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
  exports: [
    PasswordService,
    SessionStore,
    LoginThrottleService,
    CsrfService,
    AuthService,
  ],
})
export class AuthModule {}
