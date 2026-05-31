import { differenceInCalendarDays, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

export type ExpirationStatus = "none" | "expired" | "expiring" | "normal";

export function getExpirationStatus(input: {
  expirationDate: string | null;
  today: string;
  warningDays: number;
}) {
  if (!input.expirationDate) {
    return { status: "none" as const, daysUntilExpiration: null };
  }

  const daysUntilExpiration = differenceInCalendarDays(
    parseISO(input.expirationDate),
    parseISO(input.today),
  );

  if (daysUntilExpiration < 0) {
    return { status: "expired" as const, daysUntilExpiration };
  }

  if (daysUntilExpiration <= input.warningDays) {
    return { status: "expiring" as const, daysUntilExpiration };
  }

  return { status: "normal" as const, daysUntilExpiration };
}

export function getTodayInTimeZone(timeZone: string, now = new Date()) {
  return formatInTimeZone(now, timeZone, "yyyy-MM-dd");
}
