import { hasEstate } from "@db/estate";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";
import { env } from "void/env";

import { isUsableSetupKey } from "~/server/estate/set-up-with-key";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Set up Graffiti" }));

export const loader = defineHandler(async (c) => {
  if (await hasEstate()) {
    return c.redirect("/");
  }

  return {
    hasSetupKey: isUsableSetupKey(env.SETUP_KEY),
  };
});
