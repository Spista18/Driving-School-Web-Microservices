import type { LessonStatus, LicenseType, Role } from "../lib/types";

const statusClasses: Record<LessonStatus, string> = {
  SCHEDULED: "bg-blue-50 text-blue-700 ring-blue-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 ring-rose-200"
};

const roleClasses: Record<Role, string> = {
  SCHOOL_ADMIN: "bg-violet-50 text-violet-700 ring-violet-200",
  INSTRUCTOR: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  STUDENT: "bg-slate-100 text-slate-700 ring-slate-200"
};

const roleLabels: Record<Role, string> = {
  SCHOOL_ADMIN: "School admin",
  INSTRUCTOR: "Instructor",
  STUDENT: "Student"
};

const licenseClasses: Record<LicenseType, string> = {
  AM: "bg-slate-100 text-slate-700 ring-slate-200",
  A1: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  A2: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  A: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  B1: "bg-blue-50 text-blue-700 ring-blue-200",
  B: "bg-blue-50 text-blue-700 ring-blue-200",
  BE: "bg-blue-50 text-blue-700 ring-blue-200",
  C1: "bg-violet-50 text-violet-700 ring-violet-200",
  C1E: "bg-violet-50 text-violet-700 ring-violet-200",
  C: "bg-violet-50 text-violet-700 ring-violet-200",
  CE: "bg-violet-50 text-violet-700 ring-violet-200",
  D1: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  D1E: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  D: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  DE: "bg-emerald-50 text-emerald-700 ring-emerald-200"
};

export function LessonStatusBadge({ status }: { status: LessonStatus }) {
  return <Badge className={statusClasses[status]} label={status.replace("_", " ")} />;
}

export function RoleBadge({ role }: { role: Role }) {
  return <Badge className={roleClasses[role]} label={roleLabels[role]} />;
}

export function LicenseTypeBadge({ licenseType }: { licenseType: LicenseType }) {
  return <Badge className={licenseClasses[licenseType]} label={licenseType} />;
}

export function ScoreBadge({ score, notEvaluated }: { score: number | null; notEvaluated?: boolean }) {
  if (notEvaluated || score === null) {
    return <Badge className="bg-slate-100 text-slate-600 ring-slate-200" label="N/E" />;
  }

  if (score <= 2) {
    return <Badge className="bg-rose-50 text-rose-700 ring-rose-200" label={String(score)} />;
  }

  if (score === 3) {
    return <Badge className="bg-amber-50 text-amber-800 ring-amber-200" label={String(score)} />;
  }

  return <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200" label={String(score)} />;
}

function Badge({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${className}`}>
      {label}
    </span>
  );
}
