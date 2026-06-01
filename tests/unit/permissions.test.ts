import { describe, expect, it } from "vitest";

import { can, assertCan, canAssignMemberRole, PermissionError } from "@/lib/permissions";

describe("role permissions", () => {
  it("blocks viewer writes", () => {
    expect(can("viewer", "inventory:inbound")).toBe(false);
    expect(can("viewer", "inventory:consume")).toBe(false);
    expect(can("viewer", "cats:update")).toBe(false);
    expect(() => assertCan("viewer", "inventory:inbound")).toThrow(PermissionError);
  });

  it("allows member intake and stock correction flows without destructive or admin actions", () => {
    expect(can("member", "inventory:inbound")).toBe(true);
    expect(can("member", "inventory:consume")).toBe(true);
    expect(can("member", "inventory:adjust")).toBe(true);
    expect(can("member", "health:create")).toBe(true);
    expect(can("member", "preferences:upsert")).toBe(true);
    expect(can("member", "inventory:discard")).toBe(false);
    expect(can("member", "health:update")).toBe(false);
    expect(can("member", "shopping:manage")).toBe(false);
    expect(can("member", "members:manage")).toBe(false);
  });

  it("allows admin catalog and invitation management but not owner removal", () => {
    expect(can("admin", "categories:manage")).toBe(true);
    expect(can("admin", "invitations:create")).toBe(true);
    expect(can("admin", "members:remove-owner")).toBe(false);
  });

  it("allows owner to manage household members and export data", () => {
    expect(can("owner", "members:manage")).toBe(true);
    expect(can("owner", "members:remove-owner")).toBe(true);
    expect(can("owner", "households:archive")).toBe(true);
    expect(can("owner", "export:run")).toBe(true);
  });

  it("keeps household archive owner-only", () => {
    expect(can("admin", "households:archive")).toBe(false);
    expect(can("member", "households:archive")).toBe(false);
    expect(can("viewer", "households:archive")).toBe(false);
  });

  it("allows only owners to assign the owner role", () => {
    expect(canAssignMemberRole("owner", "owner")).toBe(true);
    expect(canAssignMemberRole("owner", "admin")).toBe(true);
    expect(canAssignMemberRole("admin", "member")).toBe(true);
    expect(canAssignMemberRole("admin", "admin")).toBe(false);
    expect(canAssignMemberRole("admin", "owner")).toBe(false);
    expect(canAssignMemberRole("member", "viewer")).toBe(false);
  });
});
