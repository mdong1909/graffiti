import { z } from "zod";

import { listText } from "../../format/format.js";
import { deviceTimeZone } from "../../time/time.ts";

/**
 * The banner admins put across the top of every page (a `site.banner` setting, edited on the admin
 * page): its schema, the links it may carry, when it shows, and the cookie that remembers closing
 * one. Shared by the setting, the server render and the browser. Every app built on the packages
 * gets the setting (`defineSettings`) and the shell draws it; the app only says where its links
 * may go (`siteBannerLinks`).
 */

export const BANNER_TONES = ["info", "warning", "danger"] as const;

export type BannerTone = (typeof BANNER_TONES)[number];

export const BANNER_MESSAGE_MAX = 200;
export const BANNER_LINK_LABEL_MAX = 40;

/**
 * A banner as the setting stores it. A type, not an interface, so it's a `JsonValue` like every
 * other setting's value.
 */
export type AdminBanner = {
  /** One line of text, where `[label](href)` links are the only Markdown. */
  message: string;
  tone: BannerTone;
  /** A link after the message, like "Read more". */
  link: { label: string; href: string } | null;
  /** When it starts showing (an ISO time), or null for immediately. */
  startsAt: string | null;
  /** When it stops showing, or null for until it's changed. */
  endsAt: string | null;
  /**
   * Whether people can close it. Closing hides this message for them until it changes. False is
   * Persistent, for a serious issue: no one can dismiss it, on any page or in the desktop apps'
   * menu bar, it's always in the menu bar, and it always reads as the danger tone.
   */
  dismissible: boolean;
  /**
   * Whether the desktop apps mark their menu bar icon while it's live and show it in their popover.
   * Always true for a persistent banner. Stored banners from before it read as false.
   */
  menuBar: boolean;
};

/** One piece of a banner message: plain text, or a link. */
export type BannerSegment = { text: string; href?: undefined } | { text: string; href: string };

/** Where an app's banner links may go, besides its own paths (`siteBannerLinks`). */
export interface SiteBannerLinks {
  /** The app's name, as error messages say it: "Start a Graffiti link with a single /." */
  app: string;
  /** Whether a link may go to `host`, an `https:` URL's hostname. */
  allowsHost: (host: string) => boolean;
  /** The hosts `allowsHost` takes, in words: ["company domains", "known services"]. */
  allowedHosts: ReadonlyArray<string>;
}

/** An app's banner rules: its link check, message parser, and the setting's schema. */
export interface SiteBannerRules {
  /** The app's name, or null for an app that gave no links, whose banners link to its own pages. */
  app: string | null;
  /**
   * What's wrong with a banner link, or null: one of the app's paths (`/wiki/123`), or an `https:`
   * URL on a host the app allows, so a banner can't send everyone to a look-alike site or run
   * script.
   */
  hrefProblem: (href: string) => string | null;
  /**
   * A message as text and links. Markdown links (`[label](href)`) are the only markup; anything
   * else, `*stars*` and HTML included, stays as typed. A link whose URL isn't allowed stays as its
   * Markdown, so a value that got past the schema still can't link anywhere.
   */
  parseMessage: (message: string) => Array<BannerSegment>;
  /** The setting's value: a banner, or null for none. */
  settingSchema: z.ZodType<AdminBanner | null>;
}

const LINK = /\[([^[\]\n]+)\]\(([^()\s]+)\)/gu;

const instant = z.iso.datetime({ message: "Use a time like 2026-12-24T17:00:00Z." });

/**
 * Where an app's banner links may go besides its own paths, which it passes to `defineApp` and
 * `defineSettings` (`{ banner }`). An app that passes none links only to its own pages.
 */
export function siteBannerLinks(links: SiteBannerLinks): SiteBannerLinks {
  return links;
}

/** The banner rules for an app whose links go where `links` says, or only to its own pages. */
export function siteBannerRules(links?: SiteBannerLinks): SiteBannerRules {
  const app = links?.app ?? null;
  const allowsHost = links?.allowsHost ?? (() => false);
  // "Graffiti " before "link" and "path", or nothing for an app that gave no links.
  const named = app ? `${app} ` : "";
  const hrefProblem = (href: string): string | null => {
    if (href !== href.trim() || /[\s\\]/u.test(href)) {
      return "Links can’t contain spaces or backslashes.";
    }
    if (href.startsWith("/")) {
      return href.startsWith("//") ? `Start a ${named}link with a single /.` : null;
    }
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return `Links are a ${named}path like /search, or a full https:// URL.`;
    }
    if (url.protocol !== "https:") {
      return "Links must use https://.";
    }
    if (url.username || url.password || url.port) {
      return "Links can’t include a username, password, or port.";
    }
    return allowsHost(url.hostname) ? null : `Links can only go to ${allowedText(links, "or")}.`;
  };

  const parseMessage = (message: string): Array<BannerSegment> => {
    const segments: Array<BannerSegment> = [];
    let text = "";
    let at = 0;
    for (const match of message.matchAll(LINK)) {
      const [whole, label, href] = match;
      if (label === undefined || href === undefined || hrefProblem(href) !== null) {
        continue;
      }
      text += message.slice(at, match.index);
      if (text) {
        segments.push({ text });
        text = "";
      }
      segments.push({ text: label, href });
      at = match.index + whole.length;
    }
    text += message.slice(at);
    if (text) {
      segments.push({ text });
    }
    return segments;
  };

  const linkIssue = (href: string, context: z.RefinementCtx) => {
    const problem = hrefProblem(href);
    if (problem) {
      context.addIssue({ code: "custom", message: problem });
    }
  };

  const schema = z
    .strictObject({
      message: z
        .string()
        .trim()
        .min(1, "Write a message.")
        .max(BANNER_MESSAGE_MAX, `Keep the message under ${BANNER_MESSAGE_MAX} characters.`)
        .refine((message) => !/[\r\n]/u.test(message), "Keep the message on one line.")
        .superRefine((message, context) => {
          // The first link in the message whose URL isn't allowed.
          for (const match of message.matchAll(LINK)) {
            if (match[2] !== undefined && hrefProblem(match[2]) !== null) {
              linkIssue(match[2], context);
              return;
            }
          }
        }),
      tone: z.enum(BANNER_TONES),
      link: z
        .strictObject({
          label: z
            .string()
            .trim()
            .min(1, "Name the link.")
            .max(BANNER_LINK_LABEL_MAX, `Keep the link under ${BANNER_LINK_LABEL_MAX} characters.`),
          href: z.string().superRefine(linkIssue),
        })
        .nullable(),
      startsAt: instant.nullable(),
      endsAt: instant.nullable(),
      dismissible: z.boolean(),
      // Absent from banners stored before it, which read as not in the menu bar.
      menuBar: z.boolean().default(false),
    })
    .refine(
      (banner) =>
        banner.startsAt === null ||
        banner.endsAt === null ||
        Date.parse(banner.endsAt) > Date.parse(banner.startsAt),
      { message: "End time must be after start time." },
    )
    // A persistent banner is always in the menu bar, including one stored before `menuBar`, and
    // always the strongest tone, as the approved announcements sketch draws it.
    .transform((banner) => ({
      ...banner,
      tone: banner.dismissible ? banner.tone : "danger",
      menuBar: banner.menuBar || !banner.dismissible,
    }));

  return { app, hrefProblem, parseMessage, settingSchema: schema.nullable() };
}

/** Where `links` lets a banner link to, in words: "Graffiti, company domains, and known services". */
export function allowedText(links: SiteBannerLinks | undefined, join: "and" | "or"): string {
  return listText([links?.app ?? "this app", ...(links?.allowedHosts ?? [])], join);
}

/**
 * Names a banner's message, tone and link, so closing one hides it until any of them change, and
 * editing only its times, Persistent, or Show in the menu bar doesn't bring it back for people who
 * closed it. FNV-1a, which is plenty
 * to tell one admin's message from the next.
 */
export function bannerId(banner: AdminBanner): string {
  const text = [
    banner.tone,
    banner.message,
    banner.link?.label ?? "",
    banner.link?.href ?? "",
  ].join("\n");
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01_00_01_93);
  }
  return (hash >>> 0).toString(36);
}

/** Whether the banner is between its start and end at `now`. */
export function bannerLive(banner: AdminBanner, now: number): boolean {
  return (
    (banner.startsAt === null || now >= Date.parse(banner.startsAt)) &&
    (banner.endsAt === null || now < Date.parse(banner.endsAt))
  );
}

/** Whether to show `banner` at `now` to someone who last closed the banner `dismissed`. */
export function bannerShown(
  banner: AdminBanner | null,
  { now, dismissed }: { now: number; dismissed: string | null },
): banner is AdminBanner {
  if (!banner || !bannerLive(banner, now)) {
    return false;
  }
  return !(banner.dismissible && dismissed === bannerId(banner));
}

/** The next time after `now` the banner starts or ends, or null when it won't change by itself. */
export function nextBannerChange(
  banner: Pick<AdminBanner, "startsAt" | "endsAt"> | null,
  now: number,
): number | null {
  if (!banner) {
    return null;
  }
  const times = [banner.startsAt, banner.endsAt].flatMap((time) => {
    const at = time === null ? null : Date.parse(time);
    return at !== null && at > now ? [at] : [];
  });
  return times.length > 0 ? Math.min(...times) : null;
}

/**
 * The id of the banner someone closed last, from the cookie `name` the app keeps it in, so the
 * server leaves it out of the page; null without one.
 */
export function readDismissedBanner(cookieHeader: string | null, name: string): string | null {
  for (const part of cookieHeader?.split(";") ?? []) {
    const [key, value] = part.trim().split("=");
    if (key === name && value && /^[0-9a-z]{1,13}$/u.test(value)) {
      return value;
    }
  }
  return null;
}

/** The `document.cookie` assignment that remembers closing `id` in the cookie `name` for a year. */
export function dismissedBannerCookie(name: string, id: string): string {
  return `${name}=${id}; path=/; max-age=31536000; samesite=lax`;
}

/** A new banner, as the editor starts one. */
export const NEW_BANNER: AdminBanner = {
  message: "",
  tone: "info",
  link: null,
  startsAt: null,
  endsAt: null,
  dismissible: true,
  menuBar: false,
};

/**
 * What's wrong with saving `banner` at `now` beyond its schema, or null. An end already past would
 * save a banner no one sees.
 */
export function bannerEditProblem(banner: AdminBanner | null, now: number): string | null {
  return banner?.endsAt && Date.parse(banner.endsAt) <= now ? "Choose an end in the future." : null;
}

/**
 * How long the change lasts: until a minute after the banner ends, so the setting goes back to no
 * banner by itself and the event log records it, after every page has already hidden it. Null for
 * a banner with no end.
 */
export function bannerLastsMs(banner: AdminBanner | null, now: number): number | null {
  if (!banner?.endsAt) {
    return null;
  }
  return Math.max(Date.parse(banner.endsAt) - now, 0) + 60_000;
}

/** An ISO time as a `datetime-local` input's value, in the browser's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) {
    return "";
  }
  const date = new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

/** A `datetime-local` input's value as an ISO time, or null when it's empty or incomplete. */
export function fromLocalInput(value: string): string | null {
  const ms = value ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** The browser's time zone, for the times' labels. */
export function localZone(): string {
  return deviceTimeZone();
}
