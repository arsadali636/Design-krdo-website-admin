-- CreateEnum
CREATE TYPE "PaymentRefundStatus" AS ENUM ('PROCESSED', 'FAILED');

-- AlterTable
ALTER TABLE "payment_attempts" ADD COLUMN     "refunded_amount_paise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "payment_webhook_events" ADD COLUMN     "lease_expires_at" TIMESTAMPTZ(6),
ADD COLUMN     "processing_started_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "payment_refunds" (
    "id" UUID NOT NULL,
    "payment_attempt_id" UUID NOT NULL,
    "provider" "PaymentProviderType" NOT NULL,
    "provider_refund_id" VARCHAR(128) NOT NULL,
    "provider_payment_id" VARCHAR(128) NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "status" "PaymentRefundStatus" NOT NULL DEFAULT 'PROCESSED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_refunds_payment_attempt_id_created_at_idx" ON "payment_refunds"("payment_attempt_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_refunds_provider_provider_refund_id_key" ON "payment_refunds"("provider", "provider_refund_id");

-- AddForeignKey
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_payment_attempt_id_fkey" FOREIGN KEY ("payment_attempt_id") REFERENCES "payment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
