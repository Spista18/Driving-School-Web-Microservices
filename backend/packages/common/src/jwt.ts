import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import jwt, { JwtPayload } from "jsonwebtoken";

export type AppRole = "SCHOOL_ADMIN" | "INSTRUCTOR" | "STUDENT";

export interface InternalJwtPayload extends JwtPayload {
  sub: string;
  email: string;
  role: AppRole;
  schoolId?: string | null;
}

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: InternalJwtPayload;
}

export function signInternalToken(
  payload: Omit<InternalJwtPayload, "iat" | "exp">,
  secret: string
): string {
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }

  return jwt.sign(payload, secret, {
    algorithm: "HS256",
    expiresIn: "8h"
  });
}

export function verifyInternalToken(token: string, secret: string): InternalJwtPayload {
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }

  const decoded = jwt.verify(token, secret, {
    algorithms: ["HS256"]
  });

  if (typeof decoded === "string" || !decoded.sub || !decoded.email || !decoded.role) {
    throw new UnauthorizedException("Invalid token payload");
  }

  return decoded as InternalJwtPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const header = Array.isArray(authorization) ? authorization[0] : authorization;

    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }

    request.user = verifyInternalToken(header.slice("Bearer ".length), this.configService.get<string>("JWT_SECRET") ?? "");
    return true;
  }
}
