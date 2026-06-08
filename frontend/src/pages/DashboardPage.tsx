import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, Clock3, GraduationCap, UserRoundCheck, Users } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LessonStatusBadge, LicenseTypeBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/date";
import type { Lesson, UserProfile } from "../lib/types";

export function DashboardPage() {
  const { user } = useAuth();
  const lessonsQuery = useQuery({ queryKey: ["lessons"], queryFn: () => api.getLessons() });
  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: () => api.getUsers(),
    enabled: user?.role === "SCHOOL_ADMIN" || user?.role === "INSTRUCTOR"
  });
  const calendarQuery = useQuery({ queryKey: ["calendar-status"], queryFn: api.getCalendarStatus });

  if (lessonsQuery.isLoading || calendarQuery.isLoading || usersQuery.isLoading) {
    return <LoadingState label="Loading dashboard" />;
  }

  if (lessonsQuery.isError || calendarQuery.isError || usersQuery.isError || !user) {
    return <ErrorState message="Dashboard data could not be loaded." />;
  }

  const lessons = lessonsQuery.data ?? [];
  const users = usersQuery.data ?? [];
  const calendarConnected = Boolean(calendarQuery.data?.connected);

  if (user.role === "SCHOOL_ADMIN") {
    return <SchoolAdminDashboard lessons={lessons} users={users} calendarConnected={calendarConnected} />;
  }

  if (user.role === "INSTRUCTOR") {
    return <InstructorDashboard lessons={lessons} users={users} calendarConnected={calendarConnected} />;
  }

  return <StudentDashboard lessons={lessons} calendarConnected={calendarConnected} />;
}

function StudentDashboard({ lessons, calendarConnected }: { lessons: Lesson[]; calendarConnected: boolean }) {
  const upcoming = upcomingLessons(lessons);
  const assignedInstructor = upcoming[0]?.instructor ?? lessons[0]?.instructor ?? null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard icon={ClipboardCheck} label="Upcoming lessons" value={upcoming.length} tone="blue" />
        <MetricCard icon={GraduationCap} label="Assigned instructor" value={assignedInstructor?.name ?? assignedInstructor?.email ?? "Not assigned"} tone="cyan" />
        <MetricCard icon={CalendarDays} label="Calendar" value={calendarConnected ? "Connected" : "Not connected"} tone="emerald" />
      </div>
      <LessonTable title="Your upcoming lessons" lessons={upcoming.slice(0, 5)} />
    </div>
  );
}

function InstructorDashboard({
  lessons,
  users,
  calendarConnected
}: {
  lessons: Lesson[];
  users: UserProfile[];
  calendarConnected: boolean;
}) {
  const upcoming = upcomingLessons(lessons);
  const today = lessons.filter((lesson) => isToday(lesson.startAt));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard icon={ClipboardCheck} label="Assigned lessons" value={lessons.length} tone="blue" />
        <MetricCard icon={Clock3} label="Next lesson" value={upcoming[0] ? formatDateTime(upcoming[0].startAt) : "None"} tone="cyan" />
        <MetricCard icon={Users} label="Students" value={users.length} tone="violet" />
        <MetricCard icon={CalendarDays} label="Calendar" value={calendarConnected ? "Connected" : "Not connected"} tone="emerald" />
      </div>
      <LessonTable title="Today's schedule" lessons={today} />
      <LessonTable title="Next lessons" lessons={upcoming.slice(0, 5)} />
    </div>
  );
}

function SchoolAdminDashboard({
  lessons,
  users,
  calendarConnected
}: {
  lessons: Lesson[];
  users: UserProfile[];
  calendarConnected: boolean;
}) {
  const upcoming = upcomingLessons(lessons);
  const instructors = users.filter((user) => user.role === "INSTRUCTOR").length;
  const students = users.filter((user) => user.role === "STUDENT").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard icon={Users} label="Users" value={users.length} tone="blue" />
        <MetricCard icon={UserRoundCheck} label="Instructors" value={instructors} tone="cyan" />
        <MetricCard icon={GraduationCap} label="Students" value={students} tone="violet" />
        <MetricCard icon={CalendarDays} label="Calendar" value={calendarConnected ? "Connected" : "Not connected"} tone="emerald" />
      </div>

      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Management</h2>
            <p className="mt-1 text-sm text-slate-500">School overview and daily operations</p>
          </div>
          <div className="flex gap-2">
            <Link to="/users" className="inline-flex h-10 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Manage users
            </Link>
            <Link to="/lessons/new" className="inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
              Create lesson
            </Link>
          </div>
        </div>
      </section>

      <LessonTable title="Upcoming lessons" lessons={upcoming.slice(0, 8)} />
    </div>
  );
}

function LessonTable({ title, lessons }: { title: string; lessons: Lesson[] }) {
  return (
    <section className="rounded-md border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-950">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Time</th>
              <th className="px-5 py-3">License</th>
              <th className="px-5 py-3">Instructor</th>
              <th className="px-5 py-3">Student</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lessons.map((lesson) => (
              <tr key={lesson.id}>
                <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDateTime(lesson.startAt)}</td>
                <td className="px-5 py-4">
                  <LicenseTypeBadge licenseType={lesson.licenseType} />
                </td>
                <td className="px-5 py-4 text-slate-900">{lesson.instructor.name ?? lesson.instructor.email}</td>
                <td className="px-5 py-4 text-slate-900">{lesson.student.name ?? lesson.student.email}</td>
                <td className="px-5 py-4">
                  <LessonStatusBadge status={lesson.status} />
                </td>
              </tr>
            ))}
            {lessons.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-center text-slate-500" colSpan={5}>
                  No lessons scheduled.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  tone
}: {
  icon: typeof ClipboardCheck;
  label: string;
  value: string | number;
  tone: "blue" | "emerald" | "cyan" | "violet";
}) {
  const toneClasses = {
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    cyan: "bg-cyan-50 text-cyan-700",
    violet: "bg-violet-50 text-violet-700"
  };

  return (
    <div className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-md ${toneClasses[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function upcomingLessons(lessons: Lesson[]) {
  return lessons.filter((lesson) => new Date(lesson.startAt).getTime() >= Date.now()).slice().sort((a, b) => a.startAt.localeCompare(b.startAt));
}

function isToday(value: string) {
  const date = new Date(value);
  const now = new Date();

  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}
