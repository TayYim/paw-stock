import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const state: {
    memberCount: number;
    insertedHouseholdId: string;
    insertCallCount: number;
  } = {
    memberCount: 0,
    insertedHouseholdId: "household-1",
    insertCallCount: 0,
  };

  const from = vi.fn(async () => [{ memberCount: state.memberCount }]);
  const select = vi.fn(() => ({ from }));
  const txExecute = vi.fn(async () => undefined);
  const txMemberFrom = vi.fn(async () => [{ memberCount: state.memberCount }]);
  const txSelect = vi.fn(() => ({ from: txMemberFrom }));
  const txInsertHouseholdReturning = vi.fn(async () => [{ id: state.insertedHouseholdId }]);
  const txInsertHouseholdValues = vi.fn(() => ({ returning: txInsertHouseholdReturning }));
  const txInsertMemberValues = vi.fn(async () => undefined);
  const txInsert = vi.fn(() => {
    state.insertCallCount += 1;
    if (state.insertCallCount === 1) {
      return { values: txInsertHouseholdValues };
    }
    return { values: txInsertMemberValues };
  });
  const transaction = vi.fn(async (callback) =>
    callback({
      execute: txExecute,
      select: txSelect,
      insert: txInsert,
    }),
  );

  return {
    state,
    txExecute,
    txMemberFrom,
    txSelect,
    txInsertHouseholdReturning,
    txInsertHouseholdValues,
    txInsertMemberValues,
    txInsert,
    transaction,
    db: { select, transaction },
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));

import { createHouseholdForDirectSignup } from "@/lib/signup-policy";

describe("signup household creation policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.memberCount = 0;
    mocks.state.insertedHouseholdId = "household-1";
    mocks.state.insertCallCount = 0;
  });

  it("creates a household with an owner membership for a direct signup", async () => {
    await expect(createHouseholdForDirectSignup("user-1")).resolves.toBeUndefined();

    expect(mocks.txExecute).not.toHaveBeenCalled();
    expect(mocks.txSelect).not.toHaveBeenCalled();
    expect(mocks.txInsertHouseholdValues).toHaveBeenCalledWith({ name: "Paw Stock 家庭" });
    expect(mocks.txInsertMemberValues).toHaveBeenCalledWith({
      householdId: "household-1",
      userId: "user-1",
      role: "owner",
    });
  });

  it("creates a separate household for a later no-invitation signup", async () => {
    mocks.state.memberCount = 1;

    await expect(createHouseholdForDirectSignup("user-2")).resolves.toBeUndefined();

    expect(mocks.txExecute).not.toHaveBeenCalled();
    expect(mocks.txSelect).not.toHaveBeenCalled();
    expect(mocks.txInsertHouseholdValues).toHaveBeenCalledWith({ name: "Paw Stock 家庭" });
    expect(mocks.txInsertMemberValues).toHaveBeenCalledWith({
      householdId: "household-1",
      userId: "user-2",
      role: "owner",
    });
  });
});
