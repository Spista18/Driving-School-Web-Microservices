export type Role = "SCHOOL_ADMIN" | "INSTRUCTOR" | "STUDENT";
export type LessonStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";
export type LicenseType = "AM" | "A1" | "A2" | "A" | "B1" | "B" | "BE" | "C1" | "C1E" | "C" | "CE" | "D1" | "D1E" | "D" | "DE";

export interface School {
  id: string;
  name: string;
}

export interface UserProfile {
  id: string;
  firebaseUid: string | null;
  email: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  licenseType: LicenseType | null;
  active: boolean;
  photoUrl: string | null;
  role: Role;
  schoolId: string | null;
  school?: School | null;
  createdAt: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  schoolId: string | null;
  instructorId: string;
  studentId: string;
  licenseType: LicenseType;
  startAt: string;
  endAt: string;
  status: LessonStatus;
  title: string | null;
  notes: string | null;
  deletedAt: string | null;
  calendarEventId: string | null;
  createdAt: string;
  updatedAt: string;
  school?: School | null;
  instructor: Pick<UserProfile, "id" | "email" | "name" | "role">;
  student: Pick<UserProfile, "id" | "email" | "name" | "role">;
  evaluations?: Array<{
    id: string;
    createdAt: string;
  }>;
}

export interface EvaluationCriterion {
  id: string;
  schoolId: string;
  licenseType: LicenseType;
  name: string;
  description: string | null;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EvaluationScore {
  id: string;
  evaluationId: string;
  criterionId: string;
  score: number | null;
  notEvaluated: boolean;
  criterion: EvaluationCriterion;
}

export interface Evaluation {
  id: string;
  schoolId: string | null;
  lessonId: string | null;
  studentId: string;
  instructorId: string;
  licenseType: LicenseType;
  notes: string | null;
  createdAt: string;
  lesson?: Lesson | null;
  instructor: UserProfile;
  student: UserProfile;
  scores: EvaluationScore[];
}

export interface CriterionAverage {
  criterionId: string;
  criterionName: string;
  averageScore: number;
  count: number;
  displayOrder?: number;
}

export interface StudentStatistics {
  student: UserProfile;
  completedLessons: number;
  upcomingLessons: number;
  lastEvaluations: Evaluation[];
  averageScore: number | null;
  averagesByCriterion: CriterionAverage[];
  trendByCriterion: Array<{
    criterionId: string;
    criterionName: string;
    points: Array<{ evaluationId: string; date: string; score: number }>;
  }>;
  averageTrend: Array<{ evaluationId: string; date: string; averageScore: number }>;
  criticalIssues: CriterionAverage[];
}

export interface SchoolStatistics {
  totalStudents: number;
  totalInstructors: number;
  totalLessons: number;
  completedLessons: number;
  averageScoreOverall: number | null;
  averageScoreByCriterion: CriterionAverage[];
  averageVariationPerLesson: number | null;
  averageLessonsToCompletion: number | null;
  weakestCriteria: CriterionAverage[];
  strongestCriteria: CriterionAverage[];
  averageTrend: Array<{ evaluationId: string; date: string; averageScore: number }>;
}

export interface InstructorStatistics {
  instructor: UserProfile;
  totalLessons: number;
  completedLessons: number;
  uniqueStudents: number;
  averageScoreGiven: number | null;
  averageByCriterion: CriterionAverage[];
  averageVariationPerLesson: number | null;
  studentImprovementEstimate: number | null;
  lessonsByLicenseType: Array<{ licenseType: LicenseType; count: number }>;
  weeklyLessons: Array<{ weekStart: string; count: number }>;
  weakestCriteria: CriterionAverage[];
  averageTrend: Array<{ evaluationId: string; date: string; averageScore: number }>;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface CalendarStatus {
  connected: boolean;
  email: string | null;
  scopes: string[] | null;
}

export interface CalendarConnectionResult {
  connected: boolean;
}

export interface FreeBusyResponse {
  calendars?: Record<
    string,
    {
      busy?: Array<{
        start: string;
        end: string;
      }>;
    }
  >;
}
