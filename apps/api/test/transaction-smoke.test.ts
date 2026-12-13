import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { afterAll, describe, expect, it } from "vitest";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  console.log(
    "SKIP: MONGODB_URI is missing; replica-set transaction smoke test not run.",
  );
}

describe.skipIf(!mongoUri)("MongoDB replica-set transaction smoke test", () => {
  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("commits one multi-document transaction", async () => {
    await mongoose.connect(mongoUri as string);

    const collection = mongoose.connection.collection(
      "railwayx_transaction_smoke",
    );
    await collection.deleteMany({});

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await collection.insertOne(
          { name: "transaction-smoke-1" },
          { session },
        );
        await collection.insertOne(
          { name: "transaction-smoke-2" },
          { session },
        );
      });

      expect(
        await collection.countDocuments(
          { name: { $in: ["transaction-smoke-1", "transaction-smoke-2"] } },
        ),
      ).toBe(2);
    } finally {
      await session.endSession();
      await collection.deleteMany({});
    }
  });
});
