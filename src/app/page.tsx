import Link from "@/components/Go";
import { Footer } from "@/components/Chrome";

const STEPS = [
  { t: "Decide", d: "Run every opportunity through an eligibility gate and a weighted score. See the staff cost of applying next to what the grant is likely worth." },
  { t: "Plan", d: "One click lays out the application backward from the deadline, in working days, with owners. Squeezed timelines show up before you say yes." },
  { t: "Comply", d: "Enter the award terms once. Every report, closeout, extension and renewal date lands on one calendar, with reminders." },
  { t: "Prove", d: "Each award gets a Trace funder code, so TRACE can show what it cost per outcome when the renewal comes around." },
];

const COMPARE: [string, string, string, string][] = [
  ["Go or no-go score with an eligibility gate", "Worksheet or PDF", "Not offered", "Built in"],
  ["Cost of applying against expected value", "By hand", "Not offered", "Built in"],
  ["Win chance that learns from your own record", "No", "No", "Yes"],
  ["Backward plan in working days", "By hand", "Reminders only", "Built in"],
  ["Federal closeout, extension and records dates", "By hand", "Large systems only", "Generated from the terms"],
  ["Spending and match pace", "Spreadsheet", "Large systems only", "Built in"],
  ["Link to cost per outcome", "No", "No", "Trace funder code"],
];

export default function Home() {
  return (
    <>
      <section className="band" style={{ overflow: "hidden" }}>
        <div className="grid-bg" />
        <div className="glow" style={{ left: -240, top: -200 }} />
        <div className="in hero">
          <div>
            <span className="chip"><i />A Head Start Solutions member tool</span>
            <h1>
              Chase the right grants. <span className="hl">Keep the ones you win.</span>
            </h1>
            <p className="lead">
              Grant Pipeline scores each opportunity go or no-go, plans the application backward from the deadline, and
              turns every award&apos;s terms into a compliance calendar. It is not another search engine. It is what
              happens before you write and after you win.
            </p>
            <div className="acts">
              <Link className="btn pri" href="/request-access">Request access</Link>
              <Link className="btn" href="#how">How it works</Link>
            </div>
          </div>
          <div className="mock" aria-label="Example of the pipeline dashboard">
            <div className="kpis" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", marginBottom: 10 }}>
              <div className="fig hot"><div className="n">$412k</div><div className="t">Weighted pipeline</div></div>
              <div className="fig"><div className="n">38%</div><div className="t">Win rate</div></div>
              <div className="fig warn"><div className="n">2</div><div className="t">Reports due in 14 days</div></div>
            </div>
            {[
              ["Workforce pathways (federal)", "Go 3.9", "go", 82],
              ["Family literacy (foundation)", "Discuss 3.1", "discuss", 54],
              ["Capital campaign (corporate)", "No-go 2.4", "nogo", 30],
            ].map(([t, v, c, w]) => (
              <div className="row" key={t as string}>
                <div>
                  <b>{t}</b>
                  <div className="meter"><i style={{ width: `${w}%` }} /></div>
                </div>
                <span className={`pill ${c}`}>{v}</span>
                <span className="note">Plan ready</span>
              </div>
            ))}
            <p className="note" style={{ margin: "10px 4px 0" }}>Example only. Your workspace starts empty.</p>
          </div>
        </div>
      </section>

      <section className="band tight" id="how">
        <div className="in">
          <h2>Four jobs, one record per grant</h2>
          <p className="lead">Built on the Resource procedures of the TRACE Framework, from prospect to renewal.</p>
          <div className="steps4">
            {STEPS.map((s, i) => (
              <div className="card" key={s.t}>
                <span className="badge">{i + 1}</span>
                <b>{s.t}</b>
                <p style={{ margin: 0 }}>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band tight">
        <div className="in two">
          <div>
            <h2>Rules your team shouldn&apos;t have to remember</h2>
            <p className="lead">The tool knows the dates that sink renewals.</p>
            <ul className="rules" style={{ fontSize: 16 }}>
              <li>Federal final reports and closeout: 120 days after the end date, 90 for subawards (2 CFR 200.344).</li>
              <li>No-cost extension notice at least 10 days before the end date (2 CFR 200.308).</li>
              <li>Records kept 3 years from the final financial report (2 CFR 200.334).</li>
              <li>SAM.gov renewal every year, flagged 60 days early, and checked against each federal deadline.</li>
              <li>15 percent de minimis indirect rate and the $1,000,000 Single Audit threshold from the 2024 Uniform Guidance.</li>
            </ul>
            <p className="note">Each funder&apos;s award terms still apply. The tool supports the rules; it doesn&apos;t replace your agreement or your auditor.</p>
          </div>
          <div className="card">
            <h3>How it compares</h3>
            <div className="scroll">
              <table className="compare">
                <thead><tr><th /><th>Spreadsheets</th><th>Search tools</th><th>Grant Pipeline</th></tr></thead>
                <tbody>
                  {COMPARE.map(([a, b, c, d]) => (
                    <tr key={a}><td>{a}</td><td className="n">{b}</td><td className="n">{c}</td><td className="y">{d}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note" style={{ marginTop: 10 }}>Keep using whatever search tool you like. Paste the link into the opportunity.</p>
          </div>
        </div>
      </section>

      <section className="band tight">
        <div className="in cta">
          <h2>Bring your next deadline</h2>
          <p className="lead">Access is by approval, so your pipeline stays private to your organization.</p>
          <div className="acts">
            <Link className="btn pri" href="/request-access">Request access</Link>
            <Link className="btn" href="/sign-in">Sign in</Link>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
