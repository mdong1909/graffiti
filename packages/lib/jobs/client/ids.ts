import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";

const READABLE_PREFIX_LENGTH = 60;
const HASH_LENGTH = 24;

/**
 * Builds a Workflow instance id from the parts that identify one run, for example
 * `('internal.seal-document-sweep', '1766235600000')`. The same parts always give the same id, so a
 * second attempt to start the same run is a duplicate.
 *
 * Instance ids allow only letters, digits, `-` and `_` and at most 100 characters. A readable prefix
 * helps in the dashboard; the hash of the raw parts keeps two parts that sanitise alike apart.
 */
export const buildJobInstanceId = (...parts: Array<string>) => {
  const raw = parts.join(":");

  const hash = bytesToHex(sha256(new TextEncoder().encode(raw))).slice(0, HASH_LENGTH);

  const readable = raw
    .replaceAll(/[^A-Za-z0-9_-]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, READABLE_PREFIX_LENGTH);

  return readable.length > 0 ? `${readable}-${hash}` : hash;
};

/**
 * Whether starting an instance failed because that id already exists.
 */
export const isDuplicateInstanceError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);

  return /already[ _.-]?exist|instance\.already_exists|duplicate/i.test(message);
};

/**
 * The id of the run a cron starts for one scheduled time. A schedule that fires twice for the same
 * time builds the same id, so the second start is a duplicate and does nothing.
 */
export const buildCronJobInstanceId = (jobName: string, scheduledTime: number) =>
  buildJobInstanceId(jobName, String(scheduledTime));
