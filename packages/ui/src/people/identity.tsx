import type { Request } from "@nkzw/fate";
import { createContext, use } from "react";
import type { ReactNode } from "react";

/**
 * Someone an app names: what their avatar and name draw. Each app turns its own data into this
 * (Graffiti's `Person` records, Bastion's sign-ins), and `IdentityProvider` says where their page
 * is and what their hover card shows.
 */
export interface IdentityPerson {
  /**
   * Their id in the app: whatever its records know them by, which their hover card is keyed on. Null for
   * someone the app has no record of, like an outside sender, who gets their name as plain text with no link
   * or card.
   */
  id: string | null;
  /**
   * The username their page's address uses (`~handle`), which `personHref` builds their link
   * from, and which every app knows who's online by. Leave it out for someone with no page, whose name draws with
   * no link or online dot.
   */
  handle?: string | null | undefined;
  name: string;
  /**
   * Their photo's URL for an avatar `pixels` wide, or the URL itself, or null for their initials.
   * A photo that fails to load falls back to initials too, and isn't asked for again in this tab.
   */
  photo?: string | ((pixels: number) => string | null) | null | undefined;
  /** The color they picked (`#rrggbb`), which their initials take; one from their name without it. */
  color?:
    | string
    | null
    | undefined /** Their email, the tip on their name where the app gives people no hover card. */;
  email?: string | null | undefined;
}

/** A team an app names: what its mark and name draw. */
export interface IdentityTeam {
  /** Its id in the app, which its page's address and hover card know it by. */
  id: string;
  name: string;
  /** Its uploaded icon's URL; its initials (or `icon`) without one. */
  photo?: string | null | undefined;
  /** A glyph it picked, drawn `pixels` wide in place of its initials. */
  icon?: ((pixels: number) => ReactNode) | undefined;
  /** The color its glyph names for itself, used in place of the team's own. */
  iconColor?: string | null | undefined;
  /** Its color (`#rrggbb`), which its mark is tinted with; neutral without one. */
  color?: string | null | undefined;
}

/** A hover card: what it draws, and the fate request it reads, started on hover intent. */
export interface IdentityCard {
  card: ReactNode;
  request?: Request | undefined;
}

/**
 * Where an app's people and teams lead: their pages and their hover cards. Leave a part out and
 * names of that kind draw as plain text (no page) or without a card.
 */
export interface IdentityApp {
  /** Their page's address, from their `handle`. */
  personHref?: ((handle: string) => string) | undefined;
  /** `handle` is their page's (`IdentityPerson.handle`), where they have one. */
  personCard?:
    | ((person: { id: string; name: string; handle?: string | null | undefined }) => IdentityCard)
    | undefined;
  teamHref?: ((id: string) => string) | undefined;
  teamCard?: ((team: { id: string; name: string }) => IdentityCard) | undefined;
}

const IdentityContext = createContext<IdentityApp>({});

/**
 * Says where the app's people and teams lead, for every name, avatar and mark under it. Put it
 * around the app once, with a value that stays the same object across renders.
 */
export function IdentityProvider({ app, children }: { app: IdentityApp; children: ReactNode }) {
  return <IdentityContext value={app}>{children}</IdentityContext>;
}

export function useIdentity(): IdentityApp {
  return use(IdentityContext);
}

/** The first word of someone's name, for copy that talks about them: "Namey" for "Namey McFakerson". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** "VoidZero" → "VZ", "Workers Builds & Automation" → "WB", "Artifacts" → "Ar". */
export function teamInitials(name: string): string {
  const words = name.split(/[\s&/,+-]+/).filter((word) => /[a-z0-9]/i.test(word));
  const [first = name, second] = words;
  if (second) {
    return (first.charAt(0) + second.charAt(0)).toUpperCase();
  }
  const capitals = first.match(/[A-Z0-9]/g) ?? [];
  if (capitals.length >= 2) {
    return capitals.slice(0, 2).join("");
  }
  return first.charAt(0).toUpperCase() + first.charAt(1).toLowerCase();
}

/** The photo URL for an avatar `pixels` wide. */
export function personPhotoSrc(person: IdentityPerson, pixels: number): string | null {
  const { photo } = person;
  return typeof photo === "function" ? photo(pixels) : (photo ?? null);
}
