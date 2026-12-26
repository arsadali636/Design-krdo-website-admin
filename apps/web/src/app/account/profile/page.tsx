import type { Metadata } from "next";
import { AccountProfileClient } from "@/components/account-profile-client";

export const metadata: Metadata = {
  title: "Profile & Security",
  robots: { index: false, follow: false },
};

export default function AccountProfilePage() {
  return <AccountProfileClient />;
}
