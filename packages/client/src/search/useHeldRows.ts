import { useState } from "react";
import type { FocusEvent, PointerEvent } from "react";

/**
 * Search results that stay put while someone is about to pick one. What the browser finds shows at once and
 * the server's results come later, above it, so they could push a row down just as it's pressed.
 * While the pointer or the keyboard is in the list (`listProps`, or `holdForKeys` for a box that
 * keeps focus while its rows are highlighted), new rows go below; once it leaves, or something
 * else is searched for, everything is ranked again. `rankedKey` changes only with the ranking.
 */
export function useHeldRows<Row extends { key: string }>(ranked: Array<Row>, search: string) {
  const [hold, setHold] = useState<{ search: string; by: "keys" | "list" } | null>(null);
  const [shown, setShown] = useState("");
  const [rankedKey, setRankedKey] = useState("");
  const held = hold?.search === search;

  const places = new Map(shown.split("\n").map((key, place) => [key, place]));
  const placeOf = ({ key }: Row) => places.get(key) ?? places.size;
  const rows = held ? ranked.toSorted((a, b) => placeOf(a) - placeOf(b)) : ranked;
  const showing = rows.map(({ key }) => key).join("\n");
  if (showing !== shown) {
    setShown(showing);
  }
  // Nothing was there to keep still, so the first rows to come are ranked even while held.
  if ((!held || shown === "") && showing !== rankedKey) {
    setRankedKey(showing);
  }

  const letGo = () => setHold((now) => (now?.by === "list" ? null : now));
  return {
    rows,
    rankedKey,
    holdForKeys: () => setHold({ search, by: "keys" }),
    listProps: {
      // Not on entering: a list that opens under a resting pointer isn't being aimed at.
      onPointerMove: (event: PointerEvent) => {
        if (!held && (event.movementX !== 0 || event.movementY !== 0)) {
          setHold({ search, by: "list" });
        }
      },
      onPointerLeave: letGo,
      onFocus: () => setHold({ search, by: "list" }),
      onBlur: (event: FocusEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          letGo();
        }
      },
    },
  };
}
