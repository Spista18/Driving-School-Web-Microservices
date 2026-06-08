import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, CalendarDays, GraduationCap, TrendingUp, Users } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge, ScoreBadge } from "../components/StatusBadge";
import { api, getApiErrorMessage } from "../lib/api";
import { asArray, displayEmail, displayName, displayNumber, isKnownLicenseType } from "../lib/display";
import { licenseTypes } from "../lib/licenseTypes";
import type { CriterionAverage, LicenseType } from "../lib/types";

export function InstructorDetailPage() {
  const { instructorId } = useParams();
  const { user } = useAuth();
  const resolvedInstructorId = instructorId ?? user?.id;
  const [licenseType, setLicenseType] = useState<LicenseType | "">("");
  const statsQuery = useQuery({
    queryKey: ["instructor-statistics", resolvedInstructorId, licenseType],
    queryFn: () => api.getInstructorStatistics(resolvedInstructorId!, { licenseType: licenseType || undefined }),
    enabled: Boolean(resolvedInstructorId)
  });

  if (!resolvedInstructorId) {
    return <ErrorState message="Instructor profile could not be resolved." />;
  }

  if (statsQuery.isLoading) {
    return <LoadingState label="Loading instructor statistics" />;
  }

  if (statsQuery.isError || !statsQuery.data) {
    return <ErrorState message={getApiErrorMessage(statsQuery.error, "Instructor statistics could not be loaded.")} />;
  }

  const stats = statsQuery.data;
  const averageByCriterion = asArray<CriterionAverage>(stats.averageByCriterion);
  const weakestCriteria = asArray<CriterionAverage>(stats.weakestCriteria);
  const lessonsByLicenseType = asArray<{ licenseType: LicenseType; count: number }>(stats.lessonsByLicenseType).filter((row) => typeof row.count === "number" && row.count > 0);
  const weeklyLessons = asArray<{ weekStart: string; count: number }>(stats.weeklyLessons);

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">{displayName(stats.instructor)}</h2>
            <p className="mt-1 text-sm text-slate-500">{displayEmail(stats.instructor)}</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">License</span>
            <select
              value={licenseType}
              onChange={(event) => setLicenseType(event.target.value as LicenseType | "")}
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All licenses</option>
              {licenseTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-5">
          <MetricCard icon={BookOpenCheck} label="Lessons" value={displayNumber(stats.totalLessons)} />
          <MetricCard icon={CalendarDays} label="Completed" value={displayNumber(stats.completedLessons)} />
          <MetricCard icon={Users} label="Students" value={displayNumber(stats.uniqueStudents)} />
          <MetricCard icon={TrendingUp} label="Average score" value={displayNumber(stats.averageScoreGiven)} />
          <MetricCard icon={GraduationCap} label="Improvement" value={displayNumber(stats.studentImprovementEstimate)} />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <StatsTable title="Average by criterion" rows={averageByCriterion} />
        <StatsTable title="Weakest criteria" rows={weakestCriteria} />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Lessons by license type</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {lessonsByLicenseType.map((row, index) => {
              const licenseType = isKnownLicenseType(row.licenseType) ? row.licenseType : null;

              return (
                <div key={row.licenseType ?? `license-${index}`} className="flex items-center justify-between px-5 py-3 text-sm">
                  {licenseType ? <LicenseTypeBadge licenseType={licenseType} /> : <span className="text-slate-500">No license</span>}
                  <span className="font-semibold text-slate-950">{displayNumber(row.count)}</span>
                </div>
              );
            })}
            {lessonsByLicenseType.length === 0 ? <div className="px-5 py-8 text-center text-sm text-slate-500">No lessons available yet.</div> : null}
          </div>
        </section>

        <section className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Weekly lessons</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {weeklyLessons.map((row, index) => (
              <div key={row.weekStart ?? `week-${index}`} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="text-slate-700">{row.weekStart ?? "-"}</span>
                <span className="font-semibold text-slate-950">{displayNumber(row.count)}</span>
              </div>
            ))}
            {weeklyLessons.length === 0 ? <div className="px-5 py-8 text-center text-sm text-slate-500">No weekly lesson data.</div> : null}
          </div>
        </section>
      </section>

      {user?.role === "SCHOOL_ADMIN" ? (
        <Link to="/users" className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Back to users
        </Link>
      ) : null}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-blue-50 text-blue-700">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function StatsTable({ title, rows }: { title: string; rows: CriterionAverage[] }) {
  const safeRows = asArray<CriterionAverage>(rows);

  return (
    <section className="rounded-md border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-950">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Criterion</th>
              <th className="px-5 py-3">Average</th>
              <th className="px-5 py-3">Count</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {safeRows.map((row, index) => {
              const averageScore = typeof row.averageScore === "number" && Number.isFinite(row.averageScore) ? Math.round(row.averageScore) : null;

              return (
              <tr key={row.criterionId ?? `${row.criterionName ?? "criterion"}-${index}`}>
                <td className="px-5 py-4 text-slate-900">{row.criterionName ?? "Unnamed criterion"}</td>
                <td className="px-5 py-4">
                  {averageScore === null ? "-" : <ScoreBadge score={averageScore} />}
                </td>
                <td className="px-5 py-4 text-slate-600">{displayNumber(row.count)}</td>
              </tr>
              );
            })}
            {safeRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-8 text-center text-slate-500">
                  No score data.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
