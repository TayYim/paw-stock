import {
  Card,
  EmptyState,
  Field,
  Pill,
  SubmitButton,
  formatDate,
  inputClass,
} from "@/components/settings/app-ui";
import { CopyInvitationCodeButton } from "@/components/settings/copy-invitation-code-button";
import { createInvitationAction, revokeInvitationAction } from "@/server/actions/settings";

const roleLabels = {
  owner: "屋主",
  admin: "管理员",
  member: "成员",
  viewer: "只读",
} as const;

const creatableRoleLabels = {
  admin: roleLabels.admin,
  member: roleLabels.member,
  viewer: roleLabels.viewer,
} as const;

type InvitationRecord = {
  id: string;
  code: string;
  role: keyof typeof roleLabels;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  createdByName: string;
  createdByEmail: string;
};

export function InvitationsSettings({
  invitations,
  canCreate,
  canCreateAdmin,
  now,
}: {
  invitations: InvitationRecord[];
  canCreate: boolean;
  canCreateAdmin: boolean;
  now: Date;
}) {
  const nowTime = now.getTime();
  const roleOptions = Object.entries(creatableRoleLabels).filter(
    ([value]) => value !== "admin" || canCreateAdmin,
  );

  return (
    <div className="grid gap-4">
      {canCreate ? (
        <Card>
          <form action={createInvitationAction} className="grid gap-4">
            <Field label="邀请角色">
              <select className={inputClass} name="role" defaultValue="member">
                {roleOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="有效天数">
              <input
                className={inputClass}
                type="number"
                min="1"
                max="90"
                name="expiresInDays"
                defaultValue={7}
                required
              />
            </Field>
            <SubmitButton>生成邀请码</SubmitButton>
          </form>
        </Card>
      ) : null}
      {invitations.length === 0 ? (
        <EmptyState title="暂无邀请码" body="屋主或管理员可以生成一次性邀请码邀请成员加入家庭。" />
      ) : (
        <div className="grid gap-3">
          {invitations.map((invitation) => {
            const expired = invitation.expiresAt.getTime() < nowTime;
            const inactive = invitation.usedAt || expired;
            return (
              <Card key={invitation.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-lg font-bold tracking-wider text-slate-950">
                      {invitation.code}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {roleLabels[invitation.role]} · 到期 {formatDate(invitation.expiresAt)}
                    </p>
                  </div>
                  <Pill tone={inactive ? "slate" : "green"}>
                    {invitation.usedAt ? "已使用" : expired ? "已过期" : "可使用"}
                  </Pill>
                </div>
                <div className="mt-3">
                  <CopyInvitationCodeButton code={invitation.code} />
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  创建人：{invitation.createdByName}（{invitation.createdByEmail}） · 创建：
                  {formatDate(invitation.createdAt)}
                </p>
                {canCreate && !inactive ? (
                  <form action={revokeInvitationAction} className="mt-4">
                    <input type="hidden" name="invitationId" value={invitation.id} />
                    <SubmitButton tone="danger">作废邀请码</SubmitButton>
                  </form>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
