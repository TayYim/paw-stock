import {
  Card,
  EmptyState,
  Pill,
  SubmitButton,
  formatDate,
  inputClass,
} from "@/components/settings/app-ui";
import { removeMemberAction, updateMemberRoleAction } from "@/server/actions/settings";

const roleLabels = {
  owner: "Owner",
  admin: "管理员",
  member: "成员",
  viewer: "只读",
} as const;

type MemberRecord = {
  id: string;
  role: keyof typeof roleLabels;
  userId: string;
  name: string;
  email: string;
  createdAt: Date;
};

export function MembersSettings({
  members,
  currentUserId,
  canManage,
  canRemoveOwner,
}: {
  members: MemberRecord[];
  currentUserId: string;
  canManage: boolean;
  canRemoveOwner: boolean;
}) {
  if (members.length === 0) {
    return <EmptyState title="暂无成员" body="当前家庭还没有可显示的成员记录。" />;
  }

  return (
    <div className="grid gap-3">
      {members.map((member) => {
        const protectedOwner = member.role === "owner" && !canRemoveOwner;
        const ordinaryMember = member.role === "member" || member.role === "viewer";
        const canEditMember = canManage && !protectedOwner && (canRemoveOwner || ordinaryMember);
        const roleOptions = Object.entries(roleLabels).filter(([value]) => {
          if (canRemoveOwner) return true;
          return value === "member" || value === "viewer";
        });

        return (
          <Card key={member.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-950">
                  {member.name}
                  {member.userId === currentUserId ? "（我）" : ""}
                </h2>
                <p className="mt-1 break-all text-sm text-slate-500">{member.email}</p>
                <p className="mt-1 text-xs text-slate-500">加入：{formatDate(member.createdAt)}</p>
              </div>
              <Pill tone={member.role === "viewer" ? "slate" : "blue"}>{roleLabels[member.role]}</Pill>
            </div>
            {canEditMember ? (
              <div className="mt-4 grid gap-2">
                <form action={updateMemberRoleAction} className="grid grid-cols-[1fr_auto] gap-2">
                  <input type="hidden" name="memberId" value={member.id} />
                  <select className={inputClass} name="role" defaultValue={member.role}>
                    {roleOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-12 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white"
                  >
                    更新
                  </button>
                </form>
                {member.userId !== currentUserId ? (
                  <form action={removeMemberAction}>
                    <input type="hidden" name="memberId" value={member.id} />
                    <SubmitButton tone="danger">移除成员</SubmitButton>
                  </form>
                ) : null}
              </div>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
