import { defineHandler } from "void";
import { env } from "void/env";
import { storage } from "void/storage";

/**
 * VOID-WORKAROUND(seed-storage): seeds run in Node, which cannot write to the dev server's local R2,
 * so E2E global setup uploads the seeded files here. Replace with a Void API for writing local
 * storage from a seed. Only `vp dev` serves it, and only to a caller holding `AUTH_TRUSTED_KEY`.
 * `GET` reads any key back, because a spec in Node cannot read local R2 either.
 */
export const GET = defineHandler(async (c) => {
  const trustedKey = env.AUTH_TRUSTED_KEY;

  if (!import.meta.env.DEV || !trustedKey || c.req.header("x-auth-trusted-key") !== trustedKey) {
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
  const trustedKey = env.AUTH_TRUSTED_KEY;

  if (!import.meta.env.DEV || !trustedKey || c.req.header("x-auth-trusted-key") !== trustedKey) {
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
