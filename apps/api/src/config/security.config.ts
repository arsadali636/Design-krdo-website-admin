import type { INestApplication } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import helmet from "helmet";

/**
 * Configures Express reverse-proxy IP handling and Helmet security headers.
 * Keeps Swagger UI functional in non-production while enforcing strict API CSP in production.
 */
export function configureSecurityMiddleware(
  app: INestApplication,
  configService: ConfigService<AppEnv, true>,
): void {
  const nodeEnv = configService.get("NODE_ENV", { infer: true });
  const trustProxyHops = configService.get("TRUST_PROXY_HOPS", { infer: true });
  const isProduction = nodeEnv === "production";

  const httpAdapter = app.getHttpAdapter();
  const instance = httpAdapter?.getInstance?.() as
    | { set?: (key: string, val: unknown) => void }
    | undefined;
  if (typeof instance?.set === "function") {
    instance.set("trust proxy", trustProxyHops > 0 ? trustProxyHops : false);
  }

  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'none'"],
              frameAncestors: ["'none'"],
              baseUri: ["'none'"],
              formAction: ["'none'"],
            },
          }
        : {
            // Allow Swagger UI inline assets in non-production while still guarding framing
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", "data:"],
              frameAncestors: ["'none'"],
            },
          },
      crossOriginResourcePolicy: { policy: "cross-origin" },
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "no-referrer" },
      hsts: isProduction
        ? {
            maxAge: 31536000,
            includeSubDomains: true,
          }
        : false,
    }),
  );
}
