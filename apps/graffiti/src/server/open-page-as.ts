import { Hono } from "hono";
import { defineMiddleware } from "void";
import type { defineHandler } from "void";
import { getSession } from "void/auth";

import sections from "../../middleware/02.sections";
import { runSignedInAs } from "./fate/call-fate-as";

type PageModule = {
  loader?: ReturnType<typeof defineHandler>;
};

const PAGES_DIR = "../../pages";

// Loaded with this file, so that no test's own time limit has to cover it.
const pages = Object.entries(
  import.meta.glob<PageModule>("../../pages/**/*.server.ts", { eager: true }),
)
  .map(([file, { loader }]) => ({
    pattern: toPattern(file),
    loader,
  }))
  // Void prefers a page's own name to a parameter, and Hono takes the first that matches.
  .toSorted((a, b) => a.pattern.split(":").length - b.pattern.split(":").length);

/**
 * Asks for a page's data signed in as `userId` (`null` for signed out), behind the middleware that guards the
 * sections, and answers with what the loader does: its data as JSON, or its redirect. For tests, with
 * `createTestDb()`. Nothing is rendered; Void's own routing, cookies and the other middleware are covered by
 * `packages/testing/e2e`.
 */
export const openPageAs = async (userId: number | null, path: string) =>
  await runSignedInAs(userId, async () => {
    const app = new Hono()
      .use(
        defineMiddleware(async (c, next) => {
          c.set("user", getSession()?.user ?? null);
          await next();
        }),
      )
      .use(sections);

    for (const { pattern, loader } of pages) {
      app.get(
        pattern,
        defineMiddleware(async (c) => {
          const answer: unknown = await loader?.(c);

          return answer instanceof Response ? answer : Response.json(answer ?? null);
        }),
      );
    }

    return await app.request(path);
  });

/** Where opening `path` ends up, following redirects as a browser does. */
export const landOnPageAs = async (userId: number | null, path: string) => {
  let url = new URL(path, "http://localhost");

  for (let redirects = 0; redirects < 5; redirects += 1) {
    const response = await openPageAs(userId, url.pathname + url.search);
    const location = response.headers.get("location");

    if (!location) {
      return {
        status: response.status,
        path: url.pathname + url.search,
      };
    }

    url = new URL(location, url);
  }

  throw new Error(`${path} keeps redirecting.`);
};

/** `../../pages/(tools)/files/[id]/edit.server.ts` is served at `/files/:id/edit`. */
function toPattern(file: string) {
  const path = file
    .slice(PAGES_DIR.length)
    .replace(/\.server\.ts$/, "")
    .replaceAll(/\/\([^)]+\)/g, "")
    .replaceAll(/\[([^\]]+)\]/g, ":$1")
    .replace(/\/index$/, "");

  return path || "/";
}
