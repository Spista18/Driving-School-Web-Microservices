import { FormEvent, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Save } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { api } from "../lib/api";
import { toDateTimeLocalValue, toIsoFromLocalDateTime } from "../lib/date";
import { licenseTypes } from "../lib/licenseTypes";
import type { LessonStatus, LicenseType } from "../lib/types";

const statuses: LessonStatus[] = ["SCHEDULED", "COMPLETED", "CANCELLED"];

export function CreateLessonPage() {
  const { user } = useAuth();
  const canCreate = user?.role === "INSTRUCTOR" || user?.role === "SCHOOL_ADMIN";
  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: () => api.getUsers(),
    enabled: canCreate
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const now = useMemo(() => new Date(), []);
  const [form, setForm] = useState({
    instructorId: "",
    studentId: "",
    licenseType: "B" as LicenseType,
    title: "",
    startAt: toDateTimeLocalValue(now),
    endAt: toDateTimeLocalValue(new Date(now.getTime() + 60 * 60_000)),
    status: "SCHEDULED" as LessonStatus,
    notes: ""
  });

  const createMutation = useMutation({
    mutationFn: api.createLesson,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["lessons"] });
      navigate("/lessons");
    }
  });

  if (!canCreate) {
    return (
      <section className="max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950">Create lesson</h2>
        <p className="mt-2 text-sm text-slate-600">Students can view scheduled lessons, but lesson creation is managed by instructors and school administrators.</p>
      </section>
    );
  }

  if (usersQuery.isLoading) {
    return <LoadingState label="Loading users" />;
  }

  if (usersQuery.isError || !user) {
    return <ErrorState message="Users could not be loaded." />;
  }

  const users = usersQuery.data ?? [];
  const instructors = user.role === "SCHOOL_ADMIN" ? users.filter((listedUser) => listedUser.role === "INSTRUCTOR") : [user];
  const students = users.filter((listedUser) => listedUser.role === "STUDENT");
  const selectedInstructorId = user.role === "INSTRUCTOR" ? user.id : form.instructorId;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      instructorId: selectedInstructorId,
      studentId: form.studentId,
      licenseType: form.licenseType,
      startAt: toIsoFromLocalDateTime(form.startAt),
      endAt: toIsoFromLocalDateTime(form.endAt),
      status: form.status,
      title: form.title.trim() || null,
      notes: form.notes.trim() || null
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-950">Create lesson</h2>
      </div>

      <div className="space-y-5 p-5">
        {createMutation.isError ? <ErrorState message={createMutation.error.message} /> : null}

        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Instructor">
            <select
              required
              disabled={user.role === "INSTRUCTOR"}
              value={selectedInstructorId}
              onChange={(event) => setForm((current) => ({ ...current, instructorId: event.target.value }))}
              className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            >
              <option value="">Select instructor</option>
              {instructors.map((listedUser) => (
                <option key={listedUser.id} value={listedUser.id}>
                  {listedUser.name ?? listedUser.email}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Student">
            <select
              required
              value={form.studentId}
              onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))}
              className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select student</option>
              {students.map((listedUser) => (
                <option key={listedUser.id} value={listedUser.id}>
                  {listedUser.name ?? listedUser.email}
                </option>
              ))}
            </select>
          </Field>

          <Field label="License type">
            <select
              required
              value={form.licenseType}
              onChange={(event) => setForm((current) => ({ ...current, licenseType: event.target.value as LicenseType }))}
              className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {licenseTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Start time">
            <input
              required
              type="datetime-local"
              value={form.startAt}
              onChange={(event) => setForm((current) => ({ ...current, startAt: event.target.value }))}
              className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </Field>

          <Field label="End time">
            <input
              required
              type="datetime-local"
              value={form.endAt}
              onChange={(event) => setForm((current) => ({ ...current, endAt: event.target.value }))}
              className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </Field>

          <Field label="Status">
            <select
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as LessonStatus }))}
              className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Title">
          <input
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </Field>

        <Field label="Notes">
          <textarea
            rows={4}
            value={form.notes}
            onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </Field>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createMutation.isPending || !selectedInstructorId || !form.studentId || students.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Save lesson
          </button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}
