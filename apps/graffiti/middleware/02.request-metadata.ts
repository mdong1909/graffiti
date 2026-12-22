import { alphaid } from "@graffiti/lib/universal/id";
import { defineMiddleware } from "void";

import { readRequestInfo } from "../src/server/request-metadata";
import { setRequestInfo } from "../src/server/request-state";

export default defineMiddleware(async (c, next) => {
  setRequestInfo(readRequestInfo(c.req.raw.headers, alphaid));

  await next();
});
