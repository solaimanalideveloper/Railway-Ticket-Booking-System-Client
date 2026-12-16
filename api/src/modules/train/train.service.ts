import { Train } from "./train.model.js";

const loadAllTrains = async(): Promise<Train[]> => {
    return fakeTrains;
}

export default {
    loadAllTrains
}

const fakeTrains: Train[] = [
  {
    _id: "691f1c2a4f8e5b0012345678",
    name: "Dhaka Express",
    number: "EX-101",
    origin: "Dhaka",
    destination: "Chattogram",
    departureTime: "08:30",
    arrivalTime: "17:45",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 85000,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 37,
    createdAt: "2026-11-28T09:00:00.000Z",
    updatedAt: "2026-11-28T09:00:00.000Z",
  },
  {
    _id: "691f1c2a4f8e5b0012345679",
    name: "Sylhet Mail",
    number: "EX-102",
    origin: "Dhaka",
    destination: "Sylhet",
    departureTime: "06:20",
    arrivalTime: "13:10",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 62000,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 74,
    createdAt: "2026-11-28T09:05:00.000Z",
    updatedAt: "2026-11-28T09:05:00.000Z",
  },
  {
    _id: "691f1c2a4f8e5b001234567a",
    name: "Rajshahi Intercity",
    number: "EX-103",
    origin: "Dhaka",
    destination: "Rajshahi",
    departureTime: "14:15",
    arrivalTime: "21:45",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 54000,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 12,
    createdAt: "2026-11-28T09:10:00.000Z",
    updatedAt: "2026-11-28T09:10:00.000Z",
  },
];
