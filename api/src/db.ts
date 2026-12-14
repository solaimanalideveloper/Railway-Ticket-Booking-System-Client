// import mongoose from "mongoose";

// export async function connectDatabase(mongoUri: string | undefined): Promise<boolean> {
//   if (!mongoUri) {
//     console.warn(
//       "MONGODB_URI is not set; the API will run without a database connection.",
//     );
//     return false;
//   }

//   try {
//     await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
//     return true;
//   } catch (error) {
//     const message =
//       error instanceof Error ? error.message : "unknown database error";
//     console.warn(`Database connection failed: ${message}`);
//     return false;
//   }
// }

// export async function disconnectDatabase(): Promise<void> {
//   await mongoose.disconnect();
// }
