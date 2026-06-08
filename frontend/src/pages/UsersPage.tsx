import { FormEvent, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge, RoleBadge } from "../components/StatusBadge";
import { api, getApiErrorMessage } from "../lib/api";
import { displayEmail, displayName, displayRole, isKnownLicenseType, isKnownRole } from "../lib/display";
import { licenseTypes } from "../lib/licenseTypes";
import type { LicenseType, Role, UserProfile } from "../lib/types";

const tabs: Array<{ role: Role; label: string }> = [
  { role: "STUDENT", label: "Students" },
  { role: "INSTRUCTOR", label: "Instructors" },
  { role: "SCHOOL_ADMIN", label: "Admins" }
];

export function UsersPage() {
  const { user, setUserProfile } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [activeRole, setActiveRole] = useState<Role>(user?.role === "INSTRUCTOR" ? "STUDENT" : "STUDENT");
  const [search, setSearch] = useState("");
  const [licenseType, setLicenseType] = useState<LicenseType | "">("");
  const [createOpen, setCreateOpen] = useState(false);
  const [userToDeactivate, setUserToDeactivate] = useState<UserProfile | null>(null);
  const [newUser, setNewUser] = useState({
    email: "",
    firstName: "",
    lastName: "",
    role: "STUDENT" as "STUDENT" | "INSTRUCTOR",
    licenseType: "B" as LicenseType
  });
  const isStudentsRoute = location.pathname.startsWith("/students");
  const canAccess = user?.role === "SCHOOL_ADMIN" || user?.role === "INSTRUCTOR";
  const usersQuery = useQuery({
    queryKey: [isStudentsRoute || user?.role === "INSTRUCTOR" ? "students" : "users", activeRole, search, licenseType],
    queryFn: () =>
      isStudentsRoute || user?.role === "INSTRUCTOR"
        ? api.getStudents({ search, licenseType: licenseType || undefined })
        : api.getUsers({ role: activeRole, search, licenseType: licenseType || undefined }),
    enabled: canAccess
  });
  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) => api.updateUserRole(userId, role),
    onSuccess: async (updatedUser) => {
      if (updatedUser.id === user?.id) {
        setUserProfile(updatedUser);
      }

      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    }
  });
  const createMutation = useMutation({
    mutationFn: api.createManagedUser,
    onSuccess: async () => {
      setCreateOpen(false);
      setNewUser({ email: "", firstName: "", lastName: "", role: "STUDENT", licenseType: "B" });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    }
  });
  const deactivateMutation = useMutation({
    mutationFn: api.deactivateUser,
    onSuccess: async () => {
      setUserToDeactivate(null);
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    }
  });
  const users = Array.isArray(usersQuery.data) ? usersQuery.data : [];
  const visibleTabs = user?.role === "INSTRUCTOR" || isStudentsRoute ? tabs.filter((tab) => tab.role === "STUDENT") : tabs;
  const canUpdate = user?.role === "SCHOOL_ADMIN";
  const activeTabLabel = tabs.find((tab) => tab.role === activeRole)?.label ?? "Users";
  const pageTitle = user?.role === "INSTRUCTOR" ? "Assigned students" : isStudentsRoute ? "Students" : "Users";

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      email: newUser.email,
      firstName: newUser.firstName || null,
      lastName: newUser.lastName || null,
      role: newUser.role,
      licenseType: newUser.role === "STUDENT" ? newUser.licenseType : null
    });
  }

  if (!canAccess) {
    return (
      <section className="max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950">Users</h2>
        <p className="mt-2 text-sm text-slate-600">You are not authorized to access this page.</p>
      </section>
    );
  }

  if (usersQuery.isLoading) {
    return <LoadingState label="Loading users" />;
  }

  if (usersQuery.isError) {
    return <ErrorState message={getApiErrorMessage(usersQuery.error, "Users could not be loaded.")} />;
  }

  return (
    <>
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">{pageTitle}</h2>
              <p className="mt-1 text-sm text-slate-500">{users.length} {activeTabLabel.toLowerCase()} visible</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                  className="h-10 rounded-md border border-slate-300 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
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
              {canUpdate ? (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Add user
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            {visibleTabs.map((tab) => (
              <button
                key={tab.role}
                type="button"
                onClick={() => setActiveRole(tab.role)}
                className={`h-9 rounded-md px-3 text-sm font-semibold ${
                  activeRole === tab.role ? "bg-blue-600 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {updateRoleMutation.isError || createMutation.isError || deactivateMutation.isError ? (
          <div className="border-b border-slate-200 px-5 py-4">
            <ErrorState message={getApiErrorMessage(updateRoleMutation.error ?? createMutation.error ?? deactivateMutation.error, "User update failed.")} />
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">License</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">School</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((listedUser, index) => {
                const knownRole = isKnownRole(listedUser.role) ? listedUser.role : null;
                const licenseType = isKnownLicenseType(listedUser.licenseType) ? listedUser.licenseType : null;

                return (
                <tr key={listedUser.id ?? `${displayEmail(listedUser)}-${index}`}>
                  <td className="px-5 py-4 text-slate-950">{displayName(listedUser)}</td>
                  <td className="px-5 py-4 text-slate-700">{displayEmail(listedUser)}</td>
                  <td className="px-5 py-4">{licenseType ? <LicenseTypeBadge licenseType={licenseType} /> : "N/A"}</td>
                  <td className="px-5 py-4">
                    {canUpdate ? (
                      <select
                        value={knownRole ?? "STUDENT"}
                        disabled={updateRoleMutation.isPending}
                        onChange={(event) => listedUser.id ? updateRoleMutation.mutate({ userId: listedUser.id, role: event.target.value as Role }) : undefined}
                        className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                      >
                        {tabs.map((tab) => (
                          <option key={tab.role} value={tab.role}>
                            {tab.label.slice(0, -1)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      knownRole ? <RoleBadge role={knownRole} /> : <span className="text-sm text-slate-500">{displayRole(listedUser)}</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-slate-700">{listedUser.school?.name ?? "Unassigned"}</td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      {knownRole === "STUDENT" && listedUser.id ? (
                        <Link to={`/students/${listedUser.id}`} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                          Details
                        </Link>
                      ) : null}
                      {knownRole === "INSTRUCTOR" && listedUser.id ? (
                        <Link to={`/instructors/${listedUser.id}`} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                          Statistics
                        </Link>
                      ) : null}
                      {canUpdate && listedUser.id && listedUser.id !== user?.id ? (
                        <button
                          type="button"
                          onClick={() => setUserToDeactivate(listedUser)}
                          className="inline-flex h-9 items-center gap-2 rounded-md border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Deactivate
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
                );
              })}
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    {user?.role === "INSTRUCTOR" ? "No assigned students found." : "No users found."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-slate-950">Add managed user</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required value={newUser.email} onChange={(event) => setNewUser((current) => ({ ...current, email: event.target.value }))} placeholder="Email" className="h-10 rounded-md border border-slate-300 px-3 text-sm" />
              <select value={newUser.role} onChange={(event) => setNewUser((current) => ({ ...current, role: event.target.value as "STUDENT" | "INSTRUCTOR" }))} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm">
                <option value="STUDENT">Student</option>
                <option value="INSTRUCTOR">Instructor</option>
              </select>
              <input value={newUser.firstName} onChange={(event) => setNewUser((current) => ({ ...current, firstName: event.target.value }))} placeholder="First name" className="h-10 rounded-md border border-slate-300 px-3 text-sm" />
              <input value={newUser.lastName} onChange={(event) => setNewUser((current) => ({ ...current, lastName: event.target.value }))} placeholder="Last name" className="h-10 rounded-md border border-slate-300 px-3 text-sm" />
              <select value={newUser.licenseType} onChange={(event) => setNewUser((current) => ({ ...current, licenseType: event.target.value as LicenseType }))} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm">
                {licenseTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                Cancel
              </button>
              <button type="submit" disabled={createMutation.isPending} className="h-10 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300">
                Create
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {userToDeactivate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4">
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-slate-950">Deactivate user?</h2>
            <p className="mt-2 text-sm text-slate-600">{displayName(userToDeactivate)} will be hidden from active user lists.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setUserToDeactivate(null)} className="h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                Cancel
              </button>
              <button type="button" onClick={() => userToDeactivate.id ? deactivateMutation.mutate(userToDeactivate.id) : undefined} disabled={deactivateMutation.isPending} className="h-10 rounded-md bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-slate-300">
                Deactivate
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
