import { z } from "zod";

import { hasInvalidTextCharacters } from "../name.ts";

/**
 * The number of the estate's Management Corporation Strata Title. It is a running number, but people also write it
 * with a prefix ("MCST Plan No. 1234"), so it isn't held to digits. Empty means the estate has none.
 */
export const ZMcstNumberSchema = z
  .string()
  .trim()
  .max(50, { message: "MCST number cannot be more than 50 characters." })
  .refine((value) => !hasInvalidTextCharacters(value), {
    message: "MCST number contains invalid characters.",
  });
