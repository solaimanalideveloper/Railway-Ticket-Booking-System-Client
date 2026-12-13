export type HealthPayload = {
  status: "ok" | "degraded";
  databaseConnected: boolean;
};
