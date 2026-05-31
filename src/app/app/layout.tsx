import { AppShell } from "@/components/layout/app-shell";
import { requireUserContext } from "@/lib/session";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await requireUserContext();

  return <AppShell context={context}>{children}</AppShell>;
}
