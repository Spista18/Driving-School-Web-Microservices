import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest, JwtAuthGuard, health } from "@drivingschool/common";
import { LessonStatus, LicenseType } from "@prisma/client";
import { LessonService } from "./lesson.service";

interface CreateLessonBody {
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

interface UpdateLessonBody {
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

interface UpdateLessonStatusBody {
  status?: LessonStatus;
}

interface LessonQuery {
  status?: LessonStatus;
  userId?: string;
  from?: string;
  to?: string;
  licenseType?: LicenseType;
  includeCancelled?: string;
  showCancelled?: string;
}

interface CriteriaQuery {
  licenseType?: LicenseType;
  includeInactive?: string;
}

interface CreateCriterionBody {
  licenseType?: LicenseType;
  name?: string;
  description?: string | null;
  displayOrder?: number;
  active?: boolean;
}

interface UpdateCriterionBody {
  name?: string;
  description?: string | null;
  displayOrder?: number;
  active?: boolean;
}

interface CreateEvaluationBody {
  lessonId?: string | null;
  studentId?: string;
  instructorId?: string;
  licenseType?: LicenseType;
  notes?: string | null;
  markLessonCompleted?: boolean;
  scores?: Array<{
    criterionId?: string;
    score?: number | null;
    notEvaluated?: boolean;
  }>;
}

interface LicenseTypeQuery {
  licenseType?: LicenseType;
}

interface StudentsQuery {
  search?: string;
  licenseType?: LicenseType;
  includeInactive?: string;
}

@Controller()
export class LessonController {
  constructor(private readonly lessonService: LessonService) {}

  @Get("health")
  getHealth() {
    return health("lesson-service");
  }

  @Get("lessons/health")
  getLessonsHealth() {
    return health("lesson-service");
  }

  @UseGuards(JwtAuthGuard)
  @Get("criteria")
  listCriteria(@Req() request: AuthenticatedRequest, @Query() query: CriteriaQuery) {
    return this.lessonService.listCriteria(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Post("criteria")
  createCriterion(@Req() request: AuthenticatedRequest, @Body() body: CreateCriterionBody) {
    return this.lessonService.createCriterion(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("criteria/:id")
  updateCriterion(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: UpdateCriterionBody) {
    return this.lessonService.updateCriterion(request.user!.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("criteria/:id")
  deleteCriterion(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.lessonService.deleteCriterion(request.user!.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post("evaluations")
  createEvaluation(@Req() request: AuthenticatedRequest, @Body() body: CreateEvaluationBody) {
    return this.lessonService.createEvaluation(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get("evaluations/student/:studentId")
  listStudentEvaluations(@Req() request: AuthenticatedRequest, @Param("studentId") studentId: string, @Query() query: LicenseTypeQuery) {
    return this.lessonService.listStudentEvaluations(request.user!.sub, studentId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("evaluations/lesson/:lessonId")
  listLessonEvaluations(@Req() request: AuthenticatedRequest, @Param("lessonId") lessonId: string) {
    return this.lessonService.listLessonEvaluations(request.user!.sub, lessonId);
  }

  @UseGuards(JwtAuthGuard)
  @Get("evaluations/:id")
  getEvaluation(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.lessonService.getEvaluation(request.user!.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("students")
  listStudents(@Req() request: AuthenticatedRequest, @Query() query: StudentsQuery) {
    return this.lessonService.listStudents(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("students/:id/summary")
  getStudentSummary(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Query() query: LicenseTypeQuery) {
    return this.lessonService.getStudentSummary(request.user!.sub, id, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("statistics/students/:studentId")
  getStudentStatistics(@Req() request: AuthenticatedRequest, @Param("studentId") studentId: string, @Query() query: LicenseTypeQuery) {
    return this.lessonService.getStudentStatistics(request.user!.sub, studentId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("statistics/school")
  getSchoolStatistics(@Req() request: AuthenticatedRequest, @Query() query: LicenseTypeQuery) {
    return this.lessonService.getSchoolStatistics(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("statistics/instructors/:instructorId")
  getInstructorStatistics(@Req() request: AuthenticatedRequest, @Param("instructorId") instructorId: string, @Query() query: LicenseTypeQuery) {
    return this.lessonService.getInstructorStatistics(request.user!.sub, instructorId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("lessons")
  listLessons(@Req() request: AuthenticatedRequest, @Query() query: LessonQuery) {
    return this.lessonService.listLessons(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("lessons/:id")
  getLesson(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.lessonService.getLesson(request.user!.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post("lessons")
  createLesson(@Req() request: AuthenticatedRequest, @Body() body: CreateLessonBody) {
    return this.lessonService.createLesson(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("lessons/:id/status")
  updateLessonStatus(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: UpdateLessonStatusBody) {
    return this.lessonService.updateLessonStatus(request.user!.sub, id, body.status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("lessons/:id")
  updateLesson(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: UpdateLessonBody) {
    return this.lessonService.updateLesson(request.user!.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("lessons/:id")
  deleteLesson(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.lessonService.deleteLesson(request.user!.sub, id);
  }
}
