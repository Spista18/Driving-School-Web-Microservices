import type {
  AuthResponse,
  CalendarConnectionResult,
  CalendarStatus,
  Evaluation,
  EvaluationCriterion,
  FreeBusyResponse,
  InstructorStatistics,
  Lesson,
  LessonStatus,
  LicenseType,
  Role,
  SchoolStatistics,
  StudentStatistics,
  UserProfile
} from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080";
const TOKEN_KEY = "drivingschool.jwt";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function toQuery(params: Record<string, string | number | boolean | null | undefined>) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }

  const value = query.toString();
  return value ? `?${value}` : "";
}

async function parseResponsePayload(response: Response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    return text;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function payloadMessage(payload: unknown) {
  if (typeof payload === "string") {
    return payload.trim() || undefined;
  }

  if (!payload || typeof payload !== "object") {
    return undefined;
  }

  const record = payload as Record<string, unknown>;
  const message = record.message;

  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === "string" && item.trim()).join(", ") || undefined;
  }

  if (typeof message === "string" && message.trim()) {
    return message;
  }

  if (typeof record.error === "string" && record.error.trim()) {
    return record.error;
  }

  if (typeof record.details === "string" && record.details.trim()) {
    return record.details;
  }

  return undefined;
}

function normalizeUsersResponse(payload: unknown): UserProfile[] {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  const data = record?.data;
  const dataRecord = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const candidates = [payload, record?.users, data, dataRecord?.users, record?.items];
  const users = candidates.find(Array.isArray);

  if (!users) {
    throw new ApiError("Users response was not a list.", 0, payload);
  }

  return users.filter((item): item is UserProfile => Boolean(item && typeof item === "object"));
}

export function getApiErrorMessage(error: unknown, fallback = "Request failed.") {
  if (error instanceof ApiError) {
    return error.message || fallback;
  }

  if (error instanceof Error) {
    return error.message || fallback;
  }

  return fallback;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (!headers.has("content-type") && options.body) {
    headers.set("content-type", "application/json");
  }

  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers
  });
  const payload = await parseResponsePayload(response);

  if (!response.ok) {
    const message =
      response.status === 403
        ? "You are not authorized to access this page."
        : payloadMessage(payload) ?? `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

export const api = {
  loginWithGoogle(firebaseIdToken: string) {
    return request<AuthResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ firebaseIdToken })
    });
  },
  getProfile() {
    return request<UserProfile>("/users/me");
  },
  getUsers(params: { role?: Role; search?: string; licenseType?: LicenseType; includeInactive?: boolean } = {}) {
    return request<unknown>(`/users${toQuery(params)}`).then(normalizeUsersResponse);
  },
  getStudents(params: { search?: string; licenseType?: LicenseType; includeInactive?: boolean } = {}) {
    return request<unknown>(`/students${toQuery(params)}`).then(normalizeUsersResponse);
  },
  getUser(userId: string) {
    return request<UserProfile>(`/users/${userId}`);
  },
  createManagedUser(input: {
    email: string;
    role: "STUDENT" | "INSTRUCTOR";
    name?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    dateOfBirth?: string | null;
    licenseType?: LicenseType | null;
  }) {
    return request<UserProfile>("/users", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  getLessons(params: { licenseType?: LicenseType; includeCancelled?: boolean; status?: LessonStatus; userId?: string } = {}) {
    return request<Lesson[]>(`/lessons${toQuery(params)}`);
  },
  getLesson(lessonId: string) {
    return request<Lesson>(`/lessons/${lessonId}`);
  },
  createLesson(input: {
    instructorId: string;
    studentId: string;
    licenseType: LicenseType;
    startAt: string;
    endAt: string;
    status?: LessonStatus;
    title?: string | null;
    notes?: string | null;
  }) {
    return request<Lesson>("/lessons", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  deleteLesson(lessonId: string) {
    return request<{ deleted: boolean; id: string }>(`/lessons/${lessonId}`, {
      method: "DELETE"
    });
  },
  updateLessonStatus(lessonId: string, status: LessonStatus) {
    return request<Lesson>(`/lessons/${lessonId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
  },
  updateUserRole(userId: string, role: Role) {
    return request<UserProfile>(`/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ role })
    });
  },
  updateUser(userId: string, input: Partial<Pick<UserProfile, "name" | "firstName" | "lastName" | "dateOfBirth" | "licenseType" | "active" | "role">>) {
    return request<UserProfile>(`/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },
  deactivateUser(userId: string) {
    return request<UserProfile>(`/users/${userId}`, {
      method: "DELETE"
    });
  },
  updateMyRole(role: Role) {
    return request<UserProfile>("/users/me/role", {
      method: "PUT",
      body: JSON.stringify({ role })
    });
  },
  getCalendarStatus() {
    return request<CalendarStatus>("/calendar/status");
  },
  getCalendarOAuthUrl(state?: string) {
    const query = state ? `?state=${encodeURIComponent(state)}` : "";
    return request<{ url: string }>(`/calendar/oauth/url${query}`);
  },
  exchangeGoogleOAuthCode(input: { code: string; redirectUri: string; state?: string | null }) {
    return request<CalendarConnectionResult>("/calendar/oauth/exchange", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  disconnectCalendar() {
    return request<CalendarConnectionResult>("/calendar/oauth/disconnect", {
      method: "DELETE"
    });
  },
  getFreeBusy(input: { timeMin: string; timeMax: string; calendarId?: string }) {
    const params = new URLSearchParams({
      timeMin: input.timeMin,
      timeMax: input.timeMax,
      calendarId: input.calendarId ?? "primary"
    });

    return request<FreeBusyResponse>(`/calendar/freebusy?${params.toString()}`);
  },
  getCriteria(params: { licenseType?: LicenseType; includeInactive?: boolean } = {}) {
    return request<EvaluationCriterion[]>(`/criteria${toQuery(params)}`);
  },
  createCriterion(input: { licenseType: LicenseType; name: string; description?: string | null; displayOrder?: number; active?: boolean }) {
    return request<EvaluationCriterion>("/criteria", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  updateCriterion(id: string, input: Partial<Pick<EvaluationCriterion, "name" | "description" | "displayOrder" | "active">>) {
    return request<EvaluationCriterion>(`/criteria/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },
  deleteCriterion(id: string) {
    return request<{ deleted: boolean; id: string }>(`/criteria/${id}`, {
      method: "DELETE"
    });
  },
  createEvaluation(input: {
    lessonId?: string | null;
    studentId: string;
    instructorId?: string;
    licenseType: LicenseType;
    notes?: string | null;
    scores: Array<{ criterionId: string; score: number | null; notEvaluated: boolean }>;
  }) {
    return request<Evaluation>("/evaluations", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },
  getLessonEvaluations(lessonId: string) {
    return request<Evaluation[]>(`/evaluations/lesson/${lessonId}`);
  },
  getStudentEvaluations(studentId: string, params: { licenseType?: LicenseType } = {}) {
    return request<Evaluation[]>(`/evaluations/student/${studentId}${toQuery(params)}`);
  },
  getStudentSummary(studentId: string, params: { licenseType?: LicenseType } = {}) {
    return request<StudentStatistics>(`/students/${studentId}/summary${toQuery(params)}`);
  },
  getStudentStatistics(studentId: string, params: { licenseType?: LicenseType } = {}) {
    return request<StudentStatistics>(`/statistics/students/${studentId}${toQuery(params)}`);
  },
  getSchoolStatistics(params: { licenseType?: LicenseType } = {}) {
    return request<SchoolStatistics>(`/statistics/school${toQuery(params)}`);
  },
  getInstructorStatistics(instructorId: string, params: { licenseType?: LicenseType } = {}) {
    return request<InstructorStatistics>(`/statistics/instructors/${instructorId}${toQuery(params)}`);
  }
};
