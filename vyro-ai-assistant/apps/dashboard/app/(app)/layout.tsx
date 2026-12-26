import { redirect } from "next/navigation";
import { loadConfig } from "@vyro/core";
import { auth } from "@/auth";
import { AppShell } from "@/components/shell/app-shell";
import { getBranding } from "@/lib/bot";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const branding = await getBranding();
  const cfg = loadConfig();
  return (
    <AppShell
      user={{ id: session.user.id, name: session.user.name ?? session.user.email ?? "", email: session.user.email ?? "", role: session.user.role }}
      branding={branding}
      currency={cfg.CURRENCY}
    >
      {children}
    </AppShell>
  );
}
