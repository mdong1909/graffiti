export type ResolveP12Options = {
  p12Base64: string | undefined;
  passphrase: string | undefined;
  /**
   * Set only by a development build of the app, so a deployed Worker with no certificate fails
   * instead of signing with the example one.
   */
  loadDevCertificate: (() => Promise<Uint8Array>) | null;
};

export type P12Config = {
  p12: Uint8Array;
  passphrase: string;
};

const decodeBase64 = (value: string) => {
  const binary = atob(value.trim());
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

export const resolveP12Config = async ({
  p12Base64,
  passphrase,
  loadDevCertificate,
}: ResolveP12Options): Promise<P12Config> => {
  if (p12Base64) {
    return {
      p12: decodeBase64(p12Base64),
      passphrase: passphrase ?? "",
    };
  }

  if (!loadDevCertificate) {
    throw new Error(
      "SIGNING_P12_BASE64 is not set: the local signing transport has no certificate",
    );
  }

  return {
    p12: await loadDevCertificate(),
    passphrase: passphrase ?? "",
  };
};
