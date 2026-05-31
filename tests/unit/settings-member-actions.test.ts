import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  member: "00000000-0000-4000-8000-000000000101",
  actor: "admin-a",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResults: Array<unknown[]>;
    capturedUpdate?: Record<string, unknown>;
    capturedInvitation?: Record<string, unknown>;
  } = {
    selectResults: [],
  };

  const nextSelectResult = async () => state.selectResults.shift() ?? [];
  const limit = vi.fn(nextSelectResult);
  const selectWhere = vi.fn(() => ({
    limit,
    then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) =>
      nextSelectResult().then(resolve, reject),
  }));
  const from = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from }));

  const updateWhere = vi.fn(async () => undefined);
  const set = vi.fn((values: Record<string, unknown>) => {
    state.capturedUpdate = values;
    return { where: updateWhere };
  });
  const update = vi.fn(() => ({ set }));
  const insertValues = vi.fn(async (values: Record<string, unknown>) => {
    state.capturedInvitation = values;
  });
  const insert = vi.fn(() => ({ values: insertValues }));
  const deleteWhere = vi.fn(async () => undefined);
  const deleteFrom = vi.fn(() => ({ where: deleteWhere }));
  const deleteActiveHouseholdCookie = vi.fn();

  return {
    state,
    db: { select, update, insert, delete: deleteFrom },
    requireUserContext: vi.fn(),
    deleteActiveHouseholdCookie,
    cookies: vi.fn(async () => ({ delete: deleteActiveHouseholdCookie })),
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
    revalidatePath: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import {
  archiveHouseholdAction,
  createInvitationAction,
  removeMemberAction,
  updateMemberRoleAction,
} from "@/server/actions/settings";

describe("settings member server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResults = [];
    mocks.state.capturedUpdate = undefined;
    mocks.state.capturedInvitation = undefined;
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.actor },
      household: { id: ids.household, name: "猫屋" },
      role: "admin",
    });
  });

  it("prevents admins from demoting an existing owner through a forged role form", async () => {
    mocks.state.selectResults = [[{ role: "owner" }], [{ ownerCount: 1 }]];

    const formData = new FormData();
    formData.set("memberId", ids.member);
    formData.set("role", "member");

    await expect(updateMemberRoleAction(formData)).rejects.toThrow(
      "只有 owner 可以转移 owner 角色",
    );

    expect(mocks.state.capturedUpdate).toBeUndefined();
  });

  it("blocks admins from promoting ordinary members to admin", async () => {
    mocks.state.selectResults = [[{ role: "member" }]];

    const formData = new FormData();
    formData.set("memberId", ids.member);
    formData.set("role", "admin");

    await expect(updateMemberRoleAction(formData)).rejects.toThrow(
      "只有 owner 可以管理管理员",
    );

    expect(mocks.state.capturedUpdate).toBeUndefined();
  });

  it("blocks admins from removing other admins", async () => {
    mocks.state.selectResults = [[{ role: "admin" }]];

    const formData = new FormData();
    formData.set("memberId", ids.member);

    await expect(removeMemberAction(formData)).rejects.toThrow("只有 owner 可以管理管理员");

    expect(mocks.db.delete).not.toHaveBeenCalled();
  });

  it("blocks admins from creating admin-role invitations", async () => {
    const formData = new FormData();
    formData.set("role", "admin");
    formData.set("expiresInDays", "7");

    await expect(createInvitationAction(formData)).rejects.toThrow("只有 owner 可以邀请管理员");

    expect(mocks.state.capturedInvitation).toBeUndefined();
  });

  it("allows owners to archive the active household and clears the active-household cookie", async () => {
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.actor },
      household: { id: ids.household, name: "猫屋" },
      role: "owner",
    });
    const formData = new FormData();
    formData.set("confirmation", "猫屋");

    await expect(archiveHouseholdAction(formData)).rejects.toThrow(
      "REDIRECT:/app?success=%E5%AE%B6%E5%BA%AD%E5%B7%B2%E5%BD%92%E6%A1%A3",
    );

    expect(mocks.state.capturedUpdate).toMatchObject({
      archivedAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(mocks.deleteActiveHouseholdCookie).toHaveBeenCalledWith("paw_stock_active_household_id");
  });

  it("blocks admins from archiving household data", async () => {
    const formData = new FormData();
    formData.set("confirmation", "猫屋");

    await expect(archiveHouseholdAction(formData)).rejects.toThrow(
      "无权限执行操作：households:archive",
    );

    expect(mocks.state.capturedUpdate).toBeUndefined();
    expect(mocks.deleteActiveHouseholdCookie).not.toHaveBeenCalled();
  });
});
