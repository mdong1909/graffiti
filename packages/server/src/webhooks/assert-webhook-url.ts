import { lookup } from "node:dns/promises";

import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";
import { isPrivateUrl } from "@graffiti/shared/utils/is-private-url.ts";
import { withTimeout } from "@graffiti/shared/utils/timeout.ts";
import { z } from "zod";

const ZIpSchema = z.union([z.ipv4(), z.ipv6()]);

const WEBHOOK_DNS_LOOKUP_TIMEOUT_MS = 250;

type TLookupAddress = {
  address: string;
  family: number;
};

type TLookupFn = (
  hostname: string,
  options: {
    all: true;
    verbatim: true;
  },
) => Promise<Array<TLookupAddress> | TLookupAddress>;

const normalizeHostname = (hostname: string) => hostname.toLowerCase().replace(/\.+$/, "");

const toAddressUrl = (address: string) =>
  address.includes(":") ? `http://[${address}]` : `http://${address}`;

/**
 * Hosts from WEBHOOK_SSRF_BYPASS_HOSTS (a comma-separated list) that may resolve to private
 * addresses. Read on every call because in the Worker the environment only exists inside a request,
 * which is after this module loads.
 *
 * Empty or unset = no bypasses (safe default).
 */
const webhookSSRFBypassHosts = (): Set<string> => {
  const raw = getConfig().WEBHOOK_SSRF_BYPASS_HOSTS ?? "";

  const hosts = new Set<string>();

  for (const entry of raw.split(",")) {
    const trimmed = entry.trim().toLowerCase();

    if (trimmed.length > 0) {
      hosts.add(trimmed);
    }
  }

  return hosts;
};

/**
 * Check whether the hostname of the given URL is present in the SSRF bypass
 * list. Matches against URL.hostname which covers both DNS names and raw IP
 * addresses uniformly.
 */
export const isSSRFBypassedHost = (url: string): boolean => {
  const bypassHosts = webhookSSRFBypassHosts();

  if (bypassHosts.size === 0) {
    return false;
  }

  try {
    const hostname = normalizeHostname(new URL(url).hostname);

    return bypassHosts.has(hostname);
  } catch {
    return false;
  }
};

/**
 * Assert that a webhook URL does not point at a private/loopback address,
 * checking both the literal host and its resolved DNS records. Throws an
 * AppError with WEBHOOK_INVALID_REQUEST if it does. Hosts listed in
 * WEBHOOK_SSRF_BYPASS_HOSTS skip all checks.
 *
 * This is best-effort, non-exhaustive SSRF defence, NOT a complete mitigation.
 * It does not cover DNS rebinding (the resolved address can change between this
 * check and the actual request), obscure IP encodings, or every IPv6 form, and
 * it fails open on lookup errors/timeouts (see the catch below). Network-level
 * SSRF protection (firewall/egress rules, blocking internal services and cloud
 * metadata endpoints) remains the responsibility of the deployment.
 */
export const assertNotPrivateUrl = async (
  url: string,
  options?: {
    lookup?: TLookupFn;
  },
) => {
  if (isSSRFBypassedHost(url)) {
    return;
  }

  if (isPrivateUrl(url)) {
    throw new AppError(AppErrorCode.WEBHOOK_INVALID_REQUEST, {
      message: "Webhook URL resolves to a private or loopback address",
    });
  }

  try {
    const hostname = normalizeHostname(new URL(url).hostname);

    if (hostname.length === 0 || ZIpSchema.safeParse(hostname).success) {
      return;
    }

    const resolveHostname = options?.lookup ?? lookup;

    const lookupResult = await withTimeout(
      resolveHostname(hostname, {
        all: true,
        verbatim: true,
      }),
      WEBHOOK_DNS_LOOKUP_TIMEOUT_MS,
    );

    if (!lookupResult) {
      return;
    }

    const addresses = Array.isArray(lookupResult) ? lookupResult : [lookupResult];

    if (addresses.some(({ address }) => isPrivateUrl(toAddressUrl(address)))) {
      throw new AppError(AppErrorCode.WEBHOOK_INVALID_REQUEST, {
        message: "Webhook URL resolves to a private or loopback address",
      });
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    return;
  }
};
