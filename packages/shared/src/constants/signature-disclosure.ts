/**
 * Every version of the signature disclosure someone may have agreed to, the newest last. The signing history keeps the
 * version, so changing the text needs a new one here, and none is ever removed.
 */
export const SIGNATURE_DISCLOSURE_VERSIONS = ["2026-12-25"] as const;

export type SignatureDisclosureVersion = (typeof SIGNATURE_DISCLOSURE_VERSIONS)[number];

export const SIGNATURE_DISCLOSURE_VERSION: SignatureDisclosureVersion = "2026-12-25";
