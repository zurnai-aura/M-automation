import mongoose from "mongoose";
const { Schema } = mongoose;
const id = { type: String, required: true };
const cents = {
  type: Number,
  min: 0,
  required: true,
  validate: Number.isSafeInteger,
};
const options = { timestamps: true, versionKey: false };
const opportunitySchema = new Schema(
  {
    _id: id,
    externalId: id,
    platformId: id,
    title: { type: String, required: true, maxlength: 500 },
    rewardCents: cents,
    durationMinutes: { type: Number, min: 0.1, required: true },
    currency: { type: String, enum: ["EUR"], default: "EUR" },
    category: String,
    source: {
      type: String,
      enum: ["mock", "manual", "email", "official-api"],
      required: true,
    },
    status: {
      type: String,
      enum: ["available", "completed"],
      default: "available",
    },
    url: String,
    discoveredAt: Date,
    expiresAt: Date,
    completedAt: Date,
  },
  options,
);
opportunitySchema.index({ platformId: 1, externalId: 1 }, { unique: true });
opportunitySchema.index({ status: 1, expiresAt: 1 });
const paymentSchema = new Schema(
  {
    _id: id,
    opportunityId: { ...id, unique: true },
    platformId: id,
    amountCents: cents,
    currency: { type: String, enum: ["EUR"], default: "EUR" },
    status: { type: String, enum: ["pending", "paid"], default: "pending" },
    completedAt: Date,
    paidAt: Date,
  },
  options,
);
const platformSchema = new Schema(
  {
    _id: id,
    name: String,
    initials: String,
    color: String,
    website: String,
    route: String,
    email: String,
    researchUrl: String,
    enabled: Boolean,
    connection: {
      type: String,
      enum: ["mock", "disabled"],
      default: "disabled",
    },
    lastSyncedAt: Date,
  },
  options,
);
const activitySchema = new Schema(
  {
    _id: id,
    level: { type: String, enum: ["info", "success", "warning", "error"] },
    module: String,
    message: String,
    createdAt: Date,
  },
  { versionKey: false },
);
const settingsSchema = new Schema(
  {
    _id: id,
    minHourlyCents: cents,
    modules: { discovery: Boolean, ranking: Boolean, notifications: Boolean },
  },
  options,
);
const usageSchema = new Schema(
  {
    _id: id,
    calls: cents,
    costCents: cents,
    limitCallsPerHour: { type: Number, min: 1 },
    provider: String,
    enabled: Boolean,
  },
  options,
);
export const Opportunity = mongoose.model("Opportunity", opportunitySchema);
export const Payment = mongoose.model("Payment", paymentSchema);
export const Platform = mongoose.model("Platform", platformSchema);
export const Activity = mongoose.model("Activity", activitySchema);
export const Settings = mongoose.model("Settings", settingsSchema);
export const ApiUsage = mongoose.model("ApiUsage", usageSchema);
