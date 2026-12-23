/*
 * The request's CSP nonce on the server: made per request, and kept by the reader
 * `@graffiti/server/csp/server` installs, so code rendering in the Worker (`pageNonce` in
 * `./nonce.ts`) can read it. Holds no DOM code, so the server imports it without the browser's.
 */

/** A request's nonce: 16 random bytes, base64. Set it as `secureHeadersNonce` before `next()`. */
export function createNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}

let serverNonceReader: (() => string | undefined) | undefined;

/** Called once by `@graffiti/server/csp/server`, which keeps each request's nonce. */
export function setServerNonceReader(read: () => string | undefined): void {
  serverNonceReader = read;
}

/** The nonce of the request rendering now, from the reader the server installed, if any. */
export function readServerNonce(): string | undefined {
  return serverNonceReader?.();
}
