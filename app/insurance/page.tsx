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
    {user ? <InsuranceIntake /> : <section className="insurance-card">
      <h2>Sign in to try voice intake</h2>
      <p>Use fictional policy numbers and vehicle details for this demo.</p>
      <a className="insurance-primary" href={signIn + "?return_to=%2Finsurance"}>Continue to sign in</a>
    </section>}
  </main>;
}
