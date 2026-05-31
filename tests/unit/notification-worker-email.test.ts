import { describe, expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({
  db: {},
  pool: { end: vi.fn() },
}));

import {
  deliverNotificationEmail,
  type NotificationEmailTransport,
} from "@/worker/notification-worker";

const notification = {
  householdId: "00000000-0000-4000-8000-000000000001",
  type: "low_stock",
  title: "低库存：鸡肉罐头",
  body: "鸡肉罐头 当前库存 2 can，低于或等于阈值 5 can。",
};

describe("notification worker SMTP delivery", () => {
  it("does not resolve recipients or create a transport when SMTP is absent", async () => {
    const getRecipients = vi.fn();
    const createTransport = vi.fn();

    const result = await deliverNotificationEmail(notification, {
      env: {},
      getRecipients,
      createTransport,
    });

    expect(result).toEqual({ sent: false, reason: "smtp_not_configured" });
    expect(getRecipients).not.toHaveBeenCalled();
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("sends notification email through an injected transport when SMTP is configured", async () => {
    const transport: NotificationEmailTransport = {
      sendMail: vi.fn().mockResolvedValue(undefined),
    };
    const getRecipients = vi
      .fn()
      .mockResolvedValue(["owner@example.test", "member@example.test", "owner@example.test", " "]);
    const createTransport = vi.fn().mockReturnValue(transport);

    const result = await deliverNotificationEmail(notification, {
      env: {
        APP_URL: "https://paw.example.test",
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: "2525",
        SMTP_USER: "paw-user",
        SMTP_PASSWORD: "paw-secret",
        SMTP_FROM: "Paw Stock <no-reply@example.test>",
      },
      getRecipients,
      createTransport,
    });

    expect(result).toEqual({ sent: true, recipients: 2 });
    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.example.test",
      port: 2525,
      secure: false,
      auth: { user: "paw-user", pass: "paw-secret" },
      from: "Paw Stock <no-reply@example.test>",
      appUrl: "https://paw.example.test",
    });
    expect(transport.sendMail).toHaveBeenCalledWith({
      from: "Paw Stock <no-reply@example.test>",
      to: ["owner@example.test", "member@example.test"],
      subject: "[Paw Stock] 低库存：鸡肉罐头",
      text: [
        "低库存：鸡肉罐头",
        "",
        "鸡肉罐头 当前库存 2 can，低于或等于阈值 5 can。",
        "",
        "Open Paw Stock: https://paw.example.test",
      ].join("\n"),
    });
    expect(getRecipients).toHaveBeenCalledWith(notification.householdId);
  });

  it("skips SMTP transport when a configured household has no email recipients", async () => {
    const getRecipients = vi.fn().mockResolvedValue([]);
    const createTransport = vi.fn();

    const result = await deliverNotificationEmail(notification, {
      env: {
        SMTP_HOST: "smtp.example.test",
        SMTP_FROM: "Paw Stock <no-reply@example.test>",
      },
      getRecipients,
      createTransport,
    });

    expect(result).toEqual({ sent: false, reason: "no_recipients" });
    expect(createTransport).not.toHaveBeenCalled();
  });
});
