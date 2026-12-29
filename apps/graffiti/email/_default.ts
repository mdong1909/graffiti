import "../src/server/setup";
import { defineEmail } from "void/email";
import { env } from "void/env";

import { applyWorkerBindings } from "../src/server/runtime-bindings";
import { receiveFilesEmail } from "../src/tools/files/receive-files-email.server";

export default defineEmail(async (message, bindings) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Void types an email's bindings as unknown, and it is the Worker's own.
  applyWorkerBindings(bindings as Parameters<typeof applyWorkerBindings>[0]);

  await receiveFilesEmail(message, env.ESTATE_EMAIL);
});
