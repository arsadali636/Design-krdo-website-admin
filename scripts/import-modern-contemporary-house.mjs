import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const argon2 = require("/Users/apple/P Data/designkardo/apps/api/node_modules/argon2");
const { PrismaClient, UserRole } = require("/Users/apple/P Data/designkardo/packages/db/node_modules/@prisma/client");

const API_URL = process.env.IMPORT_API_URL || "http://localhost:4000/api/v1";
const DB_URL =
  process.env.IMPORT_DATABASE_URL ||
  "postgresql://designkardo_staging:designkardo_staging_pw@localhost:5433/designkardo_staging?schema=public";
const ASSETS_DIR = path.resolve(
  "/Users/apple/P Data/designkardo/docs/product-import/modern-contemporary-house",
);

const PRODUCT_SLUG = "modern-contemporary-30x69-house-plan";
const PRODUCT_TITLE = "Modern Contemporary 30 × 69.5 ft Residential House Plan";
const PRODUCT_SHORT_SUMMARY =
  "A contemporary residential house design for a 30 × 69.5 ft plot with 3D exterior elevation and supporting technical drawings.";
const PRODUCT_DESCRIPTION =
  "A contemporary multi-level residential house design featuring a modern exterior elevation, organized living spaces, bedrooms, kitchen, dining area, terrace and supporting architectural drawings.";

// Note: CreateProductDto requires pricePaise >= 100 (INR 1.00 placeholder).
// Business price confirmation is pending and editable in Admin Product Editor.
const PLACEHOLDER_PRICE_PAISE = 100;

const ASSET_SPECS = [
  {
    fileName: "Elevation View(2).webp",
    title: "3D Exterior Elevation View",
    category: "EXTERIOR_3D",
    visibilityPolicy: "PUBLIC_PREVIEW",
    mimeType: "image/webp",
    fileExtension: "webp",
    displayOrder: 1,
    isPrimaryElevation: true,
    approvePublic: true,
  },
  {
    fileName: "GF(2).pdf",
    title: "Ground Floor Plan",
    category: "FLOOR_PLAN",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 2,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "FF(1).pdf",
    title: "First Floor Plan",
    category: "FLOOR_PLAN",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 3,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "Column Layout(2).pdf",
    title: "Column Layout",
    category: "STRUCTURAL_DRAWING",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 4,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "Footing Layout(2).pdf",
    title: "Footing Layout",
    category: "FOUNDATION_DETAIL",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 5,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "False Ceiling Layout(1).pdf",
    title: "False Ceiling Layout",
    category: "OTHER",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 6,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "RCP Layout(2).pdf",
    title: "Reflected Ceiling Plan (RCP) Layout",
    category: "RCP",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 7,
    isPrimaryElevation: false,
    approvePublic: false,
  },
  {
    fileName: "Switch Board Layout(2).pdf",
    title: "Switch Board Layout",
    category: "ELECTRICAL_LAYOUT",
    visibilityPolicy: "PURCHASE_ONLY",
    mimeType: "application/pdf",
    fileExtension: "pdf",
    displayOrder: 8,
    isPrimaryElevation: false,
    approvePublic: false,
  },
];

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function httpMinioRequest(presignedUrl, method, bodyBuffer = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(presignedUrl);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 9000,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: {
          host: parsed.host,
          ...extraHeaders,
          ...(bodyBuffer ? { "content-length": bodyBuffer.byteLength } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks),
            headers: res.headers,
          }),
        );
      },
    );
    req.on("error", reject);
    if (bodyBuffer) req.write(bodyBuffer);
    req.end();
  });
}

class CookieClient {
  constructor(origin) {
    this.origin = origin;
    this.cookies = new Map();
  }
  updateCookies(res) {
    const setCookies = res.headers.getSetCookie?.() ?? [];
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      if (!pair) continue;
      const eqIdx = pair.indexOf("=");
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (val === "") this.cookies.delete(name);
      else this.cookies.set(name, val);
    }
  }
  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  async request(urlPath, options = {}) {
    const method = (options.method ?? "GET").toUpperCase();
    const headers = new Headers(options.headers ?? {});
    headers.set("Origin", this.origin);
    if (this.cookies.size > 0) headers.set("Cookie", this.cookieHeader());
    if (options.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
      const csrf = this.cookies.get("dk_csrf");
      if (csrf) headers.set("X-CSRF-Token", csrf);
    }
    const res = await fetch(`${API_URL}${urlPath}`, { ...options, method, headers });
    this.updateCookies(res);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, json };
  }
}

async function pollAssetReady(adminClient, productId, assetId) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    const res = await adminClient.request(`/admin/products/${productId}/assets`);
    if (res.status === 200 && Array.isArray(res.json)) {
      const found = res.json.find((a) => a.id === assetId);
      if (found && (found.uploadStatus === "READY" || found.uploadStatus === "REJECTED")) {
        return found;
      }
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  throw new Error(`Timed out waiting for asset ${assetId}`);
}

async function main() {
  const db = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  await db.$connect();

  const tempAdminEmail = `import-admin-${Date.now()}@designkardo.local`;
  const tempAdminPass = `ImpAdm_${Date.now()}!`;
  let tempAdminId = null;

  try {
    const hash = await argon2.hash(tempAdminPass, { type: argon2.argon2id });
    const adminUser = await db.user.create({
      data: {
        email: tempAdminEmail,
        name: "Catalog Import Admin",
        passwordHash: hash,
        role: UserRole.ADMIN,
      },
    });
    tempAdminId = adminUser.id;

    const adminClient = new CookieClient("http://localhost:3001");
    await adminClient.request("/auth/csrf");
    const loginRes = await adminClient.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: tempAdminEmail, password: tempAdminPass }),
    });
    assert.equal(loginRes.status, 200, "Admin login must succeed");

    // 1. Ensure category exists (idempotent)
    const catsRes = await adminClient.request("/categories");
    assert.equal(catsRes.status, 200);
    let category = catsRes.json.find((c) => c.slug === "modern-contemporary");
    if (!category) {
      const createCat = await adminClient.request("/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          slug: "modern-contemporary",
          name: "Modern Contemporary",
          description: "Contemporary residential architectural packages",
          displayOrder: 1,
        }),
      });
      assert.equal(createCat.status, 201, "Category creation must succeed");
      category = createCat.json;
    }

    // 2. Check whether product already exists by slug (idempotent)
    const listRes = await adminClient.request(`/admin/products?page=1`);
    assert.equal(listRes.status, 200);
    let product = listRes.json.items.find((p) => p.slug === PRODUCT_SLUG);

    if (!product) {
      const createProd = await adminClient.request("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          categoryId: category.id,
          slug: PRODUCT_SLUG,
          title: PRODUCT_TITLE,
          shortSummary: PRODUCT_SHORT_SUMMARY,
          description: PRODUCT_DESCRIPTION,
          pricePaise: PLACEHOLDER_PRICE_PAISE,
          plotWidthFt: 30,
          plotLengthFt: 69.5,
          vastuCompliant: false,
        }),
      });
      assert.equal(
        createProd.status,
        201,
        `Product creation failed: ${JSON.stringify(createProd.json)}`,
      );
      product = createProd.json;
      console.log(`Created DRAFT product: ${product.id} (${product.slug})`);
    } else {
      console.log(`Found existing product: ${product.id} (${product.slug})`);
    }

    // 3. Upload missing assets via initiate-upload -> MinIO PUT -> complete -> poll READY
    const existingAssetsRes = await adminClient.request(
      `/admin/products/${product.id}/assets`,
    );
    assert.equal(existingAssetsRes.status, 200);
    const existingAssets = existingAssetsRes.json;

    const importedAssets = [];
    for (const spec of ASSET_SPECS) {
      const already = existingAssets.find(
        (a) =>
          a.originalFileName === spec.fileName && a.uploadStatus === "READY",
      );
      if (already) {
        importedAssets.push(already);
        continue;
      }

      const filePath = path.join(ASSETS_DIR, spec.fileName);
      const buf = await fs.readFile(filePath);
      const checksum = sha256(buf);

      const initRes = await adminClient.request(
        `/admin/products/${product.id}/assets/initiate-upload`,
        {
          method: "POST",
          body: JSON.stringify({
            category: spec.category,
            title: spec.title,
            visibilityPolicy: spec.visibilityPolicy,
            displayOrder: spec.displayOrder,
            originalFileName: spec.fileName,
            mimeType: spec.mimeType,
            fileExtension: spec.fileExtension,
            fileSizeBytes: buf.byteLength,
          }),
        },
      );
      assert.equal(
        initRes.status,
        201,
        `Initiate upload failed for ${spec.fileName}: ${JSON.stringify(initRes.json)}`,
      );

      const putRes = await httpMinioRequest(initRes.json.uploadUrl, "PUT", buf, {
        "content-type": spec.mimeType,
      });
      assert.equal(putRes.status, 200, `MinIO PUT failed for ${spec.fileName}`);

      const completeRes = await adminClient.request(
        `/admin/products/${product.id}/assets/${initRes.json.assetId}/complete`,
        {
          method: "POST",
          body: JSON.stringify({ checksumSha256: checksum }),
        },
      );
      assert.equal(completeRes.status, 201);

      const processed = await pollAssetReady(
        adminClient,
        product.id,
        initRes.json.assetId,
      );
      assert.equal(
        processed.uploadStatus,
        "READY",
        `Worker did not mark ${spec.fileName} READY: ${JSON.stringify(processed)}`,
      );

      if (spec.isPrimaryElevation) {
        const primRes = await adminClient.request(
          `/admin/products/${product.id}/assets/${processed.id}/set-primary-elevation`,
          { method: "POST" },
        );
        assert.equal(primRes.status, 201);
      }

      if (spec.approvePublic) {
        const appRes = await adminClient.request(
          `/admin/products/${product.id}/assets/${processed.id}/approve-public`,
          { method: "POST" },
        );
        assert.equal(appRes.status, 201);
      }

      const refreshedList = await adminClient.request(
        `/admin/products/${product.id}/assets`,
      );
      importedAssets.push(
        refreshedList.json.find((a) => a.id === processed.id) ?? processed,
      );
    }

    // 4. Publish product if not already PUBLISHED
    if (product.status !== "PUBLISHED") {
      const pubRes = await adminClient.request(
        `/admin/products/${product.id}/publish`,
        { method: "POST" },
      );
      assert.equal(
        pubRes.status,
        201,
        `Publish failed: ${JSON.stringify(pubRes.json)}`,
      );
      product = pubRes.json;
    }

    console.log(
      JSON.stringify(
        {
          productId: product.id,
          slug: product.slug,
          status: product.status,
          assets: importedAssets.map((a) => ({
            id: a.id,
            originalFileName: a.originalFileName,
            title: a.title,
            category: a.category,
            visibilityPolicy: a.visibilityPolicy,
            uploadStatus: a.uploadStatus,
            isApprovedForPublic: a.isApprovedForPublic,
            isPrimaryElevation: a.isPrimaryElevation,
          })),
        },
        null,
        2,
      ),
    );
  } finally {
    if (tempAdminId) {
      await db.auditLog.deleteMany({ where: { actorUserId: tempAdminId } });
      await db.user.deleteMany({ where: { id: tempAdminId } });
    }
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("IMPORT FAILED:", err);
  process.exit(1);
});
