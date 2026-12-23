/**
 * When Graffiti's first-run flow starts by itself, decided alike by the server, which draws its
 * cover into the first HTML so a newcomer never sees the homepage first, and by the browser.
 */

/**
 * Off: the first-run flow starts by itself for everyone new. Turned on, it starts only when the
 * address has `?tour` (`/?tour`, `/?tour=1`), whether or not it was seen, so people can use the
 * site while a change to it is tested. Take the tour in the account menu works either way.
 */
export const TOUR_REQUIRES_PARAM = false;

/**
 * Graffiti's tours, each seen once per account: `home` is the first-run welcome and the homepage
 * tour, `profile` the tour of your own profile.
 */
export const TOUR_IDS = ["home", "profile"] as const;
export type TourId = (typeof TOUR_IDS)[number];

/**
 * One-time hints, each dismissed for good per account: `sidebar` points at the sidebar's
 * Customize, `homepage` at Customize homepage, for people whose tour didn't show them, and
 * `profile` at the header's avatar, for people who haven't opened their profile or its tour.
 */
export const HINT_IDS = ["sidebar", "homepage", "profile"] as const;
export type HintId = (typeof HINT_IDS)[number];

/** The hints that point at a Customize control (`CustomizeHint`). */
export type CustomizeHintId = Exclude<HintId, "profile">;

/**
 * When the hints shipped, in ms since the epoch. Anyone who finished the tour before then saw
 * it before steps marked their hints seen, so they count as having seen them.
 */
export const HINTS_SINCE = Date.UTC(2026, 11, 13);

/** The start of `day` (YYYY-MM-DD, UTC), in ms since the epoch: Show the tour again's setting. */
export function tourAgainFrom(day: string): number {
  return Date.parse(day);
}

/**
 * When someone saw the homepage's welcome and tour, or null when that was before the day admins
 * set in Show the tour again (`firstRun.tourAgain`, empty for none), so the flow opens once more
 * and seeing it marks it seen after that day.
 */
export function tourSeenSince(seenAt: number | null, tourAgain: string): number | null {
  return seenAt !== null && tourAgain !== "" && seenAt < tourAgainFrom(tourAgain) ? null : seenAt;
}

/**
 * The query parameter that reopens the flow at a stage when a page loads, for coming back from
 * a sign-in on another site (GitHub) partway through connecting.
 */
export const FIRST_RUN_PARAM = "first-run";

/** The first-run stages that cover the whole window. */
export const FIRST_RUN_SCREENS = ["welcome", "expectations", "connect"] as const;
export type FirstRunScreen = (typeof FIRST_RUN_SCREENS)[number];

/** The full-window screen an address opens (`?first-run=connect`), if it names one. */
export function firstRunScreenParam(search: URLSearchParams): FirstRunScreen | null {
  const value = search.get(FIRST_RUN_PARAM);
  return FIRST_RUN_SCREENS.find((screen) => screen === value) ?? null;
}

/** The query parameter that starts the first-run flow while `TOUR_REQUIRES_PARAM` is on. */
export const TOUR_PARAM = "tour";

/**
 * Whether to start the first-run flow by itself: only for someone signed in who hasn't seen it,
 * on the homepage. A deep link (a profile, a wiki page) never starts it. While `requireParam`
 * is on, only an address with `?tour` starts it, seen or not.
 */
export function shouldAutoStart({
  signedIn,
  seen,
  path,
  tourParam = false,
  requireParam = TOUR_REQUIRES_PARAM,
}: {
  signedIn: boolean;
  /** `undefined` while it's still loading. */
  seen: boolean | undefined;
  path: string;
  /** Whether the address has `?tour`. */
  tourParam?: boolean;
  requireParam?: boolean;
}): boolean {
  if (!signedIn || seen === undefined || !isHomePath(path)) {
    return false;
  }
  return requireParam ? tourParam : !seen;
}

/** Whether `path` is the homepage, the only page the flow starts on and the tour plays over. */
export function isHomePath(path: string): boolean {
  return path === "/" || path === "";
}
