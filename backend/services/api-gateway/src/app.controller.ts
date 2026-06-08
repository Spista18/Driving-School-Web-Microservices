import { All, Controller, Get, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { health } from "@drivingschool/common";
import type { Request, Response } from "express";

type ServiceKey = "auth" | "users" | "lessons" | "calendar" | "criteria" | "evaluations" | "statistics" | "students";

const SERVICE_ENV: Record<ServiceKey, string> = {
  auth: "AUTH_SERVICE_URL",
  users: "IDENTITY_SERVICE_URL",
  lessons: "LESSON_SERVICE_URL",
  calendar: "CALENDAR_SERVICE_URL",
  criteria: "LESSON_SERVICE_URL",
  evaluations: "LESSON_SERVICE_URL",
  statistics: "LESSON_SERVICE_URL",
  students: "LESSON_SERVICE_URL"
};

@Controller()
export class AppController {
  constructor(private readonly configService: ConfigService) {}

  @Get("health")
  getHealth() {
    return health("api-gateway");
  }

  @All("*")
  async proxy(@Req() request: Request, @Res() response: Response) {
    const serviceKey = this.getServiceKey(request);

    if (!serviceKey) {
      return response.status(404).json({
        statusCode: 404,
        error: "Not Found",
        message: `No gateway route configured for ${request.originalUrl}`
      });
    }

    const serviceUrl = this.configService.get<string>(SERVICE_ENV[serviceKey]);

    if (!serviceUrl) {
      return response.status(503).json({
        statusCode: 503,
        error: "Service Unavailable",
        message: `${SERVICE_ENV[serviceKey]} is not configured`
      });
    }

    try {
      const upstreamUrl = new URL(request.originalUrl, serviceUrl);
      const upstreamResponse = await fetch(upstreamUrl, {
        method: request.method,
        headers: this.forwardHeaders(request),
        body: this.canHaveBody(request.method) ? JSON.stringify(request.body ?? {}) : undefined,
        redirect: "manual"
      });
      const contentType = upstreamResponse.headers.get("content-type") ?? "application/json";
      const body = await upstreamResponse.text();

      response.status(upstreamResponse.status);
      response.setHeader("content-type", contentType);

      if (!body) {
        return response.send();
      }

      return response.send(body);
    } catch (error) {
      return response.status(502).json({
        statusCode: 502,
        error: "Bad Gateway",
        message: "Failed to reach upstream service",
        details: error instanceof Error ? error.message : "Unknown upstream error"
      });
    }
  }

  private getServiceKey(request: Request): ServiceKey | null {
    const path = request.path.startsWith("/") ? request.path.slice(1) : request.path;
    const [firstSegment] = path.split("/");

    if (
      firstSegment === "auth" ||
      firstSegment === "users" ||
      firstSegment === "lessons" ||
      firstSegment === "calendar" ||
      firstSegment === "criteria" ||
      firstSegment === "evaluations" ||
      firstSegment === "statistics" ||
      firstSegment === "students"
    ) {
      return firstSegment;
    }

    return null;
  }

  private canHaveBody(method: string): boolean {
    return method !== "GET" && method !== "HEAD";
  }

  private forwardHeaders(request: Request): Headers {
    const headers = new Headers();

    for (const [key, value] of Object.entries(request.headers)) {
      if (!value || ["host", "content-length", "connection"].includes(key.toLowerCase())) {
        continue;
      }

      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }

    if (!headers.has("content-type") && this.canHaveBody(request.method)) {
      headers.set("content-type", "application/json");
    }

    return headers;
  }
}
