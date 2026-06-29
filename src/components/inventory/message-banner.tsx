export function MessageBanner({
  success,
  error,
}: {
  success?: string;
  error?: string;
}) {
  const message = success || error;
  if (!message) return null;

  return (
    <div
      className={
        error
          ? "rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
          : "rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
      }
    >
      {message}
    </div>
  );
}

export async function readRouteMessage(
  searchParams?: Promise<Record<string, string | string[] | undefined>>,
) {
  const params = searchParams ? await searchParams : {};
  return {
    success: firstParam(params.success),
    error: firstParam(params.error),
    field: firstParam(params.field),
    selectedItemId: firstParam(params.itemId),
    barcode: firstParam(params.barcode),
    shoppingListItemId: firstParam(params.shoppingListItemId),
    itemQuery: firstParam(params.itemQuery),
    mode: firstParam(params.mode),
  };
}

function firstParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}
