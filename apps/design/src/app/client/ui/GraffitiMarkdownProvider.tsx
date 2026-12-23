import { MarkdownProvider } from "@graffiti/ui/markdown/MarkdownProvider";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { graffitiHref } from "../../shared/links.ts";
import { shortcodePicker } from "../editor/emoji.tsx";
import { GRAFFITI_IMAGES } from "../editor/images.ts";
import { REFERENCE_PICKERS } from "../editor/mentions.tsx";
import { pasteLink } from "../editor/pasteLink.ts";
import { useUnavailableServices } from "../services/useUnavailableServices.ts";
import { ISLANDS } from "./islands.tsx";

/**
 * Graffiti's defaults for every `Markdown` and editor on the page: its islands (`islands.tsx`),
 * links pointed at Graffiti's pages (`graffitiHref`), references on `@`, emoji and icons on `:`,
 * images stored on Graffiti, and pasted links made into previews. Mounted once in the root layout,
 * inside the fate client the emoji picker reads. None of these modules loads TipTap, so the
 * editor stays lazy.
 */
export function GraffitiMarkdownProvider({ children }: { children: ReactNode }) {
  const fate = useFateClient();
  const unavailable = useUnavailableServices();
  const pickers = useMemo(
    () => [...REFERENCE_PICKERS, shortcodePicker(fate, { unavailable })],
    [fate, unavailable],
  );
  return (
    <MarkdownProvider
      islands={ISLANDS}
      rewriteHref={graffitiHref}
      pickers={pickers}
      images={GRAFFITI_IMAGES}
      pasteLink={pasteOwnLink}
    >
      {children}
    </MarkdownProvider>
  );
}

function pasteOwnLink(url: string) {
  return pasteLink(url, window.location.origin);
}
