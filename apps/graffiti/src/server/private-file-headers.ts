/**
 * For every file or image that took a session or a link to open. Nothing may keep a copy, neither a shared cache nor the
 * browser: the file would open again after its reader signed out, or through the old link of a signer who was replaced.
 * `no-cache` with an `ETag` is not enough, since the browser's Back button shows the kept copy without asking.
 */
export const PRIVATE_FILE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;
