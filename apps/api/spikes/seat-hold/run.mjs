import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

config({ path: fileURLToPath(new URL("../../../../.env", import.meta.url)) });

const mongoUri =
  process.env.SEAT_HOLD_SPIKE_MONGODB_URI ?? process.env.MONGODB_URI;
const databaseName = "railwayx_seat_hold_spike";
const iterations = 100;
const contenders = 4;
const holdDurationMs = 10 * 60 * 1000;
const runId = randomUUID();

if (!mongoUri) {
  throw new Error(
    "Set SEAT_HOLD_SPIKE_MONGODB_URI or MONGODB_URI to run the seat-hold spike.",
  );
}

const connection = mongoose.createConnection(mongoUri, {
  dbName: databaseName,
  serverSelectionTimeoutMS: 5000,
});
try {
  await connection.asPromise();
} catch {
  await connection.close();
  throw new Error(
    "Could not connect to MongoDB. Check URI/network access; Option A requires a replica set.",
  );
}

const allocations = connection.collection("seat_hold_option_a");
const trips = connection.collection("seat_hold_option_b");
const latencies = { A: [], B: [] };

class SeatUnavailableError extends Error {}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function canonicalizeSeats(seatNumbers) {
  if (
    !Array.isArray(seatNumbers) ||
    seatNumbers.length < 1 ||
    seatNumbers.length > 100 ||
    seatNumbers.some(
      (seatNumber) =>
        !Number.isInteger(seatNumber) || seatNumber < 1 || seatNumber > 100,
    ) ||
    new Set(seatNumbers).size !== seatNumbers.length
  ) {
    throw new Error("Seat requests must contain 1-100 unique seat numbers.");
  }

  return [...seatNumbers].sort((left, right) => left - right);
}

function newTripId(label) {
  return `${runId}:${label}`;
}

async function seedTrip(tripId) {
  const seats = Array.from({ length: 100 }, (_, index) => ({
    seatNumber: index + 1,
    status: "available",
    bookingId: null,
    expiresAt: null,
  }));

  await allocations.insertMany(
    seats.map((seat) => ({
      ...seat,
      runId,
      tripId,
    })),
  );
  await trips.insertOne({ _id: tripId, runId, seats });
}

function availabilityExpression(seatNumbers, now) {
  return {
    $allElementsTrue: [
      {
        $map: {
          input: seatNumbers,
          as: "requestedSeatNumber",
          in: {
            $let: {
              vars: {
                requestedSeat: {
                  $first: {
                    $filter: {
                      input: "$seats",
                      as: "seat",
                      cond: {
                        $eq: ["$$seat.seatNumber", "$$requestedSeatNumber"],
                      },
                    },
                  },
                },
              },
              in: {
                $or: [
                  { $eq: ["$$requestedSeat.status", "available"] },
                  {
                    $and: [
                      { $eq: ["$$requestedSeat.status", "held"] },
                      { $lte: ["$$requestedSeat.expiresAt", now] },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    ],
  };
}

async function holdA(tripId, requestedSeats, bookingId) {
  const seatNumbers = canonicalizeSeats(requestedSeats);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + holdDurationMs);
  const session = await connection.startSession();

  try {
    await session.withTransaction(
      async () => {
        for (const seatNumber of seatNumbers) {
          const result = await allocations.updateOne(
            {
              tripId,
              seatNumber,
              $or: [
                { status: "available" },
                { status: "held", expiresAt: { $lte: now } },
              ],
            },
            {
              $set: {
                status: "held",
                bookingId,
                expiresAt,
              },
            },
            { session },
          );

          if (result.matchedCount !== 1) {
            throw new SeatUnavailableError("A requested seat is unavailable.");
          }
        }
      },
      {
        readPreference: "primary",
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
      },
    );
    return true;
  } catch (error) {
    if (error instanceof SeatUnavailableError) {
      return false;
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

async function holdB(tripId, requestedSeats, bookingId) {
  const seatNumbers = canonicalizeSeats(requestedSeats);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + holdDurationMs);
  const result = await trips.updateOne(
    {
      _id: tripId,
      $expr: availabilityExpression(seatNumbers, now),
    },
    [
      {
        $set: {
          seats: {
            $map: {
              input: "$seats",
              as: "seat",
              in: {
                $cond: [
                  { $in: ["$$seat.seatNumber", seatNumbers] },
                  {
                    $mergeObjects: [
                      "$$seat",
                      { status: "held", bookingId, expiresAt },
                    ],
                  },
                  "$$seat",
                ],
              },
            },
          },
        },
      },
    ],
  );
  return result.modifiedCount === 1;
}

async function measured(option, callback) {
  const start = performance.now();
  try {
    return await callback();
  } finally {
    latencies[option].push(performance.now() - start);
  }
}

function summarize(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const percentile = (fraction) =>
    sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];

  return {
    p50: percentile(0.5),
    p95: percentile(0.95),
  };
}

function formatMs(value) {
  return `${value.toFixed(2)} ms`;
}

async function getSeatA(tripId, seatNumber) {
  return allocations.findOne({ tripId, seatNumber });
}

async function getTripB(tripId) {
  return trips.findOne({ _id: tripId });
}

async function assertSingleSeatContention(option, hold, tripId) {
  const winners = [];
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const attempts = await Promise.all(
      Array.from({ length: contenders }, (_, contender) =>
        measured(option, () =>
          hold(tripId, [1], `${option}-same-${iteration}-${contender}`),
        ),
      ),
    );
    const winnerCount = attempts.filter(Boolean).length;
    assert(
      winnerCount === 1,
      `${option}: same-seat iteration ${iteration + 1} had ${winnerCount} winners.`,
    );
    winners.push(winnerCount);

    if (option === "A") {
      const activeCount = await allocations.countDocuments({
        tripId,
        seatNumber: 1,
        status: "held",
        expiresAt: { $gt: new Date() },
      });
      assert(activeCount === 1, `${option}: duplicate active allocation.`);
      await allocations.updateOne(
        { tripId, seatNumber: 1 },
        { $set: { status: "available", bookingId: null, expiresAt: null } },
      );
    } else {
      const trip = await getTripB(tripId);
      const seat = trip.seats.find(({ seatNumber }) => seatNumber === 1);
      assert(seat?.status === "held", `${option}: winner was not persisted.`);
      await trips.updateOne({ _id: tripId }, [
        {
          $set: {
            seats: {
              $map: {
                input: "$seats",
                as: "seat",
                in: {
                  $cond: [
                    { $eq: ["$$seat.seatNumber", 1] },
                    {
                      $mergeObjects: [
                        "$$seat",
                        {
                          status: "available",
                          bookingId: null,
                          expiresAt: null,
                        },
                      ],
                    },
                    "$$seat",
                  ],
                },
              },
            },
          },
        },
      ]);
    }
  }
  return winners.length;
}

async function runOverlap(option, hold, tripId) {
  const requests = [
    { seats: [1, 2, 3, 4, 5], bookingId: `${option}-overlap-left` },
    { seats: [5, 6, 7, 8, 9], bookingId: `${option}-overlap-right` },
  ];
  const results = await Promise.all(
    requests.map(({ seats, bookingId }) =>
      measured(option, () => hold(tripId, seats, bookingId)),
    ),
  );
  assert(
    results.filter(Boolean).length === 1,
    `${option}: overlapping multi-seat requests did not produce one complete winner.`,
  );

  const winner = requests[results.findIndex(Boolean)];
  const loser = requests[results.findIndex((result) => !result)];
  for (const seatNumber of winner.seats) {
    const seat =
      option === "A"
        ? await getSeatA(tripId, seatNumber)
        : (await getTripB(tripId)).seats.find(
            (candidate) => candidate.seatNumber === seatNumber,
          );
    assert(
      seat?.status === "held" && seat.bookingId === winner.bookingId,
      `${option}: winning overlap request was only partially held.`,
    );
  }
  for (const seatNumber of loser.seats.filter(
    (seatNumber) => !winner.seats.includes(seatNumber),
  )) {
    const seat =
      option === "A"
        ? await getSeatA(tripId, seatNumber)
        : (await getTripB(tripId)).seats.find(
            (candidate) => candidate.seatNumber === seatNumber,
          );
    assert(
      seat?.status === "available",
      `${option}: losing overlap request left a partial hold.`,
    );
  }

  return "one complete winner; no losing partial holds";
}

async function runDisjoint(option, hold, tripId) {
  const requests = [
    { seats: [11, 12, 13, 14, 15], bookingId: `${option}-disjoint-left` },
    { seats: [16, 17, 18, 19, 20], bookingId: `${option}-disjoint-right` },
  ];
  const results = await Promise.all(
    requests.map(({ seats, bookingId }) =>
      measured(option, () => hold(tripId, seats, bookingId)),
    ),
  );
  assert(
    results.every(Boolean),
    `${option}: disjoint seat requests did not both succeed.`,
  );
  return "both requests succeeded";
}

async function runExpiry(option, hold, tripId) {
  const expiredAt = new Date(Date.now() - 1000);
  if (option === "A") {
    await allocations.updateOne(
      { tripId, seatNumber: 1 },
      {
        $set: {
          status: "held",
          bookingId: `${option}-expired`,
          expiresAt: expiredAt,
        },
      },
    );
    const claimable = await allocations.findOne({
      tripId,
      seatNumber: 1,
      $or: [
        { status: "available" },
        { status: "held", expiresAt: { $lte: new Date() } },
      ],
    });
    assert(claimable, `${option}: expired hold was not read as claimable.`);
  } else {
    await trips.updateOne({ _id: tripId }, [
      {
        $set: {
          seats: {
            $map: {
              input: "$seats",
              as: "seat",
              in: {
                $cond: [
                  { $eq: ["$$seat.seatNumber", 1] },
                  {
                    $mergeObjects: [
                      "$$seat",
                      {
                        status: "held",
                        bookingId: `${option}-expired`,
                        expiresAt: expiredAt,
                      },
                    ],
                  },
                  "$$seat",
                ],
              },
            },
          },
        },
      },
    ]);
    const claimable = await trips.findOne({
      _id: tripId,
      $expr: availabilityExpression([1], new Date()),
    });
    assert(claimable, `${option}: expired hold was not read as claimable.`);
  }

  const succeeded = await measured(option, () =>
    hold(tripId, [1], `${option}-expired-reclaim`),
  );
  assert(succeeded, `${option}: expired seat could not be reclaimed.`);
  return "read and reclaimed by expiresAt; no cleanup job";
}

async function runBookingSizes(option, hold, oneSeatTripId, hundredSeatTripId) {
  const oneSeat = await measured(option, () =>
    hold(oneSeatTripId, [1], `${option}-one-seat`),
  );
  assert(oneSeat, `${option}: one-seat booking failed.`);

  const hundredSeats = Array.from({ length: 100 }, (_, index) => index + 1);
  const hundredSeat = await measured(option, () =>
    hold(hundredSeatTripId, hundredSeats, `${option}-hundred-seat`),
  );
  assert(hundredSeat, `${option}: 100-seat booking failed.`);

  if (option === "A") {
    const heldCount = await allocations.countDocuments({
      tripId: hundredSeatTripId,
      status: "held",
    });
    assert(heldCount === 100, `${option}: not all 100 seats were held.`);
  } else {
    const trip = await getTripB(hundredSeatTripId);
    assert(
      trip.seats.every((seat) => seat.status === "held"),
      `${option}: not all 100 seats were held.`,
    );
  }

  return "1 and 100 seats both succeeded";
}

async function readReport() {
  const now = new Date();
  const activeAllocations = await allocations
    .aggregate([
      { $match: { runId, status: "held", expiresAt: { $gt: now } } },
      {
        $group: {
          _id: { tripId: "$tripId", seatNumber: "$seatNumber" },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
      { $count: "doubleAllocations" },
    ])
    .toArray();
  const embeddedAllocations = await trips
    .aggregate([
      { $match: { runId } },
      { $unwind: "$seats" },
      {
        $match: {
          "seats.status": "held",
          "seats.expiresAt": { $gt: now },
        },
      },
      {
        $group: {
          _id: {
            tripId: "$_id",
            seatNumber: "$seats.seatNumber",
          },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
      { $count: "doubleAllocations" },
    ])
    .toArray();
  const doubleAllocations =
    (activeAllocations[0]?.doubleAllocations ?? 0) +
    (embeddedAllocations[0]?.doubleAllocations ?? 0);
  assert(doubleAllocations === 0, "One or more double allocations detected.");

  const report = {};
  for (const option of ["A", "B"]) {
    const timing = summarize(latencies[option]);
    report[option] = {
      sameSeatIterations: iterations,
      sameSeatWinners: iterations,
      measuredOperations: latencies[option].length,
      doubleAllocations,
      p50Ms: Number(timing.p50.toFixed(2)),
      p95Ms: Number(timing.p95.toFixed(2)),
    };
  }
  return report;
}

try {
  const hello = await connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    throw new Error(
      "Option A uses multi-document transactions and requires a MongoDB replica set or sharded cluster.",
    );
  }

  await allocations.createIndex(
    { tripId: 1, seatNumber: 1 },
    { unique: true, name: "trip_seat_unique" },
  );

  const optionRunners = [
    {
      option: "A",
      hold: holdA,
    },
    {
      option: "B",
      hold: holdB,
    },
  ];

  for (const { option, hold } of optionRunners) {
    const sameSeatTripId = newTripId(`${option}:same-seat`);
    const overlapTripId = newTripId(`${option}:overlap`);
    const disjointTripId = newTripId(`${option}:disjoint`);
    const expiryTripId = newTripId(`${option}:expiry`);
    const oneSeatTripId = newTripId(`${option}:booking-one`);
    const hundredSeatTripId = newTripId(`${option}:booking-hundred`);

    for (const tripId of [
      sameSeatTripId,
      overlapTripId,
      disjointTripId,
      expiryTripId,
      oneSeatTripId,
      hundredSeatTripId,
    ]) {
      await seedTrip(tripId);
    }

    await assertSingleSeatContention(option, hold, sameSeatTripId);
    const overlap = await runOverlap(option, hold, overlapTripId);
    const disjoint = await runDisjoint(option, hold, disjointTripId);
    const expiry = await runExpiry(option, hold, expiryTripId);
    const bookingSizes = await runBookingSizes(
      option,
      hold,
      oneSeatTripId,
      hundredSeatTripId,
    );

    console.log(
      `${option}: 100 same-seat rounds passed; overlap: ${overlap}; disjoint: ${disjoint}; expiry: ${expiry}; booking sizes: ${bookingSizes}.`,
    );
  }

  const report = await readReport();
  console.log(
    "\nLatency (MongoDB operation time; successful and conflicting requests):",
  );
  console.log("Option | Requests | p50 | p95 | Double allocations");
  for (const option of ["A", "B"]) {
    const { measuredOperations, p50Ms, p95Ms } = report[option];
    console.log(
      `${option} | ${measuredOperations} | ${formatMs(p50Ms)} | ${formatMs(p95Ms)} | ${report[option].doubleAllocations}`,
    );
  }
  console.log(
    "\nTransactions: A=yes (replica set required); B=no for seat claims (single-document atomic update).",
  );
  console.log(
    "Code complexity: A=medium (ordered per-seat updates, transaction/retry and rollback); B=high (single conditional update with array expressions; whole-Trip write contention).",
  );
  console.log(`\nMachine-readable metrics: ${JSON.stringify(report)}`);
} finally {
  await allocations.deleteMany({ runId });
  await trips.deleteMany({ runId });
  await connection.close();
}
