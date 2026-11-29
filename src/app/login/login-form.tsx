"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, KeyRound, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Logo } from "@/components/shell/logo";

const friendly = (msg?: string) => {
  if (!msg) return null;
  if (msg === "not_invited" || /not been invited|Database error saving new user/i.test(msg))
    return "This email hasn't been invited yet. Please ask your class coordinator to invite you from Settings.";
  return msg;
};

export function LoginForm({ error, next }: { error?: string; next?: string }) {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(friendly(error));

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next ?? "/")}`;

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { emailRedirectTo: redirectTo() } });
    setBusy(false);
    if (error) return setMsg(friendly(error.message));
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) return setMsg(friendly(error.message));
    window.location.href = next && next.startsWith("/") ? next : "/";
  }

  async function google() {
    setMsg(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
    if (error) setMsg(friendly(error.message));
  }

  return (
    <main className="bg-warm-gradient flex min-h-dvh items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={64} />
          <h1 className="mt-4 text-3xl font-extrabold">EMMS</h1>
          <p className="text-muted">E Manav Mangal School · Class 6 teachers</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5">
          {step === "email" ? (
            <form onSubmit={sendCode} className="space-y-4">
              <div>
                <Label htmlFor="email">School email</Label>
                <Input id="email" type="email" required autoComplete="email" placeholder="you@school.in" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" size="lg" loading={busy}>
                <Mail className="h-4 w-4" /> Email me a sign-in code
              </Button>
            </form>
          ) : (
            <form onSubmit={verify} className="space-y-4">
              <p className="text-sm text-muted">We sent a 6-digit code to <b className="text-fg">{email}</b>. It also works if you tap the link in the email.</p>
              <div>
                <Label htmlFor="code">Code</Label>
                <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required placeholder="123456" value={code}
                  onChange={(e) => setCode(e.target.value)} className="text-center text-2xl tracking-[0.4em]" />
              </div>
              <Button type="submit" className="w-full" size="lg" loading={busy}><KeyRound className="h-4 w-4" /> Sign in</Button>
              <button type="button" className="w-full text-sm font-semibold text-primary" onClick={() => setStep("email")}>Use a different email</button>
            </form>
          )}
          <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <Button variant="outline" className="w-full" size="lg" onClick={google}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/></svg>
            Continue with Google
          </Button>
          {msg && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm font-semibold text-danger">{msg}</p>}
        </div>
        <p className="mt-4 flex items-center justify-center gap-1 text-center text-xs text-muted"><Sparkles className="h-3.5 w-3.5" /> Only invited Class 6 teachers can sign in.</p>
      </motion.div>
    </main>
  );
}
