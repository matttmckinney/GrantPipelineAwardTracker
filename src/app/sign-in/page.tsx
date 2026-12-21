import type { Metadata } from "next";
import Link from "@/components/Go";
import { Footer, PageHead } from "@/components/Chrome";
import { SignInForm } from "@/components/access/AccessForms";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <>
      <PageHead chip="Grant Pipeline" title="Sign in" lead="Use the email and password you chose when you requested access." />
      <section className="band tight">
        <div className="in two">
          <SignInForm />
          <div>
            <h3>New here?</h3>
            <p className="note">Access is by approval. <Link href="/request-access">Request access</Link> and we&apos;ll be in touch.</p>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
