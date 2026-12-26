# Cross-Subdomain Authentication & Image Processing Architecture

## 1. Cross-Subdomain Authentication Configuration

DesignKardo uses a centralized NestJS authentication authority (`apps/api`) shared across both frontend applications:

| Surface | Production Origin | Local Development Origin |
| :--- | :--- | :--- |
| Customer Website (`apps/web`) | `https://designkardo.com` | `http://localhost:3000` |
| Admin Dashboard (`apps/admin`) | `https://admin.designkardo.com` | `http://localhost:3001` |
| Backend API (`apps/api`) | `https://api.designkardo.com` | `http://localhost:4000` |

### Cookie & Session Settings
- **Session Cookie (`dk_session`)**:
  - `HttpOnly`: `true` (never readable by client-side JavaScript)
  - `Secure`: `true` in production (`https://`), `false` in local HTTP dev
  - `SameSite`: `Lax` (required for cross-subdomain navigation while blocking third-party CSRF on top-level POSTs; state-changing API calls also enforce CSRF token verification)
  - `Domain`: `.designkardo.com` in production (omitted in localhost dev so browsers accept cookies on `localhost`)
  - `Path`: `/`
- **Credentialed CORS (`apps/api`)**:
  - `credentials: true`
  - Explicit origin allowlist (`CORS_ALLOWED_ORIGINS`): `https://designkardo.com`, `https://admin.designkardo.com` (never `*`).
  - Admin-only routes additionally validate that the `Origin` / `Referer` (when present) matches `ADMIN_ORIGIN`.
- **CSRF Protection**:
  - Double-submit / custom-header CSRF token (`dk_csrf` cookie + `X-CSRF-Token` header) verified on all `POST`, `PATCH`, `PUT`, and `DELETE` requests authenticated via session cookie.
- **Next.js Server-Side Cookie Forwarding (SSR / Server Components / Route Handlers)**:
  - Server-side `fetch` calls from `apps/web` or `apps/admin` to `API_ORIGIN` must explicitly forward the incoming `cookie` header from `next/headers` (`cookies()`) and set `cache: "no-store"` on authenticated/entitlement-sensitive requests so user-specific responses are never cached across sessions.

## 2. Image & Asset Processing Requirements

- **Private Originals**: All uploaded files (3D renders, floor plans, working drawings, electrical, RCP, structural, PDF, DWG) are uploaded via presigned PUT to the **private** bucket (`designkardo-private`).
- **Upload Verification**: Before an asset transitions to `READY`, `apps/api` and `apps/worker` verify object presence, size limits, extension allowlist, magic-byte MIME type, and SHA-256 checksum. Incomplete or `REJECTED` assets are never exposed.
- **Derivative Generation (`apps/worker`)**:
  - **Public Previews (`PUBLIC_PREVIEW`)**: Generates optimized WebP and AVIF derivatives (e.g., hero, gallery, card thumbnail) and writes them to the **public** bucket (`designkardo-public`).
  - **Locked Previews (`LOCKED_WITH_PREVIEW`)**: Generates low-resolution, watermarked WebP/AVIF thumbnails and writes them to `designkardo-public`.
  - **Purchase-Only (`PURCHASE_ONLY`)**: Generates no public derivatives; only sanitized metadata (category, title, file type, size) is exposed prior to purchase.
- **Strict Separation**: Original high-resolution assets, PDFs, and DWGs are **never** copied to `designkardo-public` and are served only via short-lived signed GET URLs after backend `Entitlement` verification.
