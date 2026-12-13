import Link from "next/link";
import { authMode, getPlatformUser } from "#vachan-platform";
import InsuranceIntake from "./intake";
import "./insurance.css";

export const metadata = { title: "Insurance claim intake | Vachan" };

export default async function InsurancePage() {
  const user = await getPlatformUser();
  const signIn = (authMode as string) === "native" ? "/login" : "/signin-with-chatgpt";
  return <main className="insurance">
    <header className="insurance-header">
      <Link href="/" className="insurance-brand">vachan<span>.</span></Link>
      <Link href="/workspace">Workspace</Link>
    </header>
    <h1>Motor claim <em>intake.</em></h1>
    <p className="insurance-intro">Describe the accident, answer the follow-up questions, and hear your draft read back for review.</p>
    <a className="insurance-guide-link" href="#correction-demo">Try the MX → MK correction</a>
    <div id="voice-intake">
      {user ? <InsuranceIntake /> : <section className="insurance-card">
        <h2>Sign in to try voice intake</h2>
        <p>Use fictional policy numbers and vehicle details for this demo.</p>
        <a className="insurance-primary" href={signIn + "?return_to=%2Finsurance"}>Continue to sign in</a>
      </section>}
    </div>
    <section id="correction-demo" className="insurance-card insurance-guide" aria-labelledby="correction-title">
      <h2 id="correction-title">Correct a registration by voice</h2>
      <p>Choose Hindi for this fictional example. Tap <strong>Start speaking</strong> and <strong>Finish speaking</strong> on each turn.</p>
      <ol>
        <li>Say “Kisi ko chot nahi lagi. Policy P S Two Test Zero Zero One. Vehicle K A Zero Five M X Four Three Two One. Thirteen December twenty twenty-six, nine forty in the morning, at Demo Junction. A blue car hit my bike. The rear mudguard broke.”</li>
        <li>Answer any follow-up questions and check the readback for <strong>KA05MX4321</strong>.</li>
        <li>Say “MX nahi, MK. Vehicle number K A Zero Five M K Four Three Two One.” Check that the draft changes to <strong>KA05MK4321</strong>.</li>
      </ol>
      <a href="#voice-intake" className="insurance-guide-link">Go to voice intake</a>
    </section>
  </main>;
}
