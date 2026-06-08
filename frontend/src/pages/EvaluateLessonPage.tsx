import { FormEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge, ScoreBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/date";

type ScoreState = Record<string, { score: number | null; notEvaluated: boolean }>;

export function EvaluateLessonPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState("");
  const [scores, setScores] = useState<ScoreState>({});
  const lessonQuery = useQuery({
    queryKey: ["lesson", lessonId],
    queryFn: () => api.getLesson(lessonId!),
    enabled: Boolean(lessonId)
  });
  const criteriaQuery = useQuery({
    queryKey: ["criteria", lessonQuery.data?.licenseType],
    queryFn: () => api.getCriteria({ licenseType: lessonQuery.data!.licenseType }),
    enabled: Boolean(lessonQuery.data?.licenseType)
  });
  const submitMutation = useMutation({
    mutationFn: api.createEvaluation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["lessons"] });
      await queryClient.invalidateQueries({ queryKey: ["lesson", lessonId] });
      navigate("/lessons", { replace: true });
    }
  });
  const criteria = useMemo(() => criteriaQuery.data ?? [], [criteriaQuery.data]);

  useEffect(() => {
    setScores((current) => {
      const next = { ...current };
      for (const criterion of criteria) {
        next[criterion.id] ??= { score: null, notEvaluated: true };
      }
      return next;
    });
  }, [criteria]);

  if (lessonQuery.isLoading || criteriaQuery.isLoading) {
    return <LoadingState label="Loading evaluation" />;
  }

  if (lessonQuery.isError || !lessonQuery.data) {
    return <ErrorState message="Lesson could not be loaded." />;
  }

  if (criteriaQuery.isError) {
    return <ErrorState message="Evaluation criteria could not be loaded." />;
  }

  const lesson = lessonQuery.data;

  function setCriterionScore(criterionId: string, score: number) {
    setScores((current) => ({ ...current, [criterionId]: { score, notEvaluated: false } }));
  }

  function setNotEvaluated(criterionId: string, notEvaluated: boolean) {
    setScores((current) => ({
      ...current,
      [criterionId]: {
        score: notEvaluated ? null : current[criterionId]?.score ?? 3,
        notEvaluated
      }
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitMutation.mutate({
      lessonId: lesson.id,
      studentId: lesson.studentId,
      instructorId: lesson.instructorId,
      licenseType: lesson.licenseType,
      notes: notes.trim() || null,
      scores: criteria.map((criterion) => ({
        criterionId: criterion.id,
        score: scores[criterion.id]?.notEvaluated ? null : scores[criterion.id]?.score ?? null,
        notEvaluated: scores[criterion.id]?.notEvaluated ?? true
      }))
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Evaluate lesson</h2>
            <p className="mt-1 text-sm text-slate-500">
              {formatDateTime(lesson.startAt)} with {lesson.student.name ?? lesson.student.email}
            </p>
          </div>
          <LicenseTypeBadge licenseType={lesson.licenseType} />
        </div>

        {submitMutation.isError ? (
          <div className="border-b border-slate-200 px-5 py-4">
            <ErrorState message={submitMutation.error.message} />
          </div>
        ) : null}

        <div className="divide-y divide-slate-100">
          {criteria.map((criterion) => {
            const current = scores[criterion.id] ?? { score: null, notEvaluated: true };

            return (
              <div key={criterion.id} className="grid gap-4 px-5 py-4 lg:grid-cols-[220px_1fr_160px] lg:items-center">
                <div>
                  <p className="font-medium text-slate-950">{criterion.name}</p>
                  {criterion.description ? <p className="mt-1 text-sm text-slate-500">{criterion.description}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() => setCriterionScore(criterion.id, score)}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-md border text-sm font-semibold ${
                        current.score === score && !current.notEvaluated
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-300 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {score}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700">
                  <span>Not evaluated</span>
                  <input
                    type="checkbox"
                    checked={current.notEvaluated}
                    onChange={(event) => setNotEvaluated(criterion.id, event.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                </label>
                <div className="lg:col-start-3">
                  <ScoreBadge score={current.score} notEvaluated={current.notEvaluated} />
                </div>
              </div>
            );
          })}
          {criteria.length === 0 ? <div className="px-5 py-8 text-center text-sm text-slate-500">No active criteria for this license type.</div> : null}
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Notes</span>
          <textarea
            rows={5}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Link
            to="/lessons"
            className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitMutation.isPending || criteria.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Submit evaluation
          </button>
        </div>
      </section>
    </form>
  );
}
