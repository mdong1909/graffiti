import { getConfig } from "@graffiti/shared/utils/config.ts";
import { P12Signer } from "@libpdf/core";

import { resolveP12Config } from "./p12-config";

export type CreateLocalSignerOptions = {
  /**
   * Fetch missing intermediates via AIA. Leave on for sealing.
   * Turn off for health checks so they do not hit the network.
   *
   * @default true
   */
  buildChain?: boolean;
};

let devCertificateLoader: (() => Promise<Uint8Array>) | null = null;

/**
 * The app registers the example certificate only in a development build. Packages can't read
 * `import.meta.env`, so the dev-only decision lives where Vite can drop it.
 */
export const setDevCertificateLoader = (loader: (() => Promise<Uint8Array>) | null) => {
  devCertificateLoader = loader;
};

export const createLocalSigner = async ({ buildChain = true }: CreateLocalSignerOptions = {}) => {
  const { p12, passphrase } = await resolveP12Config({
    p12Base64: getConfig().SIGNING_P12_BASE64,
    passphrase: getConfig().SIGNING_PASSPHRASE,
    loadDevCertificate: devCertificateLoader,
  });

  return await P12Signer.create(p12, passphrase, {
    buildChain,
  });
};
