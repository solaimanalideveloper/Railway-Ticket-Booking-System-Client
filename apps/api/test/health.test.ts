import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/index.js";

describe("GET /health", () => {
  it("returns health data and echoes a valid correlation ID", async () => {
    const response = await request(createApp())
      .get("/health")
      .set("X-Correlation-ID", "test-correlation");

    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThanOrEqual(503);
    expect(response.headers["x-correlation-id"]).toBe("test-correlation");
    expect(response.body.data).toEqual(
      expect.objectContaining({
        status: expect.any(String),
        databaseConnected: expect.any(Boolean),
      }),
    );
  });

  it("rejects an invalid correlation ID", async () => {
    const response = await request(createApp())
      .get("/health")
      .set("X-Correlation-ID", "invalid id!");

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });
});
