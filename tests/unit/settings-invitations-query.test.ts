import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
};

const mocks = vi.hoisted(() => {
  const state: {
    invitationRows: Array<Record<string, unknown>>;
  } = {
    invitationRows: [],
  };

  const orderBy = vi.fn(async () => state.invitationRows);
  const where = vi.fn(() => ({ orderBy }));
  const innerJoin = vi.fn(() => ({ where }));
  const from = vi.fn(() => ({ innerJoin }));
  const select = vi.fn(() => ({ from }));

  return {
    state,
    db: { select },
    requireUserContext: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));

import { getInvitationsSettingsData } from "@/server/queries/settings";

describe("settings invitation query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.invitationRows = [];
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "viewer",
    });
  });

  it("does not expose invitation codes to users who cannot create invitations", async () => {
    mocks.state.invitationRows = [
      {
        id: "invite-a",
        code: "LEAKEDCODE123",
        role: "member",
        expiresAt: new Date("2026-06-08T00:00:00.000Z"),
        usedAt: null,
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
        createdByName: "Owner",
        createdByEmail: "owner@example.test",
      },
    ];

    const data = await getInvitationsSettingsData();

    expect(data.canCreateInvitations).toBe(false);
    expect(data.invitations).toEqual([]);
    expect(JSON.stringify(data)).not.toContain("LEAKEDCODE123");
    expect(mocks.db.select).not.toHaveBeenCalled();
  });
});
