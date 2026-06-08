import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Chrome, Loader2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { isFirebaseConfigured } from "../config/firebase";

export function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/";

  if (auth.isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  async function handleLogin() {
    setError(null);
    setIsSubmitting(true);

    try {
      await auth.loginWithGoogle();
      navigate(from, { replace: true });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1fr_460px]">
      <section className="hidden border-r border-slate-200 bg-white px-12 py-10 lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-md bg-blue-600 text-lg font-semibold text-white">
            DS
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-950">DrivingSchool</p>
            <p className="text-sm text-slate-500">Operations workspace</p>
          </div>
        </div>
        <div className="max-w-xl">
          <p className="text-sm font-medium uppercase tracking-wide text-emerald-700">Web platform</p>
          <h1 className="mt-4 text-5xl font-semibold leading-tight text-slate-950">Manage lessons, calendars, and people from one clean workspace.</h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            Built for instructors, students, and school administrators with a microservices backend behind the gateway.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          {["Firebase Auth", "PostgreSQL", "Google Calendar"].map((item) => (
            <div key={item} className="rounded-md border border-slate-200 px-3 py-2 text-slate-600">
              {item}
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-md border border-slate-200 bg-white p-6 shadow-panel">
          <div className="mb-6">
            <p className="text-sm font-medium text-blue-700">DrivingSchool</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-950">Sign in</h2>
          </div>

          {!isFirebaseConfigured ? (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <div className="flex gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                <span>Firebase web environment variables are required before Google sign-in can open.</span>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>
          ) : null}

          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={!isFirebaseConfigured || isSubmitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Chrome className="h-4 w-4" aria-hidden="true" />}
            Continue with Google
          </button>
        </div>
      </section>
    </main>
  );
}
