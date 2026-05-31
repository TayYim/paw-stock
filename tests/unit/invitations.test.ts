import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResult: unknown[];
    updateResult: unknown[];
    capturedMembership?: Record<string, unknown>;
  } = {
    selectResult: [],
    updateResult: [],
  };

  const limit = vi.fn(async () => state.selectResult);
  const selectWhere = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from }));

  const returning = vi.fn(async () => state.updateResult);
  const updateWhere = vi.fn(() => ({ returning }));
  const set = vi.fn(() => ({ where: updateWhere }));
  const update = vi.fn(() => ({ set }));

  const values = vi.fn(async (membership: Record<string, unknown>) => {
    state.capturedMembership = membership;
  });
  const insert = vi.fn(() => ({ values }));
  const tx = { update, insert };

  return {
    state,
    db: {
      select,
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
    },
    returning,
    values,
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));

import {
  acceptInvitationForUser,
  assertInvitationCanBeUsed,
  invitationSignupErrorMessage,
} from "@/lib/invitations";

describe("invitation signup helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResult = [];
    mocks.state.updateResult = [];
    mocks.state.capturedMembership = undefined;
  });

  it("accepts an available invitation code before signup creates the user", async () => {
    mocks.state.selectResult = [{ id: "invite-a" }];

    await expect(assertInvitationCanBeUsed("JOIN-123")).resolves.toBeUndefined();
  });

  it("rejects expired, used, or unknown invitation codes with a friendly signup error", async () => {
    await expect(assertInvitationCanBeUsed("JOIN-123")).rejects.toThrow(
      invitationSignupErrorMessage,
    );
  });

  it("claims an available invitation exactly once and joins the invited household", async () => {
    mocks.state.updateResult = [{ householdId: ids.household, role: "member" }];

    await expect(acceptInvitationForUser("JOIN-123", ids.user)).resolves.toBeUndefined();

    expect(mocks.state.capturedMembership).toEqual({
      householdId: ids.household,
      userId: ids.user,
      role: "member",
    });
  });

  it("rejects a reused invitation during the post-signup claim step", async () => {
    await expect(acceptInvitationForUser("JOIN-123", ids.user)).rejects.toThrow(
      invitationSignupErrorMessage,
    );
    expect(mocks.state.capturedMembership).toBeUndefined();
  });
});
