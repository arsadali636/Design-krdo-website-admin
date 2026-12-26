-- Enforce at most one primary elevation per product even under concurrent updates.
CREATE UNIQUE INDEX "product_assets_primary_elevation_uidx"
ON "product_assets" ("product_id")
WHERE "is_primary_elevation" = true;
