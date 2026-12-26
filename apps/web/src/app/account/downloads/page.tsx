import type { Metadata } from "next";
import { AccountDownloadsClient } from "@/components/account-downloads-client";

export const metadata: Metadata = {
  title: "Download History",
  robots: { index: false, follow: false },
};

export default function AccountDownloadsPage() {
  return <AccountDownloadsClient />;
}
