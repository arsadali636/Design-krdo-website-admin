import { Global, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { prisma } from "@designkardo/db";

export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client = prisma;

  async onModuleInit() {
    await this.client.$connect();
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }

  async ping(): Promise<number> {
    const start = Date.now();
    await this.client.$queryRawUnsafe("SELECT 1");
    return Date.now() - start;
  }
}

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
