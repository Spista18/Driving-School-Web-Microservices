import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, BookOpenCheck, GraduationCap, TrendingUp, Users } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { ScoreBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { licenseTypes } from "../lib/licenseTypes";
import type { CriterionAverage, LicenseType } from "../lib/types";

export function StatisticsPage() {
  const { user } = useAuth();
  const [licenseType, setLicenseType] = useState<LicenseType | "">("");
  const statsQuery = useQuery({
    queryKey: ["school-statistics", licenseType],
    queryFn: () => api.getSchoolStatistics({ licenseType: licenseType || undefined }),
    enabled: user?.role === "SCHOOL_ADMIN"
  });

  if (user?.role !== "SCHOOL_ADMIN") {
    return <ErrorState message="Only school administrators can view school statistics." />;
  }

  if (statsQuery.isLoading) {
    return <LoadingState label="Loading statistics" />;
  }

  if (statsQuery.isError || !statsQuery.data) {
    return <ErrorState message="School statistics could not be loaded." />;
  }

  const stats = statsQuery.data;

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">School statistics</h2>
            <p className="mt-1 text-sm text-slate-500">Driving school performance by license type.</p>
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
          <MetricCard icon={GraduationCap} label="Students" value={stats.totalStudents} />
          <MetricCard icon={Users} label="Instructors" value={stats.totalInstructors} />
          <MetricCard icon={BookOpenCheck} label="Lessons" value={stats.totalLessons} />
          <MetricCard icon={BarChart3} label="Completed" value={stats.completedLessons} />
          <MetricCard icon={TrendingUp} label="Average score" value={stats.averageScoreOverall ?? "N/A"} />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <StatsTable title="Average by criterion" rows={stats.averageScoreByCriterion} />
        <StatsTable title="Weakest criteria" rows={stats.weakestCriteria} />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <StatsTable title="Strongest criteria" rows={stats.strongestCriteria} />
        <section className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Variation</h2>
          </div>
          <div className="space-y-3 p-5 text-sm text-slate-700">
            <p>Average variation per lesson: <span className="font-semibold text-slate-950">{stats.averageVariationPerLesson ?? "N/A"}</span></p>
            <p>Average lessons to completion: <span className="font-semibold text-slate-950">{stats.averageLessonsToCompletion ?? "N/A"}</span></p>
          </div>
        </section>
      </section>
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
            {rows.map((row) => (
              <tr key={row.criterionId}>
                <td className="px-5 py-4 text-slate-900">{row.criterionName}</td>
                <td className="px-5 py-4">
                  <ScoreBadge score={Math.round(row.averageScore)} />
                </td>
                <td className="px-5 py-4 text-slate-600">{row.count}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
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
