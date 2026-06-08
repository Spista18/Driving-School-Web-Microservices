import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@drivingschool/common";
import { LessonStatus, LicenseType, Prisma, Role } from "@prisma/client";

const DEFAULT_B_CRITERIA = [
  "Pedals",
  "Right of way",
  "Parking",
  "Road positioning",
  "Mirrors",
  "Lane change",
  "Roundabouts",
  "Safety distance"
];

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  licenseType: true,
  role: true,
  active: true,
  schoolId: true,
  school: {
    select: {
      id: true,
      name: true
    }
  }
} satisfies Prisma.UserSelect;

const LESSON_INCLUDE = {
  school: {
    select: {
      id: true,
      name: true
    }
  },
  instructor: {
    select: USER_SELECT
  },
  student: {
    select: USER_SELECT
  },
  evaluations: {
    select: {
      id: true,
      createdAt: true
    },
    orderBy: { createdAt: "desc" as const }
  }
} satisfies Prisma.LessonInclude;

const EVALUATION_INCLUDE = {
  lesson: {
    include: LESSON_INCLUDE
  },
  instructor: {
    select: USER_SELECT
  },
  student: {
    select: USER_SELECT
  },
  scores: {
    include: {
      criterion: true
    },
    orderBy: {
      criterion: {
        displayOrder: "asc" as const
      }
    }
  }
} satisfies Prisma.EvaluationInclude;

type LessonWithRelations = Prisma.LessonGetPayload<{ include: typeof LESSON_INCLUDE }>;
type EvaluationWithRelations = Prisma.EvaluationGetPayload<{ include: typeof EVALUATION_INCLUDE }>;

type CurrentUser = {
  id: string;
  role: Role;
  schoolId: string | null;
};

type ScoreInput = {
  criterionId?: string;
  score?: number | null;
  notEvaluated?: boolean;
};

@Injectable()
export class LessonService {
  constructor(private readonly prisma: PrismaService) {}

  async listLessons(
    authenticatedUserId: string,
    query: {
      status?: LessonStatus;
      userId?: string;
      from?: string;
      to?: string;
      licenseType?: LicenseType;
      includeCancelled?: string;
      showCancelled?: string;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);
    const includeCancelled = query.includeCancelled === "true" || query.showCancelled === "true" || query.status === LessonStatus.CANCELLED;
    const where: Prisma.LessonWhereInput = {};

    if (query.status) {
      this.assertStatus(query.status);
      where.status = query.status;
    } else if (!includeCancelled) {
      where.status = { not: LessonStatus.CANCELLED };
    }

    if (!includeCancelled) {
      where.deletedAt = null;
    }

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
      where.licenseType = query.licenseType;
    }

    this.applyLessonScope(where, currentUser);

    if (query.userId && currentUser.role === Role.SCHOOL_ADMIN) {
      where.OR = [{ instructorId: query.userId }, { studentId: query.userId }];
    }

    if (query.from || query.to) {
      where.startAt = {
        gte: query.from ? this.parseDate(query.from, "from") : undefined,
        lte: query.to ? this.parseDate(query.to, "to") : undefined
      };
    }

    return this.prisma.lesson.findMany({
      where,
      orderBy: { startAt: "asc" },
      include: LESSON_INCLUDE
    });
  }

  async getLesson(authenticatedUserId: string, id: string) {
    const currentUser = await this.requireUser(authenticatedUserId);
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: LESSON_INCLUDE
    });

    if (!lesson) {
      throw new NotFoundException("Lesson not found");
    }

    this.assertCanAccessLesson(currentUser, lesson);
    return lesson;
  }

  async createLesson(
    authenticatedUserId: string,
    input: {
      schoolId?: string | null;
      instructorId?: string;
      studentId?: string;
      licenseType?: LicenseType;
      startAt?: string;
      endAt?: string;
      startTime?: string;
      endTime?: string;
      status?: LessonStatus;
      title?: string | null;
      notes?: string | null;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot create lessons");
    }

    const normalizedInput = {
      ...input,
      instructorId: currentUser.role === Role.INSTRUCTOR ? currentUser.id : input.instructorId,
      schoolId: input.schoolId ?? currentUser.schoolId ?? undefined
    };
    const normalized = (await this.normalizeLessonInput(normalizedInput, true, currentUser)) as Prisma.LessonUncheckedCreateInput;

    return this.prisma.lesson.create({
      data: normalized,
      include: LESSON_INCLUDE
    });
  }

  async updateLesson(
    authenticatedUserId: string,
    id: string,
    input: {
      schoolId?: string | null;
      instructorId?: string;
      studentId?: string;
      licenseType?: LicenseType;
      startAt?: string;
      endAt?: string;
      startTime?: string;
      endTime?: string;
      status?: LessonStatus;
      title?: string | null;
      notes?: string | null;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role !== Role.SCHOOL_ADMIN) {
      throw new ForbiddenException("Only school administrators can update lessons");
    }

    await this.getLesson(authenticatedUserId, id);
    const normalized = (await this.normalizeLessonInput(input, false, currentUser)) as Prisma.LessonUncheckedUpdateInput;

    return this.prisma.lesson.update({
      where: { id },
      data: normalized,
      include: LESSON_INCLUDE
    });
  }

  async updateLessonStatus(authenticatedUserId: string, id: string, status?: LessonStatus) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (!status) {
      throw new BadRequestException("status is required");
    }

    this.assertStatus(status);
    const lesson = await this.getLesson(authenticatedUserId, id);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot update lesson status");
    }

    if (currentUser.role === Role.INSTRUCTOR && lesson.instructorId !== currentUser.id) {
      throw new ForbiddenException("Cannot update a lesson assigned to another instructor");
    }

    return this.prisma.lesson.update({
      where: { id },
      data: {
        status,
        deletedAt: status === LessonStatus.CANCELLED ? new Date() : null
      },
      include: LESSON_INCLUDE
    });
  }

  async deleteLesson(authenticatedUserId: string, id: string) {
    const currentUser = await this.requireUser(authenticatedUserId);
    const lesson = await this.getLesson(authenticatedUserId, id);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot delete lessons");
    }

    if (currentUser.role === Role.INSTRUCTOR && lesson.instructorId !== currentUser.id) {
      throw new ForbiddenException("Instructors can delete only their assigned lessons");
    }

    await this.prisma.lesson.update({
      where: { id },
      data: {
        status: LessonStatus.CANCELLED,
        deletedAt: new Date()
      }
    });

    return {
      deleted: true,
      id
    };
  }

  async listCriteria(
    authenticatedUserId: string,
    query: {
      licenseType?: LicenseType;
      includeInactive?: string;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot access evaluation criteria");
    }

    const schoolId = this.requireSchoolId(currentUser);
    const licenseType = query.licenseType ?? LicenseType.B;
    this.assertLicenseType(licenseType);
    await this.ensureDefaultCriteria(schoolId, licenseType);

    return this.prisma.evaluationCriterion.findMany({
      where: {
        schoolId,
        licenseType,
        active: query.includeInactive === "true" ? undefined : true
      },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }]
    });
  }

  async createCriterion(
    authenticatedUserId: string,
    input: {
      licenseType?: LicenseType;
      name?: string;
      description?: string | null;
      displayOrder?: number;
      active?: boolean;
    }
  ) {
    const currentUser = await this.requireAdmin(authenticatedUserId);
    const schoolId = this.requireSchoolId(currentUser);
    const licenseType = input.licenseType ?? LicenseType.B;
    this.assertLicenseType(licenseType);

    if (!input.name?.trim()) {
      throw new BadRequestException("Criterion name is required");
    }

    const displayOrder =
      input.displayOrder ??
      ((await this.prisma.evaluationCriterion.count({
        where: { schoolId, licenseType }
      })) + 1);

    return this.prisma.evaluationCriterion.create({
      data: {
        schoolId,
        licenseType,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        displayOrder,
        active: input.active ?? true
      }
    });
  }

  async updateCriterion(
    authenticatedUserId: string,
    id: string,
    input: {
      name?: string;
      description?: string | null;
      displayOrder?: number;
      active?: boolean;
    }
  ) {
    const currentUser = await this.requireAdmin(authenticatedUserId);
    const criterion = await this.getCriterionInSchool(id, this.requireSchoolId(currentUser));

    return this.prisma.evaluationCriterion.update({
      where: { id: criterion.id },
      data: {
        name: input.name?.trim(),
        description: Object.prototype.hasOwnProperty.call(input, "description") ? input.description?.trim() || null : undefined,
        displayOrder: input.displayOrder,
        active: input.active
      }
    });
  }

  async deleteCriterion(authenticatedUserId: string, id: string) {
    const currentUser = await this.requireAdmin(authenticatedUserId);
    const criterion = await this.getCriterionInSchool(id, this.requireSchoolId(currentUser));

    await this.prisma.evaluationCriterion.update({
      where: { id: criterion.id },
      data: { active: false }
    });

    return {
      deleted: true,
      id
    };
  }

  async createEvaluation(
    authenticatedUserId: string,
    input: {
      lessonId?: string | null;
      studentId?: string;
      instructorId?: string;
      licenseType?: LicenseType;
      notes?: string | null;
      scores?: ScoreInput[];
      markLessonCompleted?: boolean;
    }
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot create evaluations");
    }

    let lesson: LessonWithRelations | null = null;
    if (input.lessonId) {
      lesson = await this.getLesson(authenticatedUserId, input.lessonId);
    }

    const instructorId = currentUser.role === Role.INSTRUCTOR ? currentUser.id : input.instructorId ?? lesson?.instructorId;
    const studentId = input.studentId ?? lesson?.studentId;
    const licenseType = input.licenseType ?? lesson?.licenseType;

    if (!instructorId || !studentId || !licenseType) {
      throw new BadRequestException("studentId, instructorId, and licenseType are required");
    }

    this.assertLicenseType(licenseType);
    const instructor = await this.assertUserRole(instructorId, Role.INSTRUCTOR, "Instructor", currentUser.schoolId);
    const student = await this.assertUserRole(studentId, Role.STUDENT, "Student", currentUser.schoolId);

    if (currentUser.role === Role.INSTRUCTOR) {
      const assignedLesson = lesson
        ? lesson.instructorId === currentUser.id && lesson.studentId === studentId
        : await this.prisma.lesson.findFirst({
            where: {
              instructorId: currentUser.id,
              studentId,
              deletedAt: null
            },
            select: { id: true }
          });

      if (!assignedLesson) {
        throw new ForbiddenException("Instructors can evaluate only their assigned students");
      }
    }

    if (lesson && (lesson.instructorId !== instructorId || lesson.studentId !== studentId)) {
      throw new BadRequestException("Evaluation participants must match the lesson");
    }

    const schoolId = lesson?.schoolId ?? instructor.schoolId ?? student.schoolId ?? currentUser.schoolId;
    const scores = await this.normalizeScores(schoolId, licenseType, input.scores ?? []);

    const evaluation = await this.prisma.evaluation.create({
      data: {
        schoolId,
        lessonId: lesson?.id ?? null,
        studentId,
        instructorId,
        licenseType,
        notes: input.notes?.trim() || null,
        scores: scores.length
          ? {
              createMany: {
                data: scores
              }
            }
          : undefined
      },
      include: EVALUATION_INCLUDE
    });

    if (lesson && input.markLessonCompleted !== false) {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { status: LessonStatus.COMPLETED }
      });
    }

    return evaluation;
  }

  async listStudentEvaluations(authenticatedUserId: string, studentId: string, query: { licenseType?: LicenseType }) {
    const currentUser = await this.requireUser(authenticatedUserId);
    await this.assertCanAccessStudent(currentUser, studentId);

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
    }

    return this.prisma.evaluation.findMany({
      where: {
        studentId,
        licenseType: query.licenseType
      },
      orderBy: { createdAt: "desc" },
      include: EVALUATION_INCLUDE
    });
  }

  async listLessonEvaluations(authenticatedUserId: string, lessonId: string) {
    await this.getLesson(authenticatedUserId, lessonId);

    return this.prisma.evaluation.findMany({
      where: { lessonId },
      orderBy: { createdAt: "desc" },
      include: EVALUATION_INCLUDE
    });
  }

  async getEvaluation(authenticatedUserId: string, id: string) {
    const currentUser = await this.requireUser(authenticatedUserId);
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id },
      include: EVALUATION_INCLUDE
    });

    if (!evaluation) {
      throw new NotFoundException("Evaluation not found");
    }

    this.assertCanAccessEvaluation(currentUser, evaluation);
    return evaluation;
  }

  async getStudentSummary(authenticatedUserId: string, studentId: string, query: { licenseType?: LicenseType }) {
    return this.getStudentStatistics(authenticatedUserId, studentId, query);
  }

  async listStudents(
    authenticatedUserId: string,
    query: {
      search?: string;
      licenseType?: LicenseType;
      includeInactive?: string;
    } = {}
  ) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot access the students directory");
    }

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
    }

    const where: Prisma.UserWhereInput = {
      role: Role.STUDENT,
      active: query.includeInactive === "true" ? undefined : true,
      licenseType: query.licenseType,
      OR: this.buildUserSearchFilter(query.search)
    };

    if (currentUser.role === Role.INSTRUCTOR) {
      const lessons = await this.prisma.lesson.findMany({
        where: {
          instructorId: currentUser.id,
          deletedAt: null
        },
        select: { studentId: true },
        distinct: ["studentId"]
      });
      const studentIds = lessons.map((lesson) => lesson.studentId);

      if (studentIds.length === 0) {
        return [];
      }

      where.id = { in: studentIds };
    } else if (currentUser.schoolId) {
      where.schoolId = currentUser.schoolId;
    }

    return this.prisma.user.findMany({
      where,
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: USER_SELECT
    });
  }

  async getStudentStatistics(authenticatedUserId: string, studentId: string, query: { licenseType?: LicenseType }) {
    const currentUser = await this.requireUser(authenticatedUserId);
    await this.assertCanAccessStudent(currentUser, studentId);

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
    }

    const student = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: USER_SELECT
    });

    if (!student || student.role !== Role.STUDENT) {
      throw new NotFoundException("Student not found");
    }

    const lessonWhere: Prisma.LessonWhereInput = {
      studentId,
      licenseType: query.licenseType,
      deletedAt: null
    };
    const evaluations = await this.prisma.evaluation.findMany({
      where: {
        studentId,
        licenseType: query.licenseType
      },
      orderBy: { createdAt: "asc" },
      include: EVALUATION_INCLUDE
    });

    const [completedLessons, upcomingLessons] = await Promise.all([
      this.prisma.lesson.count({
        where: {
          ...lessonWhere,
          status: LessonStatus.COMPLETED
        }
      }),
      this.prisma.lesson.count({
        where: {
          ...lessonWhere,
          status: LessonStatus.SCHEDULED,
          startAt: { gte: new Date() }
        }
      })
    ]);

    return {
      student,
      completedLessons,
      upcomingLessons,
      lastEvaluations: evaluations.slice(-3).reverse(),
      ...this.buildEvaluationStatistics(evaluations)
    };
  }

  async getSchoolStatistics(authenticatedUserId: string, query: { licenseType?: LicenseType }) {
    const currentUser = await this.requireAdmin(authenticatedUserId);
    const schoolId = this.requireSchoolId(currentUser);

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
    }

    const lessonWhere: Prisma.LessonWhereInput = {
      schoolId,
      licenseType: query.licenseType,
      deletedAt: null
    };
    const [totalStudents, totalInstructors, totalLessons, completedLessons, evaluations] = await Promise.all([
      this.prisma.user.count({ where: { schoolId, role: Role.STUDENT, active: true } }),
      this.prisma.user.count({ where: { schoolId, role: Role.INSTRUCTOR, active: true } }),
      this.prisma.lesson.count({ where: lessonWhere }),
      this.prisma.lesson.count({ where: { ...lessonWhere, status: LessonStatus.COMPLETED } }),
      this.prisma.evaluation.findMany({
        where: {
          schoolId,
          licenseType: query.licenseType
        },
        orderBy: { createdAt: "asc" },
        include: EVALUATION_INCLUDE
      })
    ]);
    const stats = this.buildEvaluationStatistics(evaluations);

    return {
      totalStudents,
      totalInstructors,
      totalLessons,
      completedLessons,
      averageScoreOverall: stats.averageScore,
      averageScoreByCriterion: stats.averagesByCriterion,
      averageVariationPerLesson: this.averageVariation(stats.averageTrend.map((point) => point.averageScore)),
      averageLessonsToCompletion: null,
      weakestCriteria: stats.criticalIssues,
      strongestCriteria: [...stats.averagesByCriterion].sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)).slice(0, 5),
      averageTrend: stats.averageTrend
    };
  }

  async getInstructorStatistics(authenticatedUserId: string, instructorId: string, query: { licenseType?: LicenseType }) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role === Role.STUDENT) {
      throw new ForbiddenException("Students cannot access instructor statistics");
    }

    if (currentUser.role === Role.INSTRUCTOR && currentUser.id !== instructorId) {
      throw new ForbiddenException("Instructors can access only their own statistics");
    }

    const instructor = await this.prisma.user.findUnique({
      where: { id: instructorId },
      select: USER_SELECT
    });

    if (!instructor || instructor.role !== Role.INSTRUCTOR) {
      throw new NotFoundException("Instructor not found");
    }

    if (currentUser.role === Role.SCHOOL_ADMIN && currentUser.schoolId && instructor.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException("Cannot access an instructor outside your school");
    }

    if (query.licenseType) {
      this.assertLicenseType(query.licenseType);
    }

    const lessonWhere: Prisma.LessonWhereInput = {
      instructorId,
      licenseType: query.licenseType,
      deletedAt: null
    };
    const [lessons, totalLessons, completedLessons, evaluations] = await Promise.all([
      this.prisma.lesson.findMany({
        where: lessonWhere,
        orderBy: { startAt: "asc" },
        include: LESSON_INCLUDE
      }),
      this.prisma.lesson.count({ where: lessonWhere }),
      this.prisma.lesson.count({ where: { ...lessonWhere, status: LessonStatus.COMPLETED } }),
      this.prisma.evaluation.findMany({
        where: {
          instructorId,
          licenseType: query.licenseType
        },
        orderBy: { createdAt: "asc" },
        include: EVALUATION_INCLUDE
      })
    ]);
    const stats = this.buildEvaluationStatistics(evaluations);
    const uniqueStudents = new Set(lessons.map((lesson) => lesson.studentId)).size;

    return {
      instructor,
      totalLessons,
      completedLessons,
      uniqueStudents,
      averageScoreGiven: stats.averageScore,
      averageByCriterion: stats.averagesByCriterion,
      averageVariationPerLesson: this.averageVariation(stats.averageTrend.map((point) => point.averageScore)),
      studentImprovementEstimate: this.studentImprovementEstimate(evaluations),
      lessonsByLicenseType: this.countLessonsByLicenseType(lessons),
      weeklyLessons: this.countLessonsByWeek(lessons),
      weakestCriteria: stats.criticalIssues,
      averageTrend: stats.averageTrend
    };
  }

  private async normalizeLessonInput(
    input: {
      schoolId?: string | null;
      instructorId?: string;
      studentId?: string;
      licenseType?: LicenseType;
      startAt?: string;
      endAt?: string;
      startTime?: string;
      endTime?: string;
      status?: LessonStatus;
      title?: string | null;
      notes?: string | null;
    },
    requireAll: boolean,
    currentUser: CurrentUser
  ): Promise<Prisma.LessonUncheckedCreateInput | Prisma.LessonUncheckedUpdateInput> {
    const data: Prisma.LessonUncheckedCreateInput | Prisma.LessonUncheckedUpdateInput = {};
    const startValue = input.startAt ?? input.startTime;
    const endValue = input.endAt ?? input.endTime;
    let startAt: Date | undefined;
    let endAt: Date | undefined;

    if (requireAll && (!input.instructorId || !input.studentId || !startValue || !endValue)) {
      throw new BadRequestException("instructorId, studentId, startAt, and endAt are required");
    }

    if (input.status) {
      this.assertStatus(input.status);
      data.status = input.status;
    } else if (requireAll) {
      data.status = LessonStatus.SCHEDULED;
    }

    if (input.licenseType) {
      this.assertLicenseType(input.licenseType);
      data.licenseType = input.licenseType;
    } else if (requireAll) {
      data.licenseType = LicenseType.B;
    }

    if (input.instructorId) {
      await this.assertUserRole(input.instructorId, Role.INSTRUCTOR, "Instructor", currentUser.schoolId);
      data.instructorId = input.instructorId;
    }

    if (input.studentId) {
      await this.assertUserRole(input.studentId, Role.STUDENT, "Student", currentUser.schoolId);
      data.studentId = input.studentId;
    }

    if (startValue) {
      startAt = this.parseDate(startValue, "startAt");
      data.startAt = startAt;
    }

    if (endValue) {
      endAt = this.parseDate(endValue, "endAt");
      data.endAt = endAt;
    }

    if (startAt && endAt && startAt >= endAt) {
      throw new BadRequestException("startAt must be before endAt");
    }

    if (Object.prototype.hasOwnProperty.call(input, "schoolId")) {
      data.schoolId = input.schoolId ?? null;
    } else if (requireAll && input.instructorId) {
      const instructor = await this.prisma.user.findUnique({
        where: { id: input.instructorId },
        select: { schoolId: true }
      });
      data.schoolId = instructor?.schoolId ?? currentUser.schoolId ?? null;
    }

    if (Object.prototype.hasOwnProperty.call(input, "title")) {
      data.title = input.title?.trim() || null;
    }

    if (Object.prototype.hasOwnProperty.call(input, "notes")) {
      data.notes = input.notes?.trim() || null;
    }

    return data;
  }

  private async normalizeScores(schoolId: string | null | undefined, licenseType: LicenseType, scores: ScoreInput[]) {
    if (!schoolId) {
      throw new BadRequestException("Evaluation school is required");
    }

    await this.ensureDefaultCriteria(schoolId, licenseType);
    const criteria = await this.prisma.evaluationCriterion.findMany({
      where: {
        schoolId,
        licenseType,
        active: true
      },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }]
    });
    const inputByCriterion = new Map(scores.map((score) => [score.criterionId, score]));

    return criteria.map((criterion) => {
      const input = inputByCriterion.get(criterion.id);
      const notEvaluated = input?.notEvaluated ?? input?.score == null;

      if (notEvaluated) {
        return {
          criterionId: criterion.id,
          score: null,
          notEvaluated: true
        };
      }

      if (!Number.isInteger(input?.score) || input!.score! < 1 || input!.score! > 5) {
        throw new BadRequestException("Evaluation scores must be between 1 and 5");
      }

      return {
        criterionId: criterion.id,
        score: input!.score!,
        notEvaluated: false
      };
    });
  }

  private buildEvaluationStatistics(evaluations: EvaluationWithRelations[]) {
    const scoreRows = evaluations.flatMap((evaluation) =>
      evaluation.scores
        .filter((score) => !score.notEvaluated && score.score !== null)
        .map((score) => ({
          evaluationId: evaluation.id,
          date: evaluation.createdAt.toISOString(),
          criterionId: score.criterionId,
          criterionName: score.criterion.name,
          displayOrder: score.criterion.displayOrder,
          score: score.score!
        }))
    );
    const averageScore = this.average(scoreRows.map((row) => row.score));
    const grouped = new Map<string, typeof scoreRows>();

    for (const row of scoreRows) {
      const current = grouped.get(row.criterionId) ?? [];
      current.push(row);
      grouped.set(row.criterionId, current);
    }

    const averagesByCriterion = [...grouped.values()]
      .map((rows) => ({
        criterionId: rows[0].criterionId,
        criterionName: rows[0].criterionName,
        averageScore: this.average(rows.map((row) => row.score)),
        count: rows.length,
        displayOrder: rows[0].displayOrder
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder || a.criterionName.localeCompare(b.criterionName));
    const trendByCriterion = averagesByCriterion.map((criterion) => ({
      criterionId: criterion.criterionId,
      criterionName: criterion.criterionName,
      points: (grouped.get(criterion.criterionId) ?? []).map((row) => ({
        evaluationId: row.evaluationId,
        date: row.date,
        score: row.score
      }))
    }));
    const averageTrend = evaluations
      .map((evaluation) => {
        const values = evaluation.scores.filter((score) => !score.notEvaluated && score.score !== null).map((score) => score.score!);

        return {
          evaluationId: evaluation.id,
          date: evaluation.createdAt.toISOString(),
          averageScore: this.average(values)
        };
      })
      .filter((point) => point.averageScore !== null);

    return {
      averageScore,
      averagesByCriterion,
      trendByCriterion,
      averageTrend,
      criticalIssues: [...averagesByCriterion].sort((a, b) => (a.averageScore ?? 0) - (b.averageScore ?? 0)).slice(0, 5)
    };
  }

  private async assertCanAccessStudent(currentUser: CurrentUser, studentId: string) {
    const student = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        role: true,
        schoolId: true
      }
    });

    if (!student || student.role !== Role.STUDENT) {
      throw new NotFoundException("Student not found");
    }

    if (currentUser.role === Role.STUDENT && currentUser.id !== studentId) {
      throw new ForbiddenException("Students can access only their own statistics");
    }

    if (currentUser.role === Role.SCHOOL_ADMIN && currentUser.schoolId && student.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException("Cannot access a student outside your school");
    }

    if (currentUser.role === Role.INSTRUCTOR) {
      const assignedLesson = await this.prisma.lesson.findFirst({
        where: {
          instructorId: currentUser.id,
          studentId,
          deletedAt: null
        },
        select: { id: true }
      });

      if (!assignedLesson) {
        throw new ForbiddenException("Instructors can access only assigned students");
      }
    }
  }

  private assertCanAccessEvaluation(
    currentUser: CurrentUser,
    evaluation: {
      schoolId: string | null;
      studentId: string;
      instructorId: string;
    }
  ) {
    if (currentUser.role === Role.STUDENT && evaluation.studentId !== currentUser.id) {
      throw new ForbiddenException("Students can access only their own evaluations");
    }

    if (currentUser.role === Role.INSTRUCTOR && evaluation.instructorId !== currentUser.id) {
      throw new ForbiddenException("Instructors can access only their own evaluations");
    }

    if (currentUser.role === Role.SCHOOL_ADMIN && currentUser.schoolId && evaluation.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException("Cannot access an evaluation outside your school");
    }
  }

  private assertCanAccessLesson(
    user: CurrentUser,
    lesson: {
      instructorId: string;
      studentId: string;
      schoolId: string | null;
    }
  ) {
    if (user.role === Role.STUDENT && lesson.studentId !== user.id) {
      throw new ForbiddenException("Cannot access another student's lesson");
    }

    if (user.role === Role.INSTRUCTOR && lesson.instructorId !== user.id) {
      throw new ForbiddenException("Cannot access another instructor's lesson");
    }

    if (user.role === Role.SCHOOL_ADMIN && user.schoolId && lesson.schoolId !== user.schoolId) {
      throw new ForbiddenException("Cannot access a lesson outside your school");
    }
  }

  private applyLessonScope(where: Prisma.LessonWhereInput, currentUser: CurrentUser) {
    if (currentUser.role === Role.STUDENT) {
      where.studentId = currentUser.id;
    } else if (currentUser.role === Role.INSTRUCTOR) {
      where.instructorId = currentUser.id;
    } else if (currentUser.schoolId) {
      where.schoolId = currentUser.schoolId;
    }
  }

  private buildUserSearchFilter(search?: string): Prisma.UserWhereInput[] | undefined {
    const value = search?.trim();

    if (!value) {
      return undefined;
    }

    return [
      { email: { contains: value, mode: "insensitive" } },
      { name: { contains: value, mode: "insensitive" } },
      { firstName: { contains: value, mode: "insensitive" } },
      { lastName: { contains: value, mode: "insensitive" } }
    ];
  }

  private async requireAdmin(authenticatedUserId: string) {
    const currentUser = await this.requireUser(authenticatedUserId);

    if (currentUser.role !== Role.SCHOOL_ADMIN) {
      throw new ForbiddenException("Only school administrators can perform this action");
    }

    return currentUser;
  }

  private async getCriterionInSchool(id: string, schoolId: string) {
    const criterion = await this.prisma.evaluationCriterion.findFirst({
      where: {
        id,
        schoolId
      }
    });

    if (!criterion) {
      throw new NotFoundException("Evaluation criterion not found");
    }

    return criterion;
  }

  private async ensureDefaultCriteria(schoolId: string, licenseType: LicenseType) {
    if (licenseType !== LicenseType.B) {
      return;
    }

    const count = await this.prisma.evaluationCriterion.count({
      where: {
        schoolId,
        licenseType
      }
    });

    if (count > 0) {
      return;
    }

    await this.prisma.evaluationCriterion.createMany({
      data: DEFAULT_B_CRITERIA.map((name, index) => ({
        schoolId,
        licenseType,
        name,
        displayOrder: index + 1,
        active: true
      }))
    });
  }

  private parseDate(value: string, field: string): Date {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${field} must be a valid ISO date`);
    }

    return date;
  }

  private assertStatus(status: LessonStatus) {
    const validStatuses: LessonStatus[] = [LessonStatus.SCHEDULED, LessonStatus.COMPLETED, LessonStatus.CANCELLED];

    if (!validStatuses.includes(status)) {
      throw new BadRequestException("Invalid lesson status");
    }
  }

  private assertLicenseType(licenseType: LicenseType) {
    if (!Object.values(LicenseType).includes(licenseType)) {
      throw new BadRequestException("Invalid license type");
    }
  }

  private async assertUserRole(userId: string, role: Role, label: string, schoolId?: string | null) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        schoolId: true
      }
    });

    if (!user) {
      throw new BadRequestException(`${label} user was not found`);
    }

    if (user.role !== role) {
      throw new BadRequestException(`${label} must have role ${role}`);
    }

    if (schoolId && user.schoolId !== schoolId) {
      throw new BadRequestException(`${label} must belong to your school`);
    }

    return user;
  }

  private async requireUser(id: string): Promise<CurrentUser> {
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

  private requireSchoolId(currentUser: CurrentUser) {
    if (!currentUser.schoolId) {
      throw new BadRequestException("Current user is not assigned to a school");
    }

    return currentUser.schoolId;
  }

  private average(values: number[]) {
    if (values.length === 0) {
      return null;
    }

    return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100;
  }

  private averageVariation(values: Array<number | null>) {
    const valid = values.filter((value): value is number => value !== null);

    if (valid.length < 2) {
      return null;
    }

    const deltas = valid.slice(1).map((value, index) => value - valid[index]);
    return this.average(deltas);
  }

  private studentImprovementEstimate(evaluations: EvaluationWithRelations[]) {
    const byStudent = new Map<string, number[]>();

    for (const evaluation of evaluations) {
      const average = this.average(evaluation.scores.filter((score) => !score.notEvaluated && score.score !== null).map((score) => score.score!));

      if (average === null) {
        continue;
      }

      const values = byStudent.get(evaluation.studentId) ?? [];
      values.push(average);
      byStudent.set(evaluation.studentId, values);
    }

    const improvements = [...byStudent.values()].flatMap((values) => (values.length > 1 ? [values[values.length - 1] - values[0]] : []));
    return this.average(improvements);
  }

  private countLessonsByLicenseType(lessons: Array<{ licenseType: LicenseType }>) {
    return Object.values(LicenseType).map((licenseType) => ({
      licenseType,
      count: lessons.filter((lesson) => lesson.licenseType === licenseType).length
    }));
  }

  private countLessonsByWeek(lessons: Array<{ startAt: Date }>) {
    const counts = new Map<string, number>();

    for (const lesson of lessons) {
      const start = new Date(lesson.startAt);
      const weekStart = new Date(start);
      weekStart.setDate(start.getDate() - start.getDay() + 1);
      weekStart.setHours(0, 0, 0, 0);
      const key = weekStart.toISOString().slice(0, 10);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [...counts.entries()].map(([weekStart, count]) => ({ weekStart, count }));
  }
}
