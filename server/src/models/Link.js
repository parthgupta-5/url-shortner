import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    originalUrl: { type: String, required: true },
    shortCode: { type: String, required: true, unique: true },
    clicks: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    ownerHash: { type: String, required: true, select: false },
  },
  { versionKey: false },
);

export const Link = mongoose.model("Link", schema);
