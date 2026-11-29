export const metadata = { title: "Offline" };
export default function Offline() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 p-6 text-center">
      <div className="text-5xl">📶</div>
      <h1 className="text-xl font-extrabold">You're offline</h1>
      <p className="text-muted">EMMS needs the internet for this page. Please reconnect and try again.</p>
    </main>
  );
}
