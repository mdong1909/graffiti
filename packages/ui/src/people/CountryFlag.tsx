import { countryName } from "@graffiti/shared/format/format.js";
import { flagHeight } from "@graffiti/shared/overlapStack.ts";
import { MapPinIcon } from "@phosphor-icons/react";

import type { OverlapStackItem } from "../OverlapStack.tsx";

import classes from "./CountryFlag.module.css";

/**
 * Every flag's address, by ISO 3166 code. They're files, never inlined, so a page loads only the
 * flags it shows. They're country-flag-icons 1.6.20's 3:2 drawings as published (MIT, `flags/LICENSE`).
 */
const FLAGS = new Map(
  Object.entries(
    import.meta.glob<string>("./flags/*.svg", {
      query: "?url&no-inline",
      import: "default",
      eager: true,
    }),
  ).map(([path, url]) => [path.slice("./flags/".length, -".svg".length), url]),
);

/**
 * A country's flag, 16px wide like the icons beside it, or `size` wide. It's as tall as a flag is,
 * two thirds of that, with a thin edge that keeps a white one whole on a white page. Give it
 * `named` where the country isn't written beside it, so a screen reader says which it is. Without
 * a country, or one with no flag here, it's a map pin.
 *
 * ```tsx
 * <CountryFlag code="JP" named />
 * ```
 */
export function CountryFlag({
  code,
  size = 16,
  named = false,
}: {
  /** The ISO 3166 code: "JP". */
  code: string | null;
  /** How wide, in pixels. */
  size?: number | undefined;
  /** Reads the country's name aloud, for a flag with no name beside it. */
  named?: boolean | undefined;
}) {
  const src = code ? FLAGS.get(code) : undefined;
  if (!code || !src) {
    return <MapPinIcon size={size} style={{ flexShrink: 0 }} />;
  }
  return (
    <img
      src={src}
      alt={named ? countryName(code) : ""}
      width={size}
      height={flagHeight(size)}
      className={classes.flag}
      draggable={false}
    />
  );
}

/** A country as an item of an `OverlapStack` `of` `flags`. */
export function flagStackItem(code: string, size = 16): OverlapStackItem {
  return {
    key: code,
    name: countryName(code),
    mark: <CountryFlag code={code} size={size} named />,
  };
}
