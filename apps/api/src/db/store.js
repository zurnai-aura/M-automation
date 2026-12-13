import { createRuntimeState } from "../ai/runtime/state.js";
import mongoose from "mongoose";
import { createSeed } from "../data/seed.js";
import "../models/index.js";
import { createPortfolioSeed } from "../portfolio/seed.js";
import { createAIState } from "../ai/state.js";
import { createAcquisitionState } from "../acquisition/catalog.js";
import { createProductionState } from "../production/config.js";
/** Both stores expose the same state and serialized mutation contract.
 * MongoDB persists a single atomic snapshot (and keeps normalized model definitions
 * available for the next migration). Single-process, single-user foundation.
 */
const snapshotSchema = new mongoose.Schema(
  { _id: String, state: mongoose.Schema.Types.Mixed, revision: Number },
  { versionKey: false, minimize: false },
);
const Snapshot = mongoose.model("WorkspaceSnapshot", snapshotSchema);
export async function createStore(config) {
  let state, revision;
  if (config.storage === "mongodb") {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
      ...(config.mongoTlsCAFile
        ? { tls: true, tlsCAFile: config.mongoTlsCAFile }
        : {}),
    });
    if (config.mongoRequireAuth) {
      const session = await mongoose.connection.db.command({
        connectionStatus: 1,
      });
      if (!session.authInfo?.authenticatedUsers?.length) {
        await mongoose.disconnect();
        throw new Error("Authenticated MongoDB is required");
      }
    }
    const snapshot = await Snapshot.findById("demo-workspace").lean();
    state = snapshot?.state;
    revision = snapshot?.revision;
  }
  state ||= await createSeed();
  // Add a separate empty real ledger to existing snapshots without changing survey data.
  state.portfolio ??= createPortfolioSeed();
  state.ai ??= createAIState();
  state.acquisition ??= createAcquisitionState();
  state.production ??= createProductionState();
  state.ai.runtime ??= createRuntimeState();
  let queue = Promise.resolve();
  return {
    read: () => structuredClone(state),
    // Commit memory only after persistence succeeds. Serialize mutations to avoid lost updates.
    mutate(callback) {
      const work = queue.then(async () => {
        const next = structuredClone(state);
        const result = await callback(next);
        if (config.storage === "mongodb") {
          await Snapshot.replaceOne(
            {
              _id: "demo-workspace",
              revision: revision === undefined ? { $exists: false } : revision,
            },
            {
              _id: "demo-workspace",
              state: next,
              revision: (revision || 0) + 1,
            },
            { upsert: true },
          );
        }
        if (config.storage === "mongodb") revision = (revision || 0) + 1;
        state = next;
        return result;
      });
      queue = work.catch(() => {});
      return work;
    },
    close: async () => {
      await queue;
      if (config.storage === "mongodb") await mongoose.disconnect();
    },
  };
}
