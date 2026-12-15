import express, { type Express, type Request, type Response } from "express";
import availabilityRoute from "./modules/availability/availability.route.js";

const app: Express = express();

app.use('/availability', availabilityRoute)

app.get("/", (req: Request, res: Response) => {
  res.send("Hello World! for my first express app with typescript");
});

// app.listen(3000);

export default app;
