import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WebProviders } from "@/components/web-providers";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_WEB_URL || "https://designkardo.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "DesignKardo — Architectural House Plans, 3D Elevations & Drawings",
    template: "%s | DesignKardo",
  },
  description:
    "India-focused architectural marketplace for ready-made house plans, 3D exterior elevations, working drawings, electrical, RCP, structural, PDF and DWG packages.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "DesignKardo",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <WebProviders>
          <SiteHeader />
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </WebProviders>
      </body>
    </html>
  );
}
