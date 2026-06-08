import { formatDateTime } from "./date";
import { licenseTypes } from "./licenseTypes";
import type { LicenseType, Role, UserProfile } from "./types";

type DisplayUser = Partial<UserProfile> | null | undefined;

export function displayName(user: DisplayUser) {
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();

  return fullName || user?.name || user?.email || "Unnamed user";
}

export function displayEmail(user: DisplayUser) {
  return user?.email || "No email";
}

export function displayRole(user: DisplayUser) {
  return user?.role || "UNKNOWN";
}

export function isKnownRole(role: unknown): role is Role {
  return role === "SCHOOL_ADMIN" || role === "INSTRUCTOR" || role === "STUDENT";
}

export function isKnownLicenseType(licenseType: unknown): licenseType is LicenseType {
  return typeof licenseType === "string" && licenseTypes.includes(licenseType as LicenseType);
}

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value : [];
}

export function displayDateTime(value: unknown) {
  if (typeof value !== "string" || !value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return formatDateTime(value);
}

export function displayNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : "-";
}
