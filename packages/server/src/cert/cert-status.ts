import { X509Certificate } from "node:crypto";

import { getSigningTransport } from "@graffiti/shared/constants/app.ts";
import { createLocalSigner } from "@graffiti/signing/transports/local";

/**
 * Whether the local P12 opens with the configured passphrase and is in date.
 * Skips AIA so this stays offline. csc always reports available.
 */
export const getCertificateStatus = async () => {
  const transport = getSigningTransport();

  // Cannot inspect a remote CSC provider from this process.
  if (transport === "csc") {
    return { isAvailable: true };
  }

  // Anything else (typo, leftover `http`) would throw at seal time.
  if (transport !== "local") {
    return { isAvailable: false };
  }

  try {
    const signer = await createLocalSigner({ buildChain: false });

    const certificate = new X509Certificate(Buffer.from(signer.certificate));

    const now = new Date();

    const isWithinValidityPeriod =
      new Date(certificate.validFrom) <= now && now <= new Date(certificate.validTo);

    return { isAvailable: isWithinValidityPeriod };
  } catch {
    return { isAvailable: false };
  }
};
