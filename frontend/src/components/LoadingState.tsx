import { Loader2 } from "lucide-react";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center gap-3 rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
      <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
