import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Gauge,
  GraduationCap,
  ListChecks,
  LogOut,
  Menu,
  TrendingUp,
  User,
  Users
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { displayName, displayRole, isKnownRole } from "../lib/display";
import type { Role } from "../lib/types";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/lessons": "Lessons",
  "/lessons/new": "Create lesson",
  "/lessons/evaluate": "Evaluate lesson",
  "/calendar": "Calendar",
  "/calendar/callback": "Connecting calendar",
  "/users": "Users",
  "/students": "Students",
  "/criteria": "Criteria",
  "/statistics": "Statistics",
  "/statistics/me": "My Statistics",
  "/progress": "My Progress",
  "/profile": "Profile"
};

const roleLabels: Record<Role, string> = {
  SCHOOL_ADMIN: "School admin",
  INSTRUCTOR: "Instructor",
  STUDENT: "Student"
};

function getNavItems(role?: Role | null) {
  if (role === "SCHOOL_ADMIN") {
    return [
      { to: "/", label: "Dashboard", icon: Gauge },
      { to: "/users", label: "Users", icon: Users },
      { to: "/lessons", label: "Lessons", icon: ClipboardList },
      { to: "/calendar", label: "Calendar", icon: CalendarDays },
      { to: "/criteria", label: "Criteria", icon: ListChecks },
      { to: "/statistics", label: "Statistics", icon: BarChart3 },
      { to: "/profile", label: "Profile", icon: User }
    ];
  }

  if (role === "INSTRUCTOR") {
    return [
      { to: "/", label: "Dashboard", icon: Gauge },
      { to: "/lessons", label: "Lessons", icon: ClipboardList },
      { to: "/calendar", label: "Calendar", icon: CalendarDays },
      { to: "/students", label: "Students", icon: Users },
      { to: "/statistics/me", label: "My Statistics", icon: TrendingUp },
      { to: "/profile", label: "Profile", icon: User }
    ];
  }

  return [
    { to: "/", label: "Dashboard", icon: Gauge },
    { to: "/lessons", label: "Lessons", icon: ClipboardList },
    { to: "/progress", label: "My Progress", icon: TrendingUp },
    { to: "/profile", label: "Profile", icon: User }
  ];
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const title = pageTitles[location.pathname] ?? "DrivingSchool";

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <ShellNav user={user} onLogout={logout} />
      </aside>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:ml-64 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 lg:hidden"
              aria-label="Toggle navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">DrivingSchool</p>
              <h1 className="text-xl font-semibold text-slate-950">{title}</h1>
            </div>
          </div>
          <div className="hidden items-center gap-3 text-sm sm:flex">
            <div className="text-right">
              <p className="font-medium text-slate-900">{displayName(user)}</p>
              <p className="text-slate-500">{user ? (isKnownRole(user.role) ? roleLabels[user.role] : displayRole(user)) : ""}</p>
            </div>
            <UserAvatar name={displayName(user)} photoUrl={user?.photoUrl} />
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-950/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-72 border-r border-slate-200 bg-white">
            <ShellNav user={user} onLogout={logout} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <main className="p-4 lg:ml-64 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}

function ShellNav({
  user,
  onLogout,
  onNavigate
}: {
  user: ReturnType<typeof useAuth>["user"];
  onLogout: () => Promise<void>;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-600 text-white">
          <GraduationCap className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-slate-950">DrivingSchool</p>
          <p className="text-xs text-slate-500">Web workspace</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {getNavItems(user?.role).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition",
                  isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                ].join(" ")
              }
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 flex items-center gap-3">
          <UserAvatar name={displayName(user)} photoUrl={user?.photoUrl} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">{displayName(user)}</p>
            <p className="text-xs text-slate-500">{user ? (isKnownRole(user.role) ? roleLabels[user.role] : displayRole(user)) : ""}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

function UserAvatar({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
  if (photoUrl) {
    return <img src={photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />;
  }

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}
