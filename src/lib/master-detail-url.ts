type SearchParamValue = string | string[] | undefined;

export function buildPanelSelectionHref({
  basePath,
  selectionKey,
  selectionId,
  params,
  preserveKeys,
  dropValues = {},
}: {
  basePath: string;
  selectionKey: string;
  selectionId: string;
  params: Record<string, SearchParamValue>;
  preserveKeys: string[];
  dropValues?: Record<string, string>;
}) {
  const nextParams = new URLSearchParams();

  for (const key of preserveKeys) {
    const value = firstParam(params[key]);
    if (!value || dropValues[key] === value) continue;
    nextParams.set(key, value);
  }

  nextParams.set(selectionKey, selectionId);
  return `${basePath}?${nextParams.toString()}`;
}

function firstParam(value: SearchParamValue) {
  if (Array.isArray(value)) return value[0];
  return value;
}
