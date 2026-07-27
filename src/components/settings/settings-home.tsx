import {
  Card,
  Field,
  Pill,
  PrimaryLink,
  SubmitButton,
  inputClass,
} from "@/components/settings/app-ui";
import {
  archiveHouseholdAction,
  switchActiveHouseholdAction,
  updateHouseholdAction,
} from "@/server/actions/settings";
import { SignOutButton } from "@/components/settings/sign-out-button";

type HouseholdSettings = {
  id: string;
  name: string;
  timezone: string;
  expirationWarningDays: number;
  lowStockNotificationEnabled: boolean;
  expirationNotificationEnabled: boolean;
};

const roleLabels = {
  owner: "屋主",
  admin: "管理员",
  member: "成员",
  viewer: "只读",
} as const;

export function SettingsHome({
  household,
  availableHouseholds,
  role,
  canUpdateSettings,
  canArchiveHousehold,
  currentUser,
  links,
}: {
  household: HouseholdSettings;
  availableHouseholds: { householdId: string; householdName: string }[];
  role: keyof typeof roleLabels;
  canUpdateSettings: boolean;
  canArchiveHousehold: boolean;
  currentUser: { name?: string | null; email: string };
  links: { href: string; title: string; body: string; enabled: boolean }[];
}) {
  const displayName = currentUser.name?.trim() || currentUser.email;

  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">{household.name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {household.timezone} · 临期提前 {household.expirationWarningDays} 天
            </p>
          </div>
          <Pill tone={role === "viewer" ? "slate" : "blue"}>{roleLabels[role]}</Pill>
        </div>
      </Card>

      <Card>
        <div className="grid gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-950">账户</h2>
              <p className="mt-1 truncate text-sm font-semibold text-slate-800">{displayName}</p>
              <p className="mt-1 truncate text-sm text-slate-500">{currentUser.email}</p>
            </div>
            <Pill tone={role === "viewer" ? "slate" : "blue"}>{roleLabels[role]}</Pill>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-slate-900">注册方式</p>
            <p className="mt-1">直接注册会创建新的家庭空间；邀请码只用于加入已有家庭。</p>
          </div>
          <SignOutButton />
        </div>
      </Card>

      {availableHouseholds.length > 1 ? (
        <Card>
          <form action={switchActiveHouseholdAction} className="grid gap-3">
            <input type="hidden" name="redirectTo" value="/app/settings" />
            <Field label="当前家庭">
              <select className={inputClass} name="householdId" defaultValue={household.id}>
                {availableHouseholds.map((option) => (
                  <option key={option.householdId} value={option.householdId}>
                    {option.householdName}
                  </option>
                ))}
              </select>
            </Field>
            <SubmitButton>切换家庭</SubmitButton>
          </form>
        </Card>
      ) : null}

      {canUpdateSettings ? (
        <Card>
          <form action={updateHouseholdAction} className="grid gap-4">
            <Field label="家庭名称 *">
              <input className={inputClass} name="name" defaultValue={household.name} required />
            </Field>
            <Field label="时区 *">
              <input className={inputClass} name="timezone" defaultValue={household.timezone} required />
            </Field>
            <Field label="临期提醒天数">
              <input
                className={inputClass}
                type="number"
                min="1"
                max="365"
                name="expirationWarningDays"
                defaultValue={household.expirationWarningDays}
                required
              />
            </Field>
            <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                name="lowStockNotificationEnabled"
                defaultChecked={household.lowStockNotificationEnabled}
                className="h-5 w-5 rounded border-slate-300"
              />
              <span>启用低库存通知</span>
            </label>
            <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                name="expirationNotificationEnabled"
                defaultChecked={household.expirationNotificationEnabled}
                className="h-5 w-5 rounded border-slate-300"
              />
              <span>启用临期和过期通知</span>
            </label>
            <SubmitButton>保存家庭设置</SubmitButton>
          </form>
        </Card>
      ) : null}

      {canArchiveHousehold ? (
        <Card className="border-rose-200 bg-rose-50">
          <form action={archiveHouseholdAction} className="grid gap-3">
            <div>
              <h2 className="font-bold text-rose-950">归档家庭</h2>
              <p className="mt-1 text-sm leading-6 text-rose-800">
                归档后当前家庭会从可切换列表中隐藏，历史数据保留。
              </p>
            </div>
            <Field label={`输入“${household.name}”确认`}>
              <input className={inputClass} name="confirmation" required />
            </Field>
            <SubmitButton tone="danger">归档家庭</SubmitButton>
          </form>
        </Card>
      ) : null}

      <section className="grid gap-3">
        {links.map((link) =>
          link.enabled ? (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
            >
              <SettingsLinkContent link={link} />
            </a>
          ) : (
            <div
              key={link.href}
              aria-disabled="true"
              className="rounded-lg border border-slate-200 bg-white p-4 opacity-75 shadow-sm"
            >
              <SettingsLinkContent link={link} />
            </div>
          ),
        )}
      </section>

      <Card>
        <h2 className="font-bold text-slate-950">系统信息</h2>
        <dl className="mt-3 grid gap-2 text-sm text-slate-600">
          <SystemInfoItem label="应用" value="Paw Stock｜猫用品管家" />
          <SystemInfoItem label="数据库" value="自托管 PostgreSQL" />
          <SystemInfoItem label="文件存储" value="本地上传 volume" />
          <SystemInfoItem label="离线能力" value="PWA 应用壳和友好离线页" />
        </dl>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <PrimaryLink href="/app/cats">猫咪</PrimaryLink>
        <PrimaryLink href="/app/notifications">通知</PrimaryLink>
      </div>
    </div>
  );
}

function SystemInfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-2 rounded-lg bg-slate-50 p-3">
      <dt className="font-semibold text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function SettingsLinkContent({
  link,
}: {
  link: { href: string; title: string; body: string; enabled: boolean };
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="font-bold text-slate-950">{link.title}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">{link.body}</p>
      </div>
      <Pill tone={link.enabled ? "green" : "slate"}>{link.enabled ? "可管理" : "只读"}</Pill>
    </div>
  );
}
