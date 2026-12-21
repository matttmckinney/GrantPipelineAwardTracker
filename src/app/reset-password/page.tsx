import type { Metadata } from "next";
import { PageHead } from "@/components/Chrome";
import { ResetPasswordForm } from "@/components/access/AccessForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <>
      <PageHead chip="Grant Pipeline" title="Choose a new password" lead="This link works once and expires after 3 days." />
      <section className="band tight"><div className="in" style={{ maxWidth: 560 }}><ResetPasswordForm /></div></section>
    </>
  );
}
