import { Router } from "express";
import { trainRouter } from "../modules/train/train.routes.js";
import availabilityRouter from "../modules/availability/availability.route.js";

const router = Router();

router.use("/trains", trainRouter);
router.use("/availability", availabilityRouter);


export default router;