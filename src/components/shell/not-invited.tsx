import { Logo } from "./logo";

export function NotInvited({ email }: { email: string }) {
  return (
    <main className="bg-warm-gradient flex min-h-dvh items-center justify-center p-4">
      <div className="max-w-md rounded-3xl border border-border bg-card p-8 text-center">
        <div className="flex justify-center"><Logo size={56} /></div>
        <h1 className="mt-4 text-xl font-extrabold">You're not on the Class 6 team yet</h1>
        <p className="mt-2 text-muted">{email} hasn't been invited. Ask your class coordinator to invite you from Settings → Teachers.</p>
        <form action="/auth/signout" method="post" className="mt-6"><button className="font-bold text-primary">Sign out</button></form>
      </div>
    </main>
  );
}
