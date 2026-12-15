import { Request, Response } from "express";

const getAllTrains = async (req: Request, res: Response) => {
  res.send({ data: [20, 10, 39, 40] });
};

export default {
    getAllTrains
}
