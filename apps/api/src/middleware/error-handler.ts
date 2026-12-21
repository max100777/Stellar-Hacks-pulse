import type { FastifyError, FastifyInstance } from "fastify";
import { AppError, type ErrorResponse } from "../lib/errors.js";

export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler<FastifyError | AppError>((error, request, reply) => {
    if (error instanceof AppError) {
      const body: ErrorResponse = {
        error: {
          code: error.code,
          message: error.message,
          requestId: request.id,
          details: error.details,
        },
      };
      return reply.status(error.statusCode).send(body);
    }

    // Fastify's own client errors, such as malformed JSON or an oversized body.
    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 400 && statusCode < 500) {
      const body: ErrorResponse = {
        error: { code: "BAD_REQUEST", message: error.message, requestId: request.id },
      };
      return reply.status(statusCode).send(body);
    }

    // Unexpected: log the full error, but do not leak internals to the client.
    request.log.error(error);
    const body: ErrorResponse = {
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong",
        requestId: request.id,
      },
    };
    return reply.status(500).send(body);
  });

  app.setNotFoundHandler((request, reply) => {
    const body: ErrorResponse = {
      error: { code: "NOT_FOUND", message: "Route not found", requestId: request.id },
    };
    return reply.status(404).send(body);
  });
}
