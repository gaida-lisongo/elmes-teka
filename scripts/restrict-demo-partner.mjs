// Réserve le partenaire fictif « IMF Démo Kinshasa » au tenant de laboratoire (vitrine de démonstration).
// Ne touche qu'un document de la collection `partners`. N'affiche jamais MONGO_URI.
import { readFileSync } from "node:fs";
import mongoose from "mongoose";

const env = Object.fromEntries(readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const DEMO_PARTNER_ID = "6b28d71530ed97ba88e884c3";
const LAB_TENANT_ID = "6ae3186ed845682844e8a5a5";
await mongoose.connect(env.MONGO_URI);
const r = await mongoose.connection.collection("partners").updateOne(
  { _id: new mongoose.Types.ObjectId(DEMO_PARTNER_ID), institutionName: "IMF Démo Kinshasa" },
  { $set: { visibleToTenantIds: [new mongoose.Types.ObjectId(LAB_TENANT_ID)] } },
);
console.log(`matched=${r.matchedCount} modified=${r.modifiedCount}`);
await mongoose.disconnect();
