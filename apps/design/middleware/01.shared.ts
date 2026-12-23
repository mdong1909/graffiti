import { defineMiddleware } from "void";

import { SIDEBAR_COOKIE } from "../src/client/sidebar-cookie";

declare module "void" {
  interface CloudContextVariables {
    shared: {
      isSidebarExpanded: boolean;
      /** When the server drew the page, so times hydrate unchanged. */
      renderedAt: number;
    };
  }
}

export default defineMiddleware(async (c, next) => {
  const cookies = c.req.header("cookie") ?? "";

  c.set("shared", {
    isSidebarExpanded: !cookies.split("; ").includes(`${SIDEBAR_COOKIE}=0`),
    renderedAt: Date.now(),
  });

  await next();
});
