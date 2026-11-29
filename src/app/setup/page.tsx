import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/data/context";
import { AppContextProvider } from "@/components/app-context";
import { SetupWizard } from "./wizard";

export const metadata = { title: "Set up EMMS" };

export default async function SetupPage() {
  const ctx = await getAppContext();
  if ("notInvited" in ctx) redirect("/login?error=not_invited");
  if (ctx.profile.role !== "admin") redirect("/");
  return (
    <AppContextProvider value={ctx}>
      <SetupWizard />
    </AppContextProvider>
  );
}
