import { CheckCircle2, CircleAlert } from "lucide-react";

import { cn } from "@/components/ui/utils";

export function FlashMessage({
  success,
  error,
  className,
}: {
  success?: string | string[];
  error?: string | string[];
  className?: string;
}) {
  const successMessage = Array.isArray(success) ? success[0] : success;
  const errorMessage = Array.isArray(error) ? error[0] : error;
  const message = errorMessage || successMessage;
  if (!message) return null;

  const isError = Boolean(errorMessage);

  return (
    <div
      className={cn(
        "flex min-w-0 items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-medium leading-5",
        isError
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
        className,
      )}
      role={isError ? "alert" : "status"}
    >
      {isError ? (
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span className="min-w-0 break-words">{message}</span>
    </div>
  );
}
