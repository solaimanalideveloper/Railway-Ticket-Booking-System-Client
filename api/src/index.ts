// import cors from "cors";
// import express, { type NextFunction, type Request, type Response } from "express";
// import helmet from "helmet";
// import mongoose from "mongoose";

// type ErrorResponse = {
//   error: {
//     code: "VALIDATION_FAILED" | "INTERNAL_ERROR";
//     message: string;
//     correlationId: string;
//   };
// };

// export class AppError extends Error {
//   constructor(
//     public readonly statusCode: number,
//     public readonly code: ErrorResponse["error"]["code"],
//     message: string,
//   ) {
//     super(message);
//   }
// }

// export function createApp(): express.Express {
//   const app = express();

//   app.disable("x-powered-by");
//   app.use(helmet());
//   app.use(cors({ origin: false }));
//   app.use(express.json());

//   app.use((request, response, next) => {
//     const headerValue = request.header("X-Correlation-ID");
//     const correlationId =
//       headerValue && /^[A-Za-z0-9_-]{1,64}$/.test(headerValue)
//         ? headerValue
//         : headerValue
//           ? null
//           : crypto.randomUUID();

//     if (correlationId === null) {
//       const error: ErrorResponse = {
//         error: {
//           code: "VALIDATION_FAILED",
//           message: "The request contains invalid fields.",
//           correlationId: crypto.randomUUID(),
//         },
//       };
//       response.setHeader("X-Correlation-ID", error.error.correlationId);
//       response.status(422).json(error);
//       return;
//     }

//     response.setHeader("X-Correlation-ID", correlationId);
//     response.locals.correlationId = correlationId;
//     next();
//   });

//   app.get("/health", async (_request, response) => {
//     let databaseConnected = false;

//     if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
//       try {
//         await mongoose.connection.db.admin().ping();
//         databaseConnected = true;
//       } catch {
//         databaseConnected = false;
//       }
//     }

//     const status = databaseConnected ? "ok" : "degraded";
//     response.status(databaseConnected ? 200 : 503).json({
//       data: {
//         status,
//         databaseConnected,
//       },
//     });
//   });

//   app.use((_request, response) => {
//     const correlationId = String(response.locals.correlationId);
//     response.status(404).json({
//       error: {
//         code: "INTERNAL_ERROR",
//         message: "The requested resource was not found.",
//         correlationId,
//       },
//     });
//   });

//   app.use(
//     (
//       error: unknown,
//       _request: Request,
//       response: Response,
//       _next: NextFunction,
//     ) => {
//       void _next;
//       const correlationId = String(response.locals.correlationId);
//       const appError = error instanceof AppError ? error : null;
//       const statusCode = appError?.statusCode ?? 500;
//       const code = appError?.code ?? "INTERNAL_ERROR";
//       const message =
//         appError?.message ?? "An unexpected error occurred.";

//       response.status(statusCode).json({
//         error: {
//           code,
//           message,
//           correlationId,
//         },
//       });
//     },
//   );

//   return app;
// }
