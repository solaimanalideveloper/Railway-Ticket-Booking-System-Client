import { db } from "../../config/db.js";
import { ObjectId, Long } from "mongodb";

export type PaymentProvider = "SSLCOMMERZ";

export type PaymentTransactionStatus = "SUCCEEDED";

export type Currency = "BDT";

export interface Money {
  amountMinor: Long;
  currency: Currency;
}

export interface Payment {
  _id: ObjectId;
  bookingId: ObjectId;
  provider: "SSLCOMMERZ";
  providerTransactionId: string; // unique
  providerValidationId?: string | null;
  status: "SUCCEEDED";
  amount: Money;
  receivedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const paymentsCollection = db.collection<Payment>("payments");
