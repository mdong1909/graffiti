import { getConfig } from "@graffiti/shared/utils/config.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { z } from "zod";

import type { AcraEntry } from "./company";

// "Entities Registered with ACRA", which ACRA updates every month.
const REGISTER_URL =
  "https://data.gov.sg/api/action/datastore_search?resource_id=d_3f960c10fed6145404ca7b821f263b87";

// A vendor waits for this, so it can't be long.
const TIMEOUT_MS = 3000;

/** Asks ACRA's register who has a UEN. Null when it can't say, being down or busy: nobody's bid depends on it. */
export const lookUpUen = async (uen: string): Promise<AcraEntry | null> => {
  const url = new URL(getConfig().ACRA_REGISTER_URL || REGISTER_URL);

  url.searchParams.set("filters", JSON.stringify({ uen }));
  url.searchParams.set("limit", "1");

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

    if (!response.ok) {
      throw new Error(`The register answered ${response.status}`);
    }

    const [entry] = ZRegisterAnswerSchema.parse(await response.json()).result.records;

    if (!entry) {
      return { acraStatus: "not-found", acraName: null };
    }

    return {
      acraStatus: entry.uen_status_desc === "Registered" ? "registered" : "deregistered",
      acraName: entry.entity_name,
    };
  } catch (error) {
    logger.warn({ error }, "Couldn't look up a UEN");

    return null;
  }
};

const ZRegisterAnswerSchema = z.object({
  success: z.literal(true),
  result: z.object({
    records: z.array(
      z.object({
        entity_name: z.string().min(1),
        uen_status_desc: z.string(),
      }),
    ),
  }),
});
