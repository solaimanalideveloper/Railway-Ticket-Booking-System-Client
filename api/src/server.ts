// import { config } from "dotenv";
// import { fileURLToPath } from "node:url";
// import { createApp } from "./index.js";
// import { connectDatabase } from "./db.js";

// config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

// const port = Number(process.env.PORT ?? "3001");

// await connectDatabase(process.env.MONGODB_URI);

// const server = createApp().listen(port, () => {
//   console.log(`RailwayX API listening on port ${port}`);
// });

// function shutdown(): void {
//   server.close(() => {
//     process.exit(0);
//   });
// }

// process.once("SIGINT", shutdown);
// process.once("SIGTERM", shutdown);
