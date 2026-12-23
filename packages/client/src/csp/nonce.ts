/*
 * The page's CSP nonce, for code that renders an inline `<style>` or `<script>` itself (Mantine's
 * style tags, React's `<style href precedence>`). Void stamps the nonce on what it renders; this is
 * for everything else. Isomorphic: the server reads the request's nonce through the reader
 * `@graffiti/server/csp/server` installs (`./requestNonce.ts`), and the browser reads the nonce the
 * document loaded with.
 */

import { readServerNonce } from "@graffiti/shared/csp/requestNonce.ts";

/**
 * The nonce to put on an inline `<style>` or `<script>`, or `undefined` when the page has none.
 *
 * In the browser it's the request's nonce as Void stamped it on the document's scripts, read
 * from the element's `nonce` property, as React reads it to hydrate: browsers blank the attribute
 * once the page loads. Styles don't count: without a request nonce, Void gives its dev CSS a
 * random one of its own, which the server never saw. A navigation inside the app keeps the
 * document, so it keeps the nonce, whatever later requests were sent.
 */
export function pageNonce(): string | undefined {
  if (typeof document === "undefined") {
    return readServerNonce() || undefined;
  }
  return (
    document.querySelector<HTMLElement>("script[nonce], meta[property=csp-nonce]")?.nonce ||
    undefined
  );
}
