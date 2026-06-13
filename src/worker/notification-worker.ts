import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import Decimal from "decimal.js";
import { and, eq, gt, isNull } from "drizzle-orm";
import { formatInTimeZone } from "date-fns-tz";
import nodemailer from "nodemailer";

import { db, pool } from "../db/client";
import {
  householdMembers,
  households,
  items,
  notifications,
  stockLots,
  user as users,
} from "../db/schema";
import { getExpirationStatus } from "../lib/expiration";
import { getLowStockStatus } from "../lib/low-stock";

type WorkerSummary = {
  households: number;
  lowStockNotifications: number;
  expiringNotifications: number;
  expiredNotifications: number;
};

type NotificationEmailInput = {
  householdId: string;
  type: string;
  title: string;
  body: string;
};

type SmtpRuntimeEnv = {
  APP_URL?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  SMTP_FROM?: string;
};

type SmtpConfig = {
  host: string;
  port?: number;
  secure: boolean;
  auth?: {
    user: string;
    pass: string;
  };
  from: string;
  appUrl: string;
};

type NotificationEmailDeliveryResult =
  | { sent: true; recipients: number }
  | { sent: false; reason: "smtp_not_configured" | "no_recipients" };

type NotificationEmailMessage = {
  from: string;
  to: string[];
  subject: string;
  text: string;
};

export type NotificationEmailTransport = {
  sendMail(message: NotificationEmailMessage): Promise<void>;
};

type NotificationEmailDeliveryOptions = {
  env?: SmtpRuntimeEnv;
  getRecipients?: (householdId: string) => Promise<string[]>;
  createTransport?: (
    config: SmtpConfig,
  ) => NotificationEmailTransport | Promise<NotificationEmailTransport>;
};

let stopping = false;
const stopController = new AbortController();

process.on("SIGINT", () => {
  stopping = true;
  stopController.abort();
});

process.on("SIGTERM", () => {
  stopping = true;
  stopController.abort();
});

export async function generateStockNotifications(now = new Date()): Promise<WorkerSummary> {
  const householdRows = await db.select().from(households);
  const summary: WorkerSummary = {
    households: householdRows.length,
    lowStockNotifications: 0,
    expiringNotifications: 0,
    expiredNotifications: 0,
  };

  for (const household of householdRows) {
    if (household.lowStockNotificationEnabled) {
      summary.lowStockNotifications += await generateLowStockNotifications(household.id);
    }

    if (household.expirationNotificationEnabled) {
      const today = formatInTimeZone(now, household.timezone || "Asia/Shanghai", "yyyy-MM-dd");
      const expirationSummary = await generateExpirationNotifications(
        household.id,
        today,
        household.expirationWarningDays,
      );
      summary.expiringNotifications += expirationSummary.expiring;
      summary.expiredNotifications += expirationSummary.expired;
    }
  }

  return summary;
}

async function generateLowStockNotifications(householdId: string) {
  const itemRows = await db
    .select()
    .from(items)
    .where(and(eq(items.householdId, householdId), eq(items.active, true), isNull(items.deletedAt)));

  let inserted = 0;
  for (const item of itemRows) {
    if (item.deletedAt) continue;
    const lots = await db
      .select({ currentQuantity: stockLots.currentQuantity })
      .from(stockLots)
      .where(
        and(
          eq(stockLots.householdId, householdId),
          eq(stockLots.itemId, item.id),
          eq(stockLots.status, "active"),
          gt(stockLots.currentQuantity, "0"),
        ),
      );

    const totalQuantity = lots
      .reduce((total, lot) => total.plus(lot.currentQuantity), new Decimal(0))
      .toString();
    const lowStock = getLowStockStatus({
      active: item.active,
      currentQuantity: totalQuantity,
      lowStockThreshold: item.lowStockThreshold,
    });

    if (!lowStock.isLow) continue;

    const outOfStock = lowStock.reason === "out_of_stock";
    const created = await ensureUnreadNotification({
      householdId,
      type: "low_stock",
      title: outOfStock ? `已缺货：${item.name}` : `低库存：${item.name}`,
      body: outOfStock
        ? `${item.name} 当前无可用库存，请加入补货清单。`
        : `${item.name} 当前库存 ${totalQuantity} ${item.defaultUnit}，低于或等于阈值 ${item.lowStockThreshold} ${item.defaultUnit}。`,
      relatedEntityType: "item",
      relatedEntityId: item.id,
    });
    if (created) inserted += 1;
  }

  return inserted;
}

async function generateExpirationNotifications(
  householdId: string,
  today: string,
  warningDays: number,
) {
  const itemRows = await db
    .select()
    .from(items)
    .where(and(eq(items.householdId, householdId), eq(items.active, true), isNull(items.deletedAt)));
  const itemById = new Map(itemRows.filter((item) => !item.deletedAt).map((item) => [item.id, item]));

  const lotRows = await db
    .select()
    .from(stockLots)
    .where(
      and(
        eq(stockLots.householdId, householdId),
        eq(stockLots.status, "active"),
        gt(stockLots.currentQuantity, "0"),
      ),
    );

  let expiring = 0;
  let expired = 0;

  for (const lot of lotRows) {
    const item = itemById.get(lot.itemId);
    if (!item?.trackExpiration) continue;

    const expiration = getExpirationStatus({
      expirationDate: lot.expirationDate,
      today,
      warningDays,
    });

    if (expiration.status !== "expiring" && expiration.status !== "expired") continue;

    const isExpired = expiration.status === "expired";
    const created = await ensureUnreadNotification({
      householdId,
      type: isExpired ? "expired" : "expiring",
      title: isExpired ? `已过期：${item.name}` : `临期：${item.name}`,
      body: isExpired
        ? `${item.name} 批次已过期 ${Math.abs(expiration.daysUntilExpiration ?? 0)} 天，剩余 ${lot.currentQuantity} ${lot.unit}。`
        : `${item.name} 批次将在 ${expiration.daysUntilExpiration} 天后过期，剩余 ${lot.currentQuantity} ${lot.unit}。`,
      relatedEntityType: "stock_lot",
      relatedEntityId: lot.id,
    });

    if (!created) continue;
    if (isExpired) {
      expired += 1;
    } else {
      expiring += 1;
    }
  }

  return { expiring, expired };
}

async function ensureUnreadNotification(input: {
  householdId: string;
  type: "low_stock" | "expiring" | "expired";
  title: string;
  body: string;
  relatedEntityType: string;
  relatedEntityId: string;
}) {
  const [existing] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.householdId, input.householdId),
        eq(notifications.type, input.type),
        eq(notifications.relatedEntityType, input.relatedEntityType),
        eq(notifications.relatedEntityId, input.relatedEntityId),
        isNull(notifications.readAt),
      ),
    )
    .limit(1);

  if (existing) return false;

  await db.insert(notifications).values({
    householdId: input.householdId,
    userId: null,
    type: input.type,
    title: input.title,
    body: input.body,
    relatedEntityType: input.relatedEntityType,
    relatedEntityId: input.relatedEntityId,
  });

  await maybeSendEmail(input);
  return true;
}

export async function deliverNotificationEmail(
  input: NotificationEmailInput,
  options: NotificationEmailDeliveryOptions = {},
): Promise<NotificationEmailDeliveryResult> {
  const smtpConfig = resolveSmtpConfig(options.env ?? process.env);
  if (!smtpConfig) return { sent: false, reason: "smtp_not_configured" };

  const loadRecipients = options.getRecipients ?? getHouseholdEmailRecipients;
  const recipients = uniqueEmailRecipients(await loadRecipients(input.householdId));
  if (recipients.length === 0) return { sent: false, reason: "no_recipients" };

  const makeTransport = options.createTransport ?? createSmtpNotificationTransport;
  const transport = await makeTransport(smtpConfig);
  await transport.sendMail({
    from: smtpConfig.from,
    to: recipients,
    subject: `[Paw Stock] ${input.title}`,
    text: buildNotificationEmailText(input, smtpConfig.appUrl),
  });

  return { sent: true, recipients: recipients.length };
}

function resolveSmtpConfig(environment: SmtpRuntimeEnv | NodeJS.ProcessEnv): SmtpConfig | null {
  const host = optionalEnvString(environment.SMTP_HOST);
  const from = optionalEnvString(environment.SMTP_FROM);
  if (!host || !from) return null;

  const rawPort = optionalEnvString(environment.SMTP_PORT);
  const port = rawPort === undefined ? undefined : Number(rawPort);
  if (port !== undefined && (!Number.isInteger(port) || port <= 0)) {
    throw new Error("SMTP_PORT must be a positive integer when provided");
  }

  const user = optionalEnvString(environment.SMTP_USER);
  const password = optionalEnvString(environment.SMTP_PASSWORD);
  const auth = user && password ? { user, pass: password } : undefined;

  return {
    host,
    port,
    secure: port === 465,
    auth,
    from,
    appUrl: optionalEnvString(environment.APP_URL) ?? "http://localhost:3000",
  };
}

function createSmtpNotificationTransport(config: SmtpConfig): NotificationEmailTransport {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
  });

  return {
    async sendMail(message) {
      await transporter.sendMail(message);
    },
  };
}

async function getHouseholdEmailRecipients(householdId: string) {
  const rows = await db
    .select({ email: users.email })
    .from(householdMembers)
    .innerJoin(users, eq(householdMembers.userId, users.id))
    .where(eq(householdMembers.householdId, householdId));

  return rows.map((row) => row.email);
}

function uniqueEmailRecipients(emails: string[]) {
  return Array.from(
    new Set(
      emails
        .map((email) => email.trim())
        .filter((email) => email.length > 0),
    ),
  );
}

function buildNotificationEmailText(input: NotificationEmailInput, appUrl: string) {
  return [input.title, "", input.body, "", `Open Paw Stock: ${appUrl}`].join("\n");
}

function optionalEnvString(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

async function maybeSendEmail(input: NotificationEmailInput) {
  try {
    const result = await deliverNotificationEmail(input);
    if (result.sent) {
      console.info(
        `[notification-worker] sent email notification to ${result.recipients} recipient(s) for ${input.householdId}: ${input.title}`,
      );
    }
  } catch (error) {
    console.error(
      `[notification-worker] failed to send email notification for ${input.householdId}: ${input.title}`,
    );
    console.error(error);
  }
}

async function runOnce() {
  const summary = await generateStockNotifications();
  console.log(`[notification-worker] ${new Date().toISOString()} ${JSON.stringify(summary)}`);
}

async function main() {
  const intervalSeconds = Number(process.env.NOTIFICATION_WORKER_INTERVAL_SECONDS ?? "0");

  if (!Number.isFinite(intervalSeconds) || intervalSeconds < 0) {
    throw new Error("NOTIFICATION_WORKER_INTERVAL_SECONDS must be a non-negative number");
  }

  if (intervalSeconds === 0) {
    await runOnce();
    return;
  }

  while (!stopping) {
    await runOnce();
    if (stopping) break;
    try {
      await sleep(intervalSeconds * 1000, undefined, { signal: stopController.signal });
    } catch (error) {
      if (!stopping) throw error;
    }
  }
}

if (isMainModule()) {
  main()
    .catch((error) => {
      console.error("[notification-worker] failed");
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

function isMainModule() {
  const entryPoint = process.argv[1];
  return entryPoint ? import.meta.url === pathToFileURL(entryPoint).href : false;
}
