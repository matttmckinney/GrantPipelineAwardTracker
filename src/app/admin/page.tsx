import type { Metadata } from "next";
import { Admin } from "@/components/access/Admin";

export const metadata: Metadata = { title: "Access requests", robots: { index: false } };

export default function AdminPage() {
  return <Admin />;
}
