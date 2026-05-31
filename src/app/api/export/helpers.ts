export const EXPORT_TABLE_NAMES = [
  "cats",
  "items",
  "stock_lots",
  "stock_movements",
  "cat_item_preferences",
  "health_events",
] as const;

export type ExportTableName = (typeof EXPORT_TABLE_NAMES)[number];
export type ExportFormat = "json" | "csv";
export type ExportRow = Record<string, unknown>;
export type ExportData = Partial<Record<ExportTableName, ExportRow[]>>;

export type ParseExportRequestResult =
  | { ok: true; format: ExportFormat; table: ExportTableName | null }
  | { ok: false; error: string };

export function parseExportRequest(params: URLSearchParams): ParseExportRequestResult {
  const format = params.get("format") ?? "json";
  if (format !== "json" && format !== "csv") {
    return { ok: false, error: "仅支持 JSON 或 CSV 导出" };
  }

  const table = params.get("table");
  if (!table) {
    return { ok: true, format, table: null };
  }

  if (!isExportTableName(table)) {
    return { ok: false, error: "不支持导出该数据表" };
  }

  return { ok: true, format, table };
}

export function toCsv(data: ExportData) {
  const rows = Object.entries(data).flatMap(([tableName, entries]) =>
    (entries ?? []).map((entry) => ({ table: tableName, ...entry }) as ExportRow),
  );
  const headers = Array.from(
    rows.reduce((keys, row) => {
      Object.keys(row).forEach((key) => keys.add(key));
      return keys;
    }, new Set<string>(["table"])),
  );

  return [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(",")),
  ].join("\n");
}

export function filterExportData(data: ExportData, table: ExportTableName | null): ExportData {
  return table ? { [table]: data[table] ?? [] } : data;
}

export function exportFileName(format: ExportFormat) {
  const date = new Date().toISOString().slice(0, 10);
  return `paw-stock-export-${date}.${format}`;
}

function isExportTableName(value: string): value is ExportTableName {
  return EXPORT_TABLE_NAMES.includes(value as ExportTableName);
}

function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  const stringValue =
    typeof value === "object" ? JSON.stringify(value) : value instanceof Date ? value.toISOString() : String(value);
  return /[",\n]/.test(stringValue) ? `"${stringValue.replaceAll('"', '""')}"` : stringValue;
}
