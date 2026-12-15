import express from "express";
import trainController from "./train.controller.js";

export const trainRouter = express.Router();

trainRouter.get('/', trainController.getAllTrains);
