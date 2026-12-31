import { z } from "zod";

// The part of the Browser Run binding this app uses, declared here as `images.ts` does for Images. A Void platform only
// allows these one-shot actions, not a session to drive.
type BrowserBinding = {
  quickAction: (
    action: "content",
    options: {
      url: string;
      gotoOptions: { waitUntil: "load"; timeout: number };
      waitForSelector: { selector: string; timeout: number };
      actionTimeout: number;
      cacheTTL: number;
    },
  ) => Promise<Response>;
};

let browserBinding: BrowserBinding | undefined;

/** The app hands over `env.BROWSER`, so packages never import `void/*`. */
export const setBrowserBinding = (binding: BrowserBinding | undefined) => {
  browserBinding = binding;
};

export const hasBrowser = () => browserBinding !== undefined;

type OpenPageOptions = {
  url: string;
  /** The page is finished once this is in it. */
  selector: string;
  /** How long it may take to be. */
  timeoutMs: number;
};

export type OpenPage = (options: OpenPageOptions) => Promise<string>;

const LOAD_TIMEOUT_MS = 30_000;

/** Opens a page in a browser on Cloudflare, runs its JavaScript, and gives its HTML once it's finished. */
export const openPage: OpenPage = async ({ url, selector, timeoutMs }) => {
  if (!browserBinding) {
    throw new Error("The browser binding is not set. Call setBrowserBinding() first.");
  }

  const response = await browserBinding.quickAction("content", {
    url,
    gotoOptions: {
      waitUntil: "load",
      timeout: LOAD_TIMEOUT_MS,
    },
    waitForSelector: {
      selector,
      timeout: timeoutMs,
    },
    actionTimeout: LOAD_TIMEOUT_MS + timeoutMs,
    // What it gives back may be private.
    cacheTTL: 0,
  });

  if (!response.ok) {
    // Without the body, which can name the address and the token in it.
    throw new Error(`The browser answered ${response.status}`);
  }

  return ZContentSchema.parse(await response.json()).result;
};

const ZContentSchema = z.object({
  result: z.string(),
});
