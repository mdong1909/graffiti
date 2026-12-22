import { useNonce } from "@void/react";

/**
 * The per-request CSP nonce, for components that render a `<style>`, `<script>` or other element
 * the CSP gates by nonce.
 */
export const useCspNonce = (): string | undefined => useNonce();
