import { NextResponse } from "next/server";

import { requireUserContext } from "@/lib/session";
import { getShellData } from "@/server/queries/shell";

export async function GET() {
  const context = await requireUserContext();
  const shellData = await getShellData(context);

  return NextResponse.json(
    { unread: shellData.unreadNotifications },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
