import { AlertTriangle } from "lucide-react";

export function ErrorState({ title = "Something went wrong", message }: { title?: string; message?: string }) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">{title}</p>
          {message ? <p className="mt-1 text-red-700">{message}</p> : null}
        </div>
      </div>
    </div>
  );
}
