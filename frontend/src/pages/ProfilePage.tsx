import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, School, Shield } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { RoleBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import type { Role } from "../lib/types";

const roles: Role[] = ["STUDENT", "INSTRUCTOR", "SCHOOL_ADMIN"];
const isDevRoleSwitchEnabled = import.meta.env.VITE_ENABLE_DEV_ROLE_SWITCH === "true";

export function ProfilePage() {
  const { user: cachedUser, setUserProfile } = useAuth();
  const queryClient = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: api.getProfile,
    initialData: cachedUser ?? undefined
  });
  const roleMutation = useMutation({
    mutationFn: api.updateMyRole,
    onSuccess: async (updatedUser) => {
      setUserProfile(updatedUser);
      queryClient.setQueryData(["profile"], updatedUser);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["lessons"] });
    }
  });

  if (profileQuery.isLoading) {
    return <LoadingState label="Loading profile" />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return <ErrorState message="Profile could not be loaded." />;
  }

  const user = profileQuery.data;

  return (
    <div className="max-w-3xl space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-4 border-b border-slate-200 px-5 py-5">
          {user.photoUrl ? (
            <img src={user.photoUrl} alt="" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-xl font-semibold text-emerald-800">
              {(user.name ?? user.email).slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-xl font-semibold text-slate-950">{user.name ?? user.email}</h2>
            <p className="mt-1 text-sm text-slate-500">Signed in with Firebase Authentication</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          <ProfileRow icon={Mail} label="Email" value={user.email} />
          <ProfileRow icon={Shield} label="Role" value={<RoleBadge role={user.role} />} />
          <ProfileRow icon={School} label="School" value={user.school?.name ?? "Unassigned"} />
        </div>
      </section>

      {user.role === "INSTRUCTOR" ? (
        <Link
          to="/statistics/me"
          className="inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          My Statistics
        </Link>
      ) : null}

      {isDevRoleSwitchEnabled ? (
        <section className="rounded-md border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-base font-semibold text-amber-950">Development role switcher</h2>
          <p className="mt-1 text-sm text-amber-900">Visible only when VITE_ENABLE_DEV_ROLE_SWITCH=true.</p>
          {roleMutation.isError ? <div className="mt-4"><ErrorState message={roleMutation.error.message} /></div> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {roles.map((role) => (
              <button
                key={role}
                type="button"
                disabled={roleMutation.isPending || user.role === role}
                onClick={() => roleMutation.mutate(role)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:bg-amber-100 disabled:text-amber-600"
              >
                {role === "SCHOOL_ADMIN" ? "School admin" : role.charAt(0) + role.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ProfileRow({
  icon: Icon,
  label,
  value
}: {
  icon: typeof Mail;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-[180px_1fr]">
      <div className="flex items-center gap-2 font-medium text-slate-600">
        <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
        {label}
      </div>
      <div className="text-slate-950">{value}</div>
    </div>
  );
}
