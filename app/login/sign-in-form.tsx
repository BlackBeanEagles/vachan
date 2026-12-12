"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, AudioLines } from "lucide-react";

export function SignInForm({ returnTo }: { returnTo: string }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, username: form.get("username"), password: form.get("password") }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Sign-in could not be completed.");
      window.location.assign(returnTo);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in could not be completed.");
      setBusy(false);
    }
  }

  return <main className="ed-site ed-auth">
    <a href="/" className="ed-wordmark" aria-label="Vachan home"><AudioLines size={24} /> vachan<span>.</span></a>
    <section className="ed-auth-sheet">
      <span className="ed-kicker">Personal workspace</span>
      <h1>{mode === "register" ? "Create your workspace." : "Open your workspace."}</h1>
      <p>Use your Vachan username and passphrase to access your saved cases.</p>
      <form onSubmit={submit}>
        <label>Username<input name="username" autoComplete="username" minLength={3} maxLength={30} pattern="[A-Za-z][A-Za-z0-9_\-]{2,29}" autoCapitalize="none" required /></label>
        <label>Passphrase<input name="password" type="password" minLength={12} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} required /></label>
        {mode === "register" && <p className="ed-auth-hint">Use at least 12 characters and save it in your password manager.</p>}
        {error && <p role="alert" className="ed-auth-error">{error}</p>}
        <button className="ed-button" type="submit" disabled={busy}>{busy ? "Working…" : mode === "register" ? "Create workspace" : "Sign in"}<ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      <button className="ed-link" type="button" disabled={busy} onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }}>
        {mode === "register" ? "Already have a workspace? Sign in" : "New to Vachan? Create a workspace"}
      </button>
      <a className="ed-link" href="/#repair-demo">Try the public repair demo</a>
    </section>
  </main>;
}
