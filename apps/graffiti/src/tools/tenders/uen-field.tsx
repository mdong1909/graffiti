import { isUen, normalizeUen, findUenProblem } from "@graffiti/shared/vendors/uen.ts";
import { Notice } from "@graffiti/ui/Notice";
import { Box, Text, TextInput } from "@mantine/core";
import { useEffect, useState } from "react";
import type { Ref } from "react";
import { z } from "zod";

import type { AcraEntry } from "./company";

type UenFieldProps = {
  disabled: boolean;
  previous: string | null;
  isReplacement: boolean;
  ref: Ref<HTMLInputElement>;
  /** Answers with what ACRA's register says about `?uen=`. */
  lookupPath: string;
  value: string;
  problem: string | null;
  onChange: (value: string) => void;
};

/** A vendor's UEN, with the name ACRA has for it underneath, for them to see that it's theirs. */
export const UenField = ({
  disabled,
  previous,
  isReplacement,
  ref,
  lookupPath,
  value,
  problem,
  onChange,
}: UenFieldProps) => {
  const [hasBlurred, setHasBlurred] = useState(false);
  const uen = isUen(value) ? normalizeUen(value) : null;
  const [found, setFound] = useState<{ uen: string; entry: AcraEntry | null } | null>(null);

  useEffect(() => {
    if (!uen) {
      return;
    }

    const leaving = new AbortController();

    const lookUp = async () => {
      const entry = await fetchEntry(`${lookupPath}?uen=${uen}`, leaving.signal);

      if (!leaving.signal.aborted) {
        setFound({ uen, entry });
      }
    };

    void lookUp();

    return () => leaving.abort();
  }, [lookupPath, uen]);

  return (
    <div>
      <TextInput
        disabled={disabled}
        ref={ref}
        label="Company UEN"
        autoCapitalize="characters"
        spellCheck={false}
        description={
          previous && previous === uen
            ? isReplacement
              ? "From your submitted bid. You can correct it before sending the replacement."
              : "From your last bid to this estate. Check that it’s still correct."
            : "Enter your Unique Entity Number to check your company with ACRA. It’s saved only when you send your bid."
        }
        placeholder="201912345K"
        required
        maxLength={20}
        value={value}
        error={problem ?? (hasBlurred && value ? findUenProblem(value) : null)}
        onBlur={() => setHasBlurred(true)}
        onFocus={() => setHasBlurred(false)}
        onChange={(event) => onChange(normalizeUen(event.currentTarget.value))}
      />
      <Box role="status" mt={uen ? "xs" : 0}>
        {uen &&
          (found?.uen === uen ? (
            <Notice tone={found.entry?.acraStatus === "registered" ? "positive" : "warning"}>
              {describeEntry(found.entry)}
            </Notice>
          ) : (
            <Text size="sm" mt={4}>
              Checking with ACRA…
            </Text>
          ))}
      </Box>
    </div>
  );
};

const fetchEntry = async (url: string, signal: AbortSignal) => {
  try {
    const response = await fetch(url, { signal });

    return ZAnswerSchema.parse(await response.json()).entry;
  } catch {
    return null;
  }
};

const ZAnswerSchema = z.object({
  entry: z
    .object({
      acraStatus: z.enum(["registered", "deregistered", "not-found"]),
      acraName: z.string().nullable(),
    })
    .nullable(),
});

const describeEntry = (entry: AcraEntry | null) => {
  if (!entry) {
    return "ACRA’s register can’t be checked right now. You can still bid.";
  }

  if (entry.acraStatus === "not-found") {
    return "This number isn’t in ACRA’s register. Check it for typos. You can still bid, for example if your company is new.";
  }

  return entry.acraStatus === "registered"
    ? `Registered as ${entry.acraName}`
    : `${entry.acraName} is no longer registered with ACRA. Check the number. You can still bid.`;
};
