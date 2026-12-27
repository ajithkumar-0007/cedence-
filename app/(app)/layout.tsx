import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { socialTotals } from "@/lib/social";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  if (!user.onboarded) redirect("/onboarding");
  const totals = await socialTotals(user.id);
  return (
    <AppShell user={{ name: user.name, username: user.username }} incoming={totals.incoming}>
      {children}
    </AppShell>
  );
}
