import type { Metadata } from "next";
import { PurchasedLibraryClient } from "@/components/purchased-library-client";

export const metadata: Metadata = {
  title: "Project Download Library",
  robots: { index: false, follow: false },
};

export default async function PurchasedLibraryPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <PurchasedLibraryClient productId={productId} />;
}
