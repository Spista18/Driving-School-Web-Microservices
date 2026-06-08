import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest, JwtAuthGuard, health } from "@drivingschool/common";
import { LicenseType, Role } from "@prisma/client";
import { IdentityService } from "./identity.service";

interface UpsertUserBody {
  firebaseUid?: string;
  email?: string;
  name?: string | null;
  displayName?: string | null;
  photoUrl?: string | null;
}

interface UpdateUserBody {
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

interface CreateManagedUserBody {
  email?: string;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  role?: Role;
  licenseType?: LicenseType | null;
}

interface UsersQuery {
  role?: Role;
  search?: string;
  licenseType?: LicenseType;
  includeInactive?: string;
}

interface CreateSchoolBody {
  name?: string;
}

@Controller()
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Get("health")
  getHealth() {
    return health("identity-service");
  }

  @Get("users/health")
  getUsersHealth() {
    return health("identity-service");
  }

  @Post("internal/users/upsert")
  upsertInternalUser(@Body() body: UpsertUserBody) {
    return this.identityService.upsertFromFirebase(body);
  }

  @UseGuards(JwtAuthGuard)
  @Get("users/me")
  async getCurrentUser(@Req() request: AuthenticatedRequest) {
    const user = await this.identityService.findUserById(request.user!.sub);

    if (!user) {
      throw new NotFoundException("Current user was not found");
    }

    return user;
  }

  @UseGuards(JwtAuthGuard)
  @Get("users")
  listUsers(@Req() request: AuthenticatedRequest, @Query() query: UsersQuery) {
    return this.identityService.listUsers(request.user!.sub, query);
  }

  @UseGuards(JwtAuthGuard)
  @Post("users")
  createManagedUser(@Req() request: AuthenticatedRequest, @Body() body: CreateManagedUserBody) {
    return this.identityService.createManagedUser(request.user!.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Put("users/me/role")
  updateMyRole(@Req() request: AuthenticatedRequest, @Body() body: { role?: Role }) {
    return this.identityService.updateMyRole(request.user!, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get("users/:id")
  async getUser(@Param("id") id: string) {
    const user = await this.identityService.findUserById(id);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return user;
  }

  @UseGuards(JwtAuthGuard)
  @Patch("users/:id")
  updateUser(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: UpdateUserBody) {
    return this.identityService.updateUser(request.user!.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("users/:id")
  deactivateUser(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.identityService.deactivateUser(request.user!.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("schools")
  listSchools() {
    return this.identityService.listSchools();
  }

  @UseGuards(JwtAuthGuard)
  @Post("schools")
  createSchool(@Body() body: CreateSchoolBody) {
    return this.identityService.createSchool(body);
  }
}
