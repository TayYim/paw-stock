export type HouseholdRole = "owner" | "admin" | "member" | "viewer";

export type Permission =
  | "inventory:inbound"
  | "inventory:consume"
  | "inventory:adjust"
  | "inventory:discard"
  | "cats:create"
  | "cats:update"
  | "cats:delete"
  | "health:create"
  | "health:update"
  | "preferences:upsert"
  | "items:manage"
  | "categories:manage"
  | "locations:manage"
  | "custom-fields:manage"
  | "shopping:manage"
  | "notifications:read"
  | "notifications:manage"
  | "households:archive"
  | "members:manage"
  | "members:remove-owner"
  | "invitations:create"
  | "export:run"
  | "settings:update";

const rolePermissions: Record<HouseholdRole, Set<Permission>> = {
  owner: new Set<Permission>([
    "inventory:inbound",
    "inventory:consume",
    "inventory:adjust",
    "inventory:discard",
    "cats:create",
    "cats:update",
    "cats:delete",
    "health:create",
    "health:update",
    "preferences:upsert",
    "items:manage",
    "categories:manage",
    "locations:manage",
    "custom-fields:manage",
    "shopping:manage",
    "notifications:read",
    "notifications:manage",
    "households:archive",
    "members:manage",
    "members:remove-owner",
    "invitations:create",
    "export:run",
    "settings:update",
  ]),
  admin: new Set<Permission>([
    "inventory:inbound",
    "inventory:consume",
    "inventory:adjust",
    "inventory:discard",
    "cats:create",
    "cats:update",
    "cats:delete",
    "health:create",
    "health:update",
    "preferences:upsert",
    "items:manage",
    "categories:manage",
    "locations:manage",
    "custom-fields:manage",
    "shopping:manage",
    "notifications:read",
    "notifications:manage",
    "members:manage",
    "invitations:create",
    "export:run",
    "settings:update",
  ]),
  member: new Set<Permission>([
    "inventory:inbound",
    "inventory:consume",
    "inventory:adjust",
    "health:create",
    "preferences:upsert",
    "notifications:read",
  ]),
  viewer: new Set<Permission>(["notifications:read"]),
};

export class PermissionError extends Error {
  constructor(permission: Permission) {
    super(`无权限执行操作：${permission}`);
    this.name = "PermissionError";
  }
}

export function can(role: HouseholdRole, permission: Permission) {
  return rolePermissions[role].has(permission);
}

export function assertCan(role: HouseholdRole, permission: Permission) {
  if (!can(role, permission)) {
    throw new PermissionError(permission);
  }
}

export function canAssignMemberRole(actorRole: HouseholdRole, targetRole: HouseholdRole) {
  if (!can(actorRole, "members:manage")) return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole === "member" || targetRole === "viewer";
  return false;
}

export function canChangeMemberRole(
  actorRole: HouseholdRole,
  currentRole: HouseholdRole,
  nextRole: HouseholdRole,
) {
  if (!can(actorRole, "members:manage")) return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin") {
    const ordinaryRole = currentRole === "member" || currentRole === "viewer";
    const ordinaryNextRole = nextRole === "member" || nextRole === "viewer";
    return ordinaryRole && ordinaryNextRole;
  }
  return false;
}

export function canRemoveMemberRole(actorRole: HouseholdRole, targetRole: HouseholdRole) {
  if (!can(actorRole, "members:manage")) return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole === "member" || targetRole === "viewer";
  return false;
}

export function canCreateInvitationForRole(actorRole: HouseholdRole, invitedRole: HouseholdRole) {
  if (invitedRole === "owner") return false;
  return canAssignMemberRole(actorRole, invitedRole);
}
