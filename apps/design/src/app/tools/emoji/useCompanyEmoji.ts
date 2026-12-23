// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useBackgroundFateAction } from "@graffiti/client/fate/useFateAction.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useCallback, useMemo } from "react";
import { useFateClient, useLiveView, useRequest } from "react-fate";

import type { CustomEmoji } from "../../client/emoji/EmojiPicker.tsx";
import type { EmojiSummary } from "../../records.ts";
import { EmojiCatalogView, EmojiUsesView, emojiCatalogRequest } from "./views.ts";

/**
 * Company emoji for Graffiti's emoji picker: `custom` goes straight into its `custom` prop, in
 * the catalog's order (newest first; hidden ones left out, even for admins). `byShortcode`
 * turns a pick (`:party-cloud:`) back into the emoji, and `recordPick` counts it towards the
 * emoji's uses. Suspends until the catalog loads.
 */
export function useCompanyEmoji() {
  const fate = useFateClient();
  const { emojiCatalog: ref } = useRequest(emojiCatalogRequest);
  const catalog = useLiveView(EmojiCatalogView, ref ?? undefined);
  const entries = catalog?.entries;

  const { custom, byShortcode } = useMemo(() => {
    const shown = (entries ?? []).filter((entry) => !entry.hidden);
    const map = new Map<string, EmojiSummary>();
    for (const entry of shown) {
      map.set(`:${entry.name}:`, entry);
      for (const alias of entry.aliases) {
        map.set(`:${alias}:`, entry);
      }
    }
    return {
      custom: shown.map((entry): CustomEmoji => ({
        shortcode: `:${entry.name}:`,
        label: entry.name.replaceAll(/[-_]/g, " "),
        aliases: entry.aliases,
        src: entry.src,
        stillSrc: entry.stillSrc,
      })),
      byShortcode: map,
    };
  }, [entries]);

  const used = useBackgroundFateAction(fate.actions.emoji.used.with(EmojiUsesView));
  const recordPick = useCallback(
    (shortcode: string) => {
      const entry = byShortcode.get(shortcode);
      if (entry) {
        used({ input: { id: entry.id, kind: "pick" } });
      }
    },
    [byShortcode, used],
  );

  return { custom, byShortcode, recordPick };
}
