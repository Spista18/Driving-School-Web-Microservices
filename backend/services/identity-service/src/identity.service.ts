import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InternalJwtPayload, PrismaService } from "@drivingschool/common";
import { LicenseType, Prisma, Role } from "@prisma/client";

const USER_SELECT = {
  id: true,
  firebaseUid: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  licenseType: true,
  active: true,
  photoUrl: true,
  role: true,
  schoolId: true,
  createdAt: true,
  updatedAt: true,
  school: {
    select: {
      id: true,
      name: true
    }
  }
} satisfies Prisma.UserSelect;

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {}

  async upsertFromFirebase(input: {
    firebaseUid?: string;
    email?: string;
    name?: string | null;
    displayName?: string | null;
    photoUrl?: string | null;
  }) {
    if (!input.firebaseUid || !input.email) {
      throw new BadRequestException("firebaseUid and email are required");
    }

    const school = await this.ensureDefaultSchool();
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ firebaseUid: input.firebaseUid }, { email: input.email }]
      }
    });

    if (existing) {
      return this.prisma.user.update({
        where: { id: existing.id },
        data: {
          firebaseUid: input.firebaseUid,
          email: input.email,
          name: input.name ?? input.displayName ?? existing.name,
        photoUrl: input.photoUrl ?? existing.photoUrl,
          active: true,
          schoolId: existing.schoolId ?? school.id
        },
        select: USER_SELECT
      });
    }

    const schoolAdminCount = await this.prisma.user.count({
      where: { role: Role.SCHOOL_ADMIN }
    });

    return this.prisma.user.create({
      data: {
        firebaseUid: input.firebaseUid,
        email: input.email,
        name: input.name ?? input.displayName,
        photoUrl: input.photoUrl,
        active: true,
        role: schoolAdminCount === 0 ? Role.SCHOOL_ADMIN : Role.STUDENT,
        schoolId: school.id
      },
      select: USER_SELECT
    });
  }

  async listUsers(
    authenticatedUserId: string,
    query: {
      role?: Role;
      search?: string;
      licenseType?: LicenseType;
      includeInactive?: string;
    } = {}
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot access the users directory");
    }

    if (currentUser.role === Role.INSTRUCTOR) {
      const lessons = await this.prisma.lesson.findMany({
        where: { instructorId: currentUser.id },
        select: { studentId: true },
        distinct: ["studentId"]
      });
      const studentIds = lessons.map((lesson) => lesson.studentId);

      if (studentIds.length === 0) {
        return [];
      }

      return this.prisma.user.findMany({
        where: {
          id: { in: studentIds },
          role: Role.STUDENT,
          active: query.includeInactive === "true" ? undefined : true,
          licenseType: query.licenseType,
          OR: this.buildSearchFilter(query.search)
        },
        orderBy: [{ name: "asc" }, { email: "asc" }],
        select: USER_SELECT
      });
    }

    return this.prisma.user.findMany({
      where: {
        ...(currentUser.schoolId ? { schoolId: currentUser.schoolId } : {}),
        role: query.role,
        active: query.includeInactive === "true" ? undefined : true,
        licenseType: query.licenseType,
        OR: this.buildSearchFilter(query.search)
      },
      orderBy: [{ role: "asc" }, { name: "asc" }, { email: "asc" }],
      select: USER_SELECT
    });
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT
    });
  }

  async updateUser(
    authenticatedUserId: string,
    id: string,
    input: {
      name?: string | null;
      displayName?: string | null;
      photoUrl?: string | null;
      role?: Role;
      schoolId?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      dateOfBirth?: string | null;
      licenseType?: LicenseType | null;
      active?: boolean;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role !== Role.SCHOOL_ADMIN) {
      throw new ForbiddenException("Only school administrators can update users");
    }

    if (input.role && !Object.values(Role).includes(input.role)) {
      throw new BadRequestException("Invalid role");
    }

    if (input.licenseType && !Object.values(LicenseType).includes(input.licenseType)) {
      throw new BadRequestException("Invalid license type");
    }

    const targetUser = await this.requireUser(id);

    if (currentUser.schoolId && targetUser.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException("Cannot update a user outside your school");
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        name: input.name ?? input.displayName,
        photoUrl: input.photoUrl,
        role: input.role,
        schoolId: input.schoolId,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : input.dateOfBirth === null ? null : undefined,
        licenseType: input.licenseType,
        active: input.active
      },
      select: USER_SELECT
    });
  }

  async createManagedUser(
    authenticatedUserId: string,
    input: {
      email?: string;
      name?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      dateOfBirth?: string | null;
      role?: Role;
      licenseType?: LicenseType | null;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role !== Role.SCHOOL_ADMIN) {
      throw new ForbiddenException("Only school administrators can create managed users");
    }

    if (!input.email?.trim()) {
      throw new BadRequestException("Email is required");
    }

    if (input.role && input.role !== Role.STUDENT && input.role !== Role.INSTRUCTOR) {
      throw new BadRequestException("Managed users can be students or instructors");
    }
    const role = input.role === Role.INSTRUCTOR ? Role.INSTRUCTOR : Role.STUDENT;

    if (input.licenseType && !Object.values(LicenseType).includes(input.licenseType)) {
      throw new BadRequestException("Invalid license type");
    }

    const schoolId = currentUser.schoolId ?? (await this.ensureDefaultSchool()).id;
    const firstName = input.firstName?.trim() || null;
    const lastName = input.lastName?.trim() || null;

    return this.prisma.user.create({
      data: {
        email: input.email.trim(),
        name: input.name?.trim() || [firstName, lastName].filter(Boolean).join(" ") || input.email.trim(),
        firstName,
        lastName,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        role,
        licenseType: input.licenseType ?? null,
        active: true,
        schoolId
      },
      select: USER_SELECT
    });
  }

  async deactivateUser(authenticatedUserId: string, id: string) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role !== Role.SCHOOL_ADMIN) {
      throw new ForbiddenException("Only school administrators can deactivate users");
    }

    const targetUser = await this.requireUser(id);

    if (currentUser.schoolId && targetUser.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException("Cannot deactivate a user outside your school");
    }

    if (currentUser.id === id) {
      throw new BadRequestException("You cannot deactivate your own account");
    }

    return this.prisma.user.update({
      where: { id },
      data: { active: false },
      select: USER_SELECT
    });
  }

  async updateMyRole(authenticatedUser: InternalJwtPayload, input: { role?: Role }) {
    if (!this.isDevelopmentRoleSwitcherEnabled()) {
      throw new ForbiddenException("Development role switcher is disabled");
    }

    if (!input.role || !Object.values(Role).includes(input.role)) {
      throw new BadRequestException("Invalid role");
    }

    await this.requireUser(authenticatedUser.sub);

    return this.prisma.user.update({
      where: { id: authenticatedUser.sub },
      data: { role: input.role },
      select: USER_SELECT
    });
  }

  listSchools() {
    return this.prisma.school.findMany({
      orderBy: { name: "asc" }
    });
  }

  createSchool(input: { name?: string }) {
    if (!input.name?.trim()) {
      throw new BadRequestException("School name is required");
    }

    return this.prisma.school.create({
      data: {
        name: input.name.trim()
      }
    });
  }

  private ensureDefaultSchool() {
    return this.prisma.school.upsert({
      where: { id: "default-school" },
      update: {},
      create: {
        id: "default-school",
        name: this.configService.get<string>("DEFAULT_SCHOOL_NAME") ?? "Driving School"
      }
    });
  }

  private async requireUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        schoolId: true
      }
    });

    if (!user) {
      throw new NotFoundException("User was not found");
    }

    return user;
  }

  private buildSearchFilter(search?: string): Prisma.UserWhereInput[] | undefined {
    const value = search?.trim();

    if (!value) {
      return undefined;
    }

    return [
      { name: { contains: value, mode: "insensitive" } },
      { email: { contains: value, mode: "insensitive" } },
      { firstName: { contains: value, mode: "insensitive" } },
      { lastName: { contains: value, mode: "insensitive" } }
    ];
  }

  private isDevelopmentRoleSwitcherEnabled() {
    const explicitFlag = this.configService.get<string>("ENABLE_DEV_ROLE_SWITCH");

    if (explicitFlag !== undefined) {
      return explicitFlag === "true";
    }

    return this.configService.get<string>("NODE_ENV") !== "production";
  }
}
