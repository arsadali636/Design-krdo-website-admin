import { Global, Module } from "@nestjs/common";
import { S3CompatibleStorageProvider } from "./s3-storage.provider";
import { STORAGE_PROVIDER } from "./storage.constants";

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useClass: S3CompatibleStorageProvider,
    },
    S3CompatibleStorageProvider,
  ],
  exports: [STORAGE_PROVIDER, S3CompatibleStorageProvider],
})
export class StorageModule {}
