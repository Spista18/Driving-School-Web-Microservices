import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, CalendarClock, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge, ScoreBadge } from "../components/StatusBadge";
import { api, getApiErrorMessage } from "../lib/api";
import { asArray, displayDateTime, displayEmail, displayName, displayNumber, isKnownLicenseType } from "../lib/display";
import { licenseTypes } from "../lib/licenseTypes";
import type { CriterionAverage, Evaluation, EvaluationScore, LicenseType } from "../lib/types";

export function StudentDetailPage() {
  const { studentId } = useParams();
  const { user } = useAuth();
  const resolvedStudentId = studentId ?? user?.id;
  const [licenseType, setLicenseType] = useState<LicenseType | "">("");
  const summaryQuery = useQuery({
    queryKey: ["student-summary", resolvedStudentId, licenseType],
    queryFn: () => api.getStudentSummary(resolvedStudentId!, { licenseType: licenseType || undefined }),
    enabled: Boolean(resolvedStudentId)
  });

  if (!resolvedStudentId) {
    return <ErrorState message="Student profile could not be resolved." />;
  }

  if (summaryQuery.isLoading) {
    return <LoadingState label="Loading student progress" />;
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return <ErrorState message={getApiErrorMessage(summaryQuery.error, "Student summary could not be loaded.")} />;
  }

  const summary = summaryQuery.data;
  const lastEvaluations = asArray<Evaluation>(summary.lastEvaluations);
  const averagesByCriterion = asArray<CriterionAverage>(summary.averagesByCriterion);
  const criticalIssues = asArray<CriterionAverage>(summary.criticalIssues);
  const averageTrend = asArray<{ evaluationId: string; date: string; averageScore: number }>(summary.averageTrend);
  const latestEvaluation = lastEvaluations[0];

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">{displayName(summary.student)}</h2>
            <p className="mt-1 text-sm text-slate-500">{displayEmail(summary.student)}</p>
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
        <div className="grid gap-4 p-5 md:grid-cols-4">
          <MetricCard icon={BookOpenCheck} label="Completed lessons" value={displayNumber(summary.completedLessons)} />
          <MetricCard icon={CalendarClock} label="Upcoming lessons" value={displayNumber(summary.upcomingLessons)} />
          <MetricCard icon={TrendingUp} label="Average score" value={displayNumber(summary.averageScore)} />
          <MetricCard icon={TrendingDown} label="Critical issues" value={criticalIssues.length} />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Average by criterion</h2>
          </div>
          <CriterionTable rows={averagesByCriterion} />
        </div>

        <div className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Critical issues</h2>
          </div>
          <CriterionTable rows={criticalIssues} compact />
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Last three evaluations</h2>
          {latestEvaluation?.notes ? <p className="mt-1 text-sm text-slate-500">Latest notes: {latestEvaluation.notes}</p> : null}
        </div>
        <div className="divide-y divide-slate-100">
          {lastEvaluations.map((evaluation, index) => {
            const licenseType = isKnownLicenseType(evaluation.licenseType) ? evaluation.licenseType : null;
            const scores = asArray<EvaluationScore>(evaluation.scores);

            return (
            <div key={evaluation.id ?? `${evaluation.createdAt ?? "evaluation"}-${index}`} className="px-5 py-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-slate-950">{displayDateTime(evaluation.createdAt)}</p>
                  <p className="mt-1 text-sm text-slate-500">Instructor: {displayName(evaluation.instructor)}</p>
                </div>
                {licenseType ? <LicenseTypeBadge licenseType={licenseType} /> : <span className="text-sm text-slate-500">No license</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {scores.map((score, scoreIndex) => (
                  <div key={score.id ?? `${score.criterionId ?? "score"}-${scoreIndex}`} className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600">
                    <span>{score.criterion?.name ?? "Unnamed criterion"}</span>
                    <ScoreBadge score={score.score ?? null} notEvaluated={Boolean(score.notEvaluated)} />
                  </div>
                ))}
              </div>
              {evaluation.notes ? <p className="mt-3 text-sm text-slate-600">{evaluation.notes}</p> : null}
            </div>
            );
          })}
          {lastEvaluations.length === 0 ? <div className="px-5 py-8 text-center text-sm text-slate-500">No evaluations available yet.</div> : null}
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Average trend</h2>
        </div>
        <TrendTable points={averageTrend} />
      </section>

      {user?.role !== "STUDENT" ? (
        <Link to="/users" className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Back to users
        </Link>
      ) : null}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }: { icon: typeof BookOpenCheck; label: string; value: string | number }) {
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

function CriterionTable({ rows, compact = false }: { rows: CriterionAverage[]; compact?: boolean }) {
  const safeRows = asArray<CriterionAverage>(rows);

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3">Criterion</th>
            <th className="px-5 py-3">Average</th>
            {!compact ? <th className="px-5 py-3">Count</th> : null}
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
              {!compact ? <td className="px-5 py-4 text-slate-600">{displayNumber(row.count)}</td> : null}
            </tr>
            );
          })}
          {safeRows.length === 0 ? (
            <tr>
              <td colSpan={compact ? 2 : 3} className="px-5 py-8 text-center text-slate-500">
                No score data.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function TrendTable({ points }: { points: Array<{ evaluationId: string; date: string; averageScore: number }> }) {
  const safePoints = asArray<{ evaluationId: string; date: string; averageScore: number }>(points);

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3">Date</th>
            <th className="px-5 py-3">Average score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {safePoints.map((point, index) => (
            <tr key={point.evaluationId ?? `${point.date ?? "trend"}-${index}`}>
              <td className="px-5 py-4 text-slate-700">{displayDateTime(point.date)}</td>
              <td className="px-5 py-4">{displayNumber(point.averageScore)}</td>
            </tr>
          ))}
          {safePoints.length === 0 ? (
            <tr>
              <td colSpan={2} className="px-5 py-8 text-center text-slate-500">
                No trend data.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
