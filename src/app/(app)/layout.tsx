import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/data/context";
import { AppContextProvider } from "@/components/app-context";
import { AppShell } from "@/components/shell/app-shell";
import { NotInvited } from "@/components/shell/not-invited";
import { headers } from "next/headers";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAppContext();
  if ("notInvited" in ctx) return <NotInvited email={ctx.email} />;
  const path = (await headers()).get("x-pathname") ?? "";
  if (ctx.profile.role === "admin" && !ctx.school.setup_complete && !path.startsWith("/setup")) redirect("/setup");
  return (
    <AppContextProvider value={ctx}>
      <AppShell>{children}</AppShell>
    </AppContextProvider>
  );
}
