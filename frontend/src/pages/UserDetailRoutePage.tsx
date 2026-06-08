import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { RoleBadge } from "../components/StatusBadge";
import { api, getApiErrorMessage } from "../lib/api";
import { displayEmail, displayName, displayRole, isKnownRole } from "../lib/display";

export function UserDetailRoutePage() {
  const { userId } = useParams();
  const userQuery = useQuery({
    queryKey: ["user", userId],
    queryFn: () => api.getUser(userId!),
    enabled: Boolean(userId)
  });

  if (!userId) {
    return <ErrorState message="User profile could not be resolved." />;
  }

  if (userQuery.isLoading) {
    return <LoadingState label="Loading user" />;
  }

  if (userQuery.isError || !userQuery.data) {
    return <ErrorState message={getApiErrorMessage(userQuery.error, "User could not be loaded.")} />;
  }

  const listedUser = userQuery.data;

  if (listedUser.role === "STUDENT") {
    return <Navigate to={`/students/${listedUser.id}`} replace />;
  }

  if (listedUser.role === "INSTRUCTOR") {
    return <Navigate to={`/instructors/${listedUser.id}`} replace />;
  }

  return (
    <section className="max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-950">{displayName(listedUser)}</h2>
      <p className="mt-1 text-sm text-slate-500">{displayEmail(listedUser)}</p>
      <div className="mt-4">
        {isKnownRole(listedUser.role) ? <RoleBadge role={listedUser.role} /> : <span className="text-sm text-slate-500">{displayRole(listedUser)}</span>}
      </div>
      <Link to="/users" className="mt-5 inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
        Back to users
      </Link>
    </section>
  );
}
