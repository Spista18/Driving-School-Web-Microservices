import { FormEvent, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, ExternalLink, PlugZap, Search, Unplug } from "lucide-react";
import { useLocation } from "react-router-dom";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { formatDateTime, toDateTimeLocalValue, toIsoFromLocalDateTime } from "../lib/date";
import { CALENDAR_OAUTH_STATE_KEY } from "./CalendarCallbackPage";

export function CalendarPage() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const now = useMemo(() => new Date(), []);
  const [successMessage, setSuccessMessage] = useState((location.state as { calendarMessage?: string } | null)?.calendarMessage ?? null);
  const [freeBusyForm, setFreeBusyForm] = useState({
    timeMin: toDateTimeLocalValue(now),
    timeMax: toDateTimeLocalValue(new Date(now.getTime() + 24 * 60 * 60_000)),
    calendarId: "primary"
  });
  const statusQuery = useQuery({ queryKey: ["calendar-status"], queryFn: api.getCalendarStatus });
  const lessonsQuery = useQuery({ queryKey: ["lessons", "calendar"], queryFn: () => api.getLessons() });
  const oauthMutation = useMutation({
    mutationFn: api.getCalendarOAuthUrl,
    onSuccess: (result) => {
      window.location.href = result.url;
    }
  });
  const disconnectMutation = useMutation({
    mutationFn: api.disconnectCalendar,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
      setSuccessMessage("Google Calendar disconnected.");
    }
  });
  const freeBusyMutation = useMutation({
    mutationFn: api.getFreeBusy
  });
  const isConnected = Boolean(statusQuery.data?.connected);

  function handleConnect() {
    const state = crypto.randomUUID();
    sessionStorage.setItem(CALENDAR_OAUTH_STATE_KEY, state);
    setSuccessMessage(null);
    oauthMutation.mutate(state);
  }

  function handleDisconnect() {
    setSuccessMessage(null);
    disconnectMutation.mutate();
  }

  function handleFreeBusySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    freeBusyMutation.mutate({
      calendarId: freeBusyForm.calendarId || "primary",
      timeMin: toIsoFromLocalDateTime(freeBusyForm.timeMin),
      timeMax: toIsoFromLocalDateTime(freeBusyForm.timeMax)
    });
  }

  if (statusQuery.isLoading) {
    return <LoadingState label="Loading calendar" />;
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <div className="space-y-6">
        <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Google Calendar</h2>
          <p className="mt-1 text-sm text-slate-500">Google Calendar is used to check availability and synchronize lessons.</p>
        </div>
        <div className="space-y-4 p-5">
          {statusQuery.isError ? <ErrorState message="Calendar status could not be loaded." /> : null}
          {oauthMutation.isError ? <ErrorState message={oauthMutation.error.message} /> : null}
          {disconnectMutation.isError ? <ErrorState message={disconnectMutation.error.message} /> : null}
          {successMessage ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{successMessage}</div>
          ) : null}

          <div className="rounded-md border border-slate-200 p-4">
            <div className="flex items-start gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-md ${isConnected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                {isConnected ? <CalendarCheck className="h-5 w-5" aria-hidden="true" /> : <PlugZap className="h-5 w-5" aria-hidden="true" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-950">
                  {isConnected ? "Google Calendar connected" : "Google Calendar disconnected"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {isConnected && statusQuery.data?.email ? statusQuery.data.email : "Connect an account before checking free/busy availability."}
                </p>
                {isConnected && statusQuery.data?.scopes?.length ? (
                  <p className="mt-2 break-words text-xs text-slate-400">{statusQuery.data.scopes.join(", ")}</p>
                ) : null}
              </div>
            </div>
          </div>

          {isConnected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnectMutation.isPending}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <Unplug className="h-4 w-4" aria-hidden="true" />
              Disconnect calendar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={oauthMutation.isPending}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Connect Google Calendar
            </button>
          )}
        </div>
        </section>

        <section className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-950">Upcoming lessons</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {(lessonsQuery.data ?? []).slice(0, 5).map((lesson) => (
              <div key={lesson.id} className="flex items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-medium text-slate-950">{lesson.title ?? "Driving lesson"}</p>
                  <p className="mt-1 text-slate-500">{formatDateTime(lesson.startAt)}</p>
                </div>
                <LicenseTypeBadge licenseType={lesson.licenseType} />
              </div>
            ))}
            {!lessonsQuery.isLoading && (lessonsQuery.data ?? []).length === 0 ? (
              <div className="px-5 py-6 text-center text-sm text-slate-500">No upcoming lessons.</div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Free busy</h2>
        </div>
        <form onSubmit={handleFreeBusySubmit} className="space-y-5 p-5">
          {freeBusyMutation.isError ? <ErrorState message={freeBusyMutation.error.message} /> : null}

          <div className="grid gap-5 md:grid-cols-3">
            <Field label="Calendar ID">
              <input
                value={freeBusyForm.calendarId}
                onChange={(event) => setFreeBusyForm((current) => ({ ...current, calendarId: event.target.value }))}
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </Field>
            <Field label="From">
              <input
                required
                type="datetime-local"
                value={freeBusyForm.timeMin}
                onChange={(event) => setFreeBusyForm((current) => ({ ...current, timeMin: event.target.value }))}
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </Field>
            <Field label="To">
              <input
                required
                type="datetime-local"
                value={freeBusyForm.timeMax}
                onChange={(event) => setFreeBusyForm((current) => ({ ...current, timeMax: event.target.value }))}
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </Field>
          </div>

          <button
            type="submit"
            disabled={freeBusyMutation.isPending || !isConnected}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Check availability
          </button>

          {freeBusyMutation.data ? (
            <div className="rounded-md border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                Busy slots
              </div>
              <div className="divide-y divide-slate-100">
                {Object.entries(freeBusyMutation.data.calendars ?? {}).flatMap(([calendarId, calendar]) =>
                  (calendar.busy ?? []).map((slot) => (
                    <div key={`${calendarId}-${slot.start}`} className="px-4 py-3 text-sm text-slate-700">
                      <span className="font-medium text-slate-950">{calendarId}</span>
                      <span className="mx-2 text-slate-400">/</span>
                      {formatDateTime(slot.start)} to {formatDateTime(slot.end)}
                    </div>
                  ))
                )}
                {Object.values(freeBusyMutation.data.calendars ?? {}).every((calendar) => !calendar.busy?.length) ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-500">No busy slots found.</div>
                ) : null}
              </div>
            </div>
          ) : null}
        </form>
      </section>
    </div>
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
