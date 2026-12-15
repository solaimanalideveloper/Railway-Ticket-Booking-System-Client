import express, { Request, Response } from "express";

export const trainRouter = express.Router();

trainRouter.get('/', (req: Request, res: Response) => {
    res.send({train: "[1,2,3,4,5]"});
});
