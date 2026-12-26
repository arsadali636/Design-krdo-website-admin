-- CreateEnum
CREATE TYPE "TestAccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');

-- AlterEnum
ALTER TYPE "EntitlementGrantSource" ADD VALUE 'TEST_ACCESS';

-- CreateTable
CREATE TABLE "test_access_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "status" "TestAccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "customer_note" VARCHAR(300),
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "decision_reason" VARCHAR(300),
    "entitlement_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "test_access_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "test_access_requests_user_id_product_id_status_idx" ON "test_access_requests"("user_id", "product_id", "status");

-- CreateIndex
CREATE INDEX "test_access_requests_order_id_idx" ON "test_access_requests"("order_id");

-- CreateIndex
CREATE INDEX "test_access_requests_status_created_at_idx" ON "test_access_requests"("status", "created_at");

-- AddForeignKey
ALTER TABLE "test_access_requests" ADD CONSTRAINT "test_access_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_access_requests" ADD CONSTRAINT "test_access_requests_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_access_requests" ADD CONSTRAINT "test_access_requests_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_access_requests" ADD CONSTRAINT "test_access_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_access_requests" ADD CONSTRAINT "test_access_requests_entitlement_id_fkey" FOREIGN KEY ("entitlement_id") REFERENCES "entitlements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce at most one PENDING test access request per (user_id, product_id)
CREATE UNIQUE INDEX "test_access_requests_pending_user_product_uidx"
ON "test_access_requests" ("user_id", "product_id")
WHERE "status" = 'PENDING';
