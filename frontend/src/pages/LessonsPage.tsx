import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, PlusCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LessonStatusBadge, LicenseTypeBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/date";
import { licenseTypes } from "../lib/licenseTypes";
import type { Lesson, LicenseType } from "../lib/types";

export function LessonsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [licenseType, setLicenseType] = useState<LicenseType | "">("");
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<Lesson | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const lessonsQuery = useQuery({
    queryKey: ["lessons", licenseType, includeCancelled],
    queryFn: () => api.getLessons({ licenseType: licenseType || undefined, includeCancelled })
  });
  const deleteMutation = useMutation({
    mutationFn: api.deleteLesson,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["lessons"] });
      setSuccessMessage("Lesson cancelled.");
      setLessonToDelete(null);
    }
  });

  if (lessonsQuery.isLoading) {
    return <LoadingState label="Loading lessons" />;
  }

  if (lessonsQuery.isError) {
    return <ErrorState message="Lessons could not be loaded." />;
  }

  const lessons = lessonsQuery.data ?? [];
  const canCreate = user?.role === "INSTRUCTOR" || user?.role === "SCHOOL_ADMIN";
  const canDelete = (lesson: Lesson) => user?.role === "SCHOOL_ADMIN" || (user?.role === "INSTRUCTOR" && lesson.instructorId === user.id);
  const canEvaluate = (lesson: Lesson) => (user?.role === "INSTRUCTOR" && lesson.instructorId === user.id) || user?.role === "SCHOOL_ADMIN";

  return (
    <>
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Lessons</h2>
            <p className="mt-1 text-sm text-slate-500">{lessons.length} visible lessons</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
            <label className="mt-6 inline-flex h-10 items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(event) => setIncludeCancelled(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Show cancelled
            </label>
            {canCreate ? (
              <Link
                to="/lessons/new"
                className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Create lesson
              </Link>
            ) : null}
          </div>
        </div>

        {successMessage ? (
          <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-3 text-sm text-emerald-800">{successMessage}</div>
        ) : null}
        {deleteMutation.isError ? (
          <div className="border-b border-slate-200 px-5 py-4">
            <ErrorState message={deleteMutation.error.message} />
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Start</th>
                <th className="px-5 py-3">End</th>
                <th className="px-5 py-3">License</th>
                <th className="px-5 py-3">Instructor</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Calendar</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lessons.map((lesson) => (
                <tr key={lesson.id}>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDateTime(lesson.startAt)}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDateTime(lesson.endAt)}</td>
                  <td className="px-5 py-4">
                    <LicenseTypeBadge licenseType={lesson.licenseType} />
                  </td>
                  <td className="px-5 py-4 text-slate-900">{lesson.instructor.name ?? lesson.instructor.email}</td>
                  <td className="px-5 py-4">
                    <Link to={`/students/${lesson.studentId}`} className="font-medium text-blue-700 hover:text-blue-800">
                      {lesson.student.name ?? lesson.student.email}
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    <LessonStatusBadge status={lesson.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-500">{lesson.calendarEventId ? "Synced" : "Not synced"}</td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      {canEvaluate(lesson) && lesson.status !== "CANCELLED" ? (
                        <Link
                          to={`/lessons/${lesson.id}/evaluate`}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                          Evaluate
                        </Link>
                      ) : null}
                      {canDelete(lesson) && lesson.status !== "CANCELLED" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSuccessMessage(null);
                            setLessonToDelete(lesson);
                          }}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Cancel
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {lessons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                    No lessons found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {lessonToDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4">
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex gap-3">
              <div className="flex h-10 w-10 flex-none items-center justify-center rounded-md bg-rose-50 text-rose-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-950">Cancel lesson?</h2>
                <p className="mt-2 text-sm text-slate-600">
                  This marks the lesson as cancelled and removes it from normal lesson lists.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLessonToDelete(null)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Keep lesson
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(lessonToDelete.id)}
                disabled={deleteMutation.isPending}
                className="inline-flex h-10 items-center justify-center rounded-md bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Cancel lesson
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
