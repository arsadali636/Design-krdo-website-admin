-- Enforce at most one ACTIVE entitlement per (user_id, product_id),
-- while allowing historical REVOKED or EXPIRED entitlements for repeat/re-purchases.
CREATE UNIQUE INDEX "entitlements_active_user_product_uidx"
ON "entitlements" ("user_id", "product_id")
WHERE "status" = 'ACTIVE';
