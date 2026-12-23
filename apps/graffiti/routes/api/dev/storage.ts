import { defineHandler } from "void";
import { env } from "void/env";
import { storage } from "void/storage";

import { hasTrustedKey } from "../../../src/server/trusted-key";

/**
 * VOID-WORKAROUND(seed-storage): seeds run in Node, which cannot write to the dev server's local R2,
 * so the dev server uploads the seeded files here when it starts (`vite-plugins/seed-storage.ts`).
 * Replace with a Void API for writing local storage from a seed. Only `vp dev` serves it, and only to
 * a caller holding `AUTH_TRUSTED_KEY`.
 * `GET` reads any key back, because a spec in Node cannot read local R2 either.
 */
export const GET = defineHandler(async (c) => {
  if (!import.meta.env.DEV || !hasTrustedKey(c.req.raw.headers, env.AUTH_TRUSTED_KEY)) {
    return c.notFound();
  }

  const object = await storage.get(c.req.query("key") ?? "");

  if (!object) {
    return c.json({ error: "Not found" }, 404);
  }

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
    },
  });
});

export const PUT = defineHandler(async (c) => {
  if (!import.meta.env.DEV || !hasTrustedKey(c.req.raw.headers, env.AUTH_TRUSTED_KEY)) {
    return c.notFound();
  }

  const key = c.req.query("key");

  if (!key?.startsWith("seed/")) {
    return c.json({ error: "Only seed/ keys can be written" }, 400);
  }

  await storage.put(key, await c.req.arrayBuffer(), {
    httpMetadata: {
      contentType: c.req.header("content-type") ?? "application/octet-stream",
    },
  });

  return c.body(null, 204);
});
