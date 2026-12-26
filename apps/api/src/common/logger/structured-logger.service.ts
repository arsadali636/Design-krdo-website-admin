import { LoggerService } from "@nestjs/common";

export class StructuredLoggerService implements LoggerService {
  private emit(
    level: "info" | "warn" | "error" | "debug" | "verbose",
    message: unknown,
    context?: string,
    trace?: string,
  ) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service: "designkardo-api",
      context: context ?? "Application",
      message: typeof message === "string" ? message : JSON.stringify(message),
      ...(trace ? { trace } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === "error") {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }

  log(message: unknown, context?: string) {
    this.emit("info", message, context);
  }
  error(message: unknown, trace?: string, context?: string) {
    this.emit("error", message, context, trace);
  }
  warn(message: unknown, context?: string) {
    this.emit("warn", message, context);
  }
  debug(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== "production") {
      this.emit("debug", message, context);
    }
  }
  verbose(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== "production") {
      this.emit("verbose", message, context);
    }
  }
}
