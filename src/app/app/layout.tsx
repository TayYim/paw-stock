import { AppShell } from "@/components/layout/app-shell";
import { requireUserContext } from "@/lib/session";
import { getShellData } from "@/server/queries/shell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await requireUserContext();
  const shellData = await getShellData(context);

  return (
    <AppShell context={context} shellData={shellData}>
      {children}
    </AppShell>
  );
}
