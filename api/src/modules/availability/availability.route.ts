import express, { type Request, type Response } from "express";

const availabilityRouter = express.Router();

availabilityRouter.get("/", (req: Request, res: Response) => {
  res.send("Server is Availability for events");
});

availabilityRouter.get("/events", (req: Request, res: Response) => {
  res.send({ message: "the events are available" });
});


export default availabilityRouter;
