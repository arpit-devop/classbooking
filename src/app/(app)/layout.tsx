import { AppShell } from "@/components/shell/app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { pageContext } from "@/server/page";
import { alertCount } from "@/server/services/alerts";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { actor, db } = await pageContext();
  const alerts = await alertCount(db, actor);
  return (
    <ToastProvider>
      <AppShell actor={actor} alertCount={alerts}>
        {children}
      </AppShell>
    </ToastProvider>
  );
}
