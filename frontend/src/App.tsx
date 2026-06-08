import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { CalendarCallbackPage } from "./pages/CalendarCallbackPage";
import { CalendarPage } from "./pages/CalendarPage";
import { CreateLessonPage } from "./pages/CreateLessonPage";
import { CriteriaPage } from "./pages/CriteriaPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EvaluateLessonPage } from "./pages/EvaluateLessonPage";
import { InstructorDetailPage } from "./pages/InstructorDetailPage";
import { LessonsPage } from "./pages/LessonsPage";
import { LoginPage } from "./pages/LoginPage";
import { ProfilePage } from "./pages/ProfilePage";
import { StatisticsPage } from "./pages/StatisticsPage";
import { StudentDetailPage } from "./pages/StudentDetailPage";
import { UsersPage } from "./pages/UsersPage";
import { UserDetailRoutePage } from "./pages/UserDetailRoutePage";

export function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/lessons" element={<LessonsPage />} />
            <Route path="/lessons/new" element={<CreateLessonPage />} />
            <Route path="/lessons/:lessonId/evaluate" element={<EvaluateLessonPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/calendar/callback" element={<CalendarCallbackPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:userId" element={<UserDetailRoutePage />} />
            <Route path="/students" element={<UsersPage />} />
            <Route path="/students/:studentId" element={<StudentDetailPage />} />
            <Route path="/instructors/:instructorId" element={<InstructorDetailPage />} />
            <Route path="/criteria" element={<CriteriaPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/statistics/me" element={<InstructorDetailPage />} />
            <Route path="/progress" element={<StudentDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
