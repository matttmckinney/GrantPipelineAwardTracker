import type { Metadata } from "next";
import { Footer, PageHead } from "@/components/Chrome";
import { RequestAccessForm } from "@/components/access/AccessForms";

export const metadata: Metadata = { title: "Request access" };

const STEPS = [
  { t: "Request", d: "Tell us who you are and roughly how many grants you apply for, and choose a password." },
  { t: "Approval", d: "Head Start Solutions reviews each request, usually within two business days." },
  { t: "Sign in", d: "Sign in with your email and password. Colleagues who request access under the same organization name share your pipeline." },
  { t: "Set up", d: "Add your SAM.gov expiry and hourly rate in Settings, then add your first opportunity or an award you already hold." },
];

export default function RequestAccessPage() {
  return (
    <>
      <PageHead chip="Grant Pipeline" title="Request access" lead="Grant Pipeline is a Head Start Solutions member tool. Every account is approved by hand, so your pipeline and awards stay private to your organization." />
      <section className="band tight">
        <div className="in two">
          <div>
            <h2>How access works</h2>
            <ol className="flowsteps">
              {STEPS.map((s, i) => (
                <li key={s.t}><span>{i + 1}</span><div><b>{s.t}</b><p>{s.d}</p></div></li>
              ))}
            </ol>
          </div>
          <RequestAccessForm />
        </div>
      </section>
      <Footer />
    </>
  );
}
