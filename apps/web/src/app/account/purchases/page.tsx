import type { Metadata } from "next";
import { AccountPurchasesClient } from "@/components/account-purchases-client";

export const metadata: Metadata = {
  title: "My Purchases",
  robots: { index: false, follow: false },
};

export default function AccountPurchasesPage() {
  return <AccountPurchasesClient />;
}
