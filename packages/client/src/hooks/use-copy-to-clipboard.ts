import { logger } from "@graffiti/shared/utils/logger.ts";
import { useState } from "react";

export type CopiedValue = string | null;
export type CopyFn = (_text: CopyValue, _blobType?: string) => Promise<boolean>;

type CopyValue = Promise<string> | string;

/**
 * Handle copying values to the clipboard using `writeText`.
 *
 * Works in all browsers except Safari for async values.
 */
const handleWriteTextCopy = async (value: CopyValue) => {
  await navigator.clipboard.writeText(await value);
};

/**
 * Handle copying values to the clipboard using the ClipboardItem API.
 *
 * Works in all browsers except FireFox.
 *
 * https://caniuse.com/mdn-api_clipboarditem
 */
const handleClipboardApiCopy = async (value: CopyValue, blobType = "text/plain") => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ [blobType]: value })]);
  } catch {
    // Fallback attempt.
    await handleWriteTextCopy(value);
  }
};

export function useCopyToClipboard(): [CopiedValue, CopyFn] {
  const [copiedText, setCopiedText] = useState<CopiedValue>(null);

  const copy: CopyFn = async (text, blobType = "text/plain") => {
    if (!navigator?.clipboard) {
      logger.warn("Clipboard not supported");
      return false;
    }

    const isClipboardApiSupported =
      typeof ClipboardItem !== "undefined" && typeof navigator.clipboard.write === "function";

    // Try to save to clipboard then save it in the state if worked
    try {
      if (isClipboardApiSupported) {
        await handleClipboardApiCopy(text, blobType);
      } else {
        await handleWriteTextCopy(text);
      }

      setCopiedText(await text);
      return true;
    } catch (error) {
      logger.warn({ err: error }, "Copy failed");
      setCopiedText(null);
      return false;
    }
  };

  return [copiedText, copy];
}
