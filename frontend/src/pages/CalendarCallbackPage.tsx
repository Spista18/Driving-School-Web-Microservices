import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorState } from "../components/ErrorState";
import { api } from "../lib/api";

const CALENDAR_OAUTH_STATE_KEY = "drivingschool.calendar.oauth.state";

export function CalendarCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const exchangeStarted = useRef(false);
  const [stateError, setStateError] = useState<string | null>(null);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  const exchangeMutation = useMutation({
    mutationFn: api.exchangeGoogleOAuthCode,
    onSuccess: async () => {
      sessionStorage.removeItem(CALENDAR_OAUTH_STATE_KEY);
      await queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
      navigate("/calendar", { replace: true, state: { calendarMessage: "Google Calendar connected." } });
    }
  });

  useEffect(() => {
    if (oauthError || !code || exchangeStarted.current) {
      return;
    }

    const expectedState = sessionStorage.getItem(CALENDAR_OAUTH_STATE_KEY);

    if (expectedState && state !== expectedState) {
      setStateError("Calendar connection state did not match. Please start the connection again.");
      return;
    }

    exchangeStarted.current = true;
    exchangeMutation.mutate({
      code,
      state,
      redirectUri: `${window.location.origin}/calendar/callback`
    });
  }, [code, exchangeMutation, oauthError, state]);

  const message = oauthError
    ? oauthErrorDescription ?? `Google returned an OAuth error: ${oauthError}`
    : stateError ?? (code ? null : "Google did not return an OAuth code.");

  if (message) {
    return (
      <section className="max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
        <ErrorState message={message} />
        <Link
          to="/calendar"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Back to calendar
        </Link>
      </section>
    );
  }

  return (
    <section className="max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
      {exchangeMutation.isError ? (
        <>
          <ErrorState message={exchangeMutation.error.message} />
          <Link
            to="/calendar"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Back to calendar
          </Link>
        </>
      ) : exchangeMutation.isSuccess ? (
        <div className="flex items-center gap-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          Google Calendar connected.
        </div>
      ) : (
        <div className="flex items-center gap-3 text-sm text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
          Connecting Google Calendar...
        </div>
      )}
    </section>
  );
}

export { CALENDAR_OAUTH_STATE_KEY };
