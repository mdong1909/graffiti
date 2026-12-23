import { MONTH_NAMES, dateRangeText, dateText, weekdayLabel } from "@graffiti/shared/time/time.ts";
import type { RegionFormats } from "@graffiti/shared/time/time.ts";
import { z } from "zod";

import { newsItemId, slugify } from "./item.ts";
import type { WrapUpSection } from "./wrapUp.ts";

/*
 * Blog series in News: the blog's weeks (Birthday Week, Security Week), each a burst of posts
 * tagged with the week's name, shown as one thing rather than dozens of rows. Found from the
 * tags, so nobody keeps a list: a tag ending in "Week" counts, its posts are split into editions
 * where they pause for more than a few days, and an edition needs a handful of posts, which
 * leaves out a stray post tagged weeks later. Admins adjust what's found with `news.series`.
 * Plain data and functions, for the server and the browser alike.
 */

const DAY_MS = 24 * 60 * 60_000;

/** A gap between posts longer than this starts another edition. */
const GAP_DAYS = 4;
/** Fewer posts than this together isn't a week, only posts that share a tag. */
const MIN_POSTS = 5;
/** An edition longer than this isn't a week: a tag used all year round. */
const MAX_SPAN_DAYS = 14;
/** How long after a week's last post its wrap-up may come. */
const WRAP_UP_WITHIN_DAYS = 14;
/** How long a week stays on the homepage and atop /news after its last post. */
export const FEATURE_DAYS = 5;

/** A blog post as series are found from: from one of the blog's feeds, or its archive. */
export type SeriesPost = {
  slug: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  /** Milliseconds. */
  publishedAt: number;
  /** The blog's tags on it; empty when only its page was read, which gives none. */
  tags: ReadonlyArray<string>;
  /** What it lists, when it's a week's wrap-up (`wrapUp.ts`) and has been read. */
  wrapUp: ReadonlyArray<WrapUpSection> | null;
};

/** A post as a series shows it. */
export type SeriesPostData = {
  slug: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: number;
};

export type SeriesDay = {
  /** `YYYY-MM-DD`, UTC. */
  date: string;
  theme: string | null;
  /** Lead launch first: the day's first post in the wrap-up, or else its first post. */
  posts: Array<SeriesPostData>;
};

export type NewsSeriesData = {
  /**
   * `birthday-week-2026`: its tag and year as a slug, with its month when another edition has it.
   * An admin's `name` never changes it, so a renamed series keeps its address.
   */
  id: string;
  name: string;
  /** The blog's tag its posts carry, or a merged tag's main one. */
  tag: string;
  /** `YYYY-MM-DD` of its first and last post, UTC. */
  from: string;
  to: string;
  /** Still running: no wrap-up yet, and its last day hasn't passed. */
  live: boolean;
  /** While it runs, which of `plannedDays` is today (UTC), or the last one that has started. */
  today: number | null;
  /** Kept on the homepage and atop /news by an admin until they unpin it. */
  pinned: boolean;
  /** Every post, the wrap-up included. */
  postCount: number;
  wrapUp: SeriesPostData | null;
  days: Array<SeriesDay>;
  /**
   * The week's days, ones still ahead included while it runs: the days with posts, days an
   * admin gave a theme, and the weekdays through Friday of the week it started.
   */
  plannedDays: Array<string>;
  /** Posts from outside the week's days, like one the day the wrap-up came out. */
  more: Array<SeriesPostData>;
};

// ---------------------------------------------------------------------------------------------
// The setting

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Write dates as YYYY-MM-DD.");
const TAG = z.string().trim().min(1).max(80);

export const seriesEntrySchema = z
  .object({
    /** A blog tag. One not ending in "Week" is a series because of this entry. */
    tag: TAG,
    /** Tags whose posts count as `tag`'s, for a week tagged two ways. */
    also: z.array(TAG).max(10).optional(),
    /** The edition this entry is about, by the year it started; every edition when left out. */
    year: z.number().int().min(2010).max(2100).optional(),
    name: z.string().trim().min(1).max(80).optional(),
    hidden: z.boolean().optional(),
    pinned: z.boolean().optional(),
    /** A theme for each day, by date, to show while the week runs, ahead of its wrap-up. */
    themes: z
      .array(z.object({ date: DATE, theme: z.string().trim().min(1).max(120) }).strict())
      .max(14)
      .optional(),
  })
  .strict();

export type SeriesEntry = z.infer<typeof seriesEntrySchema>;

export const seriesSettingSchema = z.array(seriesEntrySchema).max(50);

const key = (tag: string) => tag.trim().toLowerCase();

/** What's wrong with a `news.series` value the schema accepts, or null. */
export function seriesSettingProblem(entries: ReadonlyArray<SeriesEntry>): string | null {
  const editions = new Map<string, string>();
  const merged = new Map<string, string>();
  for (const entry of entries) {
    const edition = `${key(entry.tag)}:${entry.year ?? "every"}`;
    const listed = editions.get(edition);
    if (listed !== undefined) {
      return `${listed}${entry.year ? ` ${entry.year}` : ""} is listed twice.`;
    }
    editions.set(edition, entry.tag);
    if (entry.hidden && entry.pinned) {
      return `${entry.tag} can’t be both hidden and pinned.`;
    }
    for (const tag of entry.also ?? []) {
      if (key(tag) === key(entry.tag)) {
        return `${entry.tag} can’t be merged into itself.`;
      }
      const into = merged.get(key(tag));
      if (into !== undefined && into !== key(entry.tag)) {
        return `${tag} is merged into two tags.`;
      }
      merged.set(key(tag), key(entry.tag));
    }
  }
  for (const entry of entries) {
    if (merged.has(key(entry.tag))) {
      return `${entry.tag} is merged into another tag, so it can’t have an entry of its own.`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Finding series

/** `YYYY-MM-DD` of a time, UTC. */
export function dateOf(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}

function dayStart(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

const WEEK_TAG = /\bWeek(?: \d{4})?$/;

/** The tags series are found under: every tag ending in "Week" (or "Week 2026"), and those admins add. */
export function isSeriesTag(tag: string, entries: ReadonlyArray<SeriesEntry>): boolean {
  const wanted = key(tag);
  return (
    WEEK_TAG.test(tag.trim()) ||
    entries.some(
      (entry) => key(entry.tag) === wanted || (entry.also ?? []).some((t) => key(t) === wanted),
    )
  );
}

const WRAP_UP_WORDS = /wrap[- ]?up|everything we (?:launched|announced)|\brecap\b|\bin review\b/i;

/** Whether a post's title reads as a week's wrap-up. It has to name a week, so "Code Review at scale" isn't one. */
export function isWrapUpTitle(title: string): boolean {
  return /\bWeek\b/.test(title) && WRAP_UP_WORDS.test(title);
}

/** The week a wrap-up's title names: "Everything we launched during Birthday Week 2026" is Birthday Week. */
export function weekInTitle(title: string): string | null {
  return /\b((?:[A-Z0-9][\w&’'-]*\s)+Week)\b/.exec(title)?.[1] ?? null;
}

function normalTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim();
}

function postData({ slug, title, summary, imageUrl, publishedAt }: SeriesPost): SeriesPostData {
  return { slug, title, summary, imageUrl, publishedAt };
}

type Edition = {
  tag: string;
  posts: Array<SeriesPost>;
  wrapUp: SeriesPost | null;
  /** Every post with the tag, for the ones between a week's last day and its wrap-up. */
  tagged: ReadonlyArray<SeriesPost>;
};

/** Splits one tag's posts where they pause, keeping the runs that make a week. */
function editionsOf(tag: string, posts: ReadonlyArray<SeriesPost>): Array<Edition> {
  const sorted = [...posts].sort((a, b) => a.publishedAt - b.publishedAt);
  const runs: Array<Array<SeriesPost>> = [];
  for (const post of sorted) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (run && last && post.publishedAt - last.publishedAt <= GAP_DAYS * DAY_MS) {
      run.push(post);
    } else {
      runs.push([post]);
    }
  }
  return runs.flatMap((run) => {
    const span = (run.at(-1)?.publishedAt ?? 0) - (run[0]?.publishedAt ?? 0);
    return run.length >= MIN_POSTS && span <= MAX_SPAN_DAYS * DAY_MS
      ? [{ tag, posts: run, wrapUp: null, tagged: sorted }]
      : [];
  });
}

const isWrapUp = (post: SeriesPost) => post.wrapUp !== null && isWrapUpTitle(post.title);

/** Finds a wrap-up's posts among `posts`, by the slug it links to or else by title. */
function resolver(posts: ReadonlyArray<SeriesPost>) {
  const bySlug = new Map(posts.map((post) => [post.slug, post]));
  const byTitle = new Map(posts.map((post) => [normalTitle(post.title), post]));
  return (entry: { slug: string | null; title: string }): SeriesPost | undefined =>
    (entry.slug ? bySlug.get(entry.slug) : undefined) ?? byTitle.get(normalTitle(entry.title));
}

function entriesOf(wrapUp: SeriesPost) {
  return (wrapUp.wrapUp ?? []).flatMap((section) => section.entries);
}

/** Weekdays from `from` through Friday of its week; none when it starts on a weekend. */
function weekdaysThroughFriday(from: string): Array<string> {
  const start = dayStart(from);
  const weekday = new Date(start).getUTCDay();
  if (weekday === 0 || weekday === 6) {
    return [];
  }
  return Array.from({ length: 6 - weekday }, (_, index) => dateOf(start + index * DAY_MS));
}

function entryFor(
  tag: string,
  year: number,
  entries: ReadonlyArray<SeriesEntry>,
): SeriesEntry | undefined {
  return (
    entries.find((entry) => key(entry.tag) === key(tag) && entry.year === year) ??
    entries.find((entry) => key(entry.tag) === key(tag) && entry.year === undefined)
  );
}

/** One edition as a series: its days, lead launches, themes, and whether it's running. */
function buildSeries(
  edition: Edition,
  all: ReadonlyArray<SeriesPost>,
  entries: ReadonlyArray<SeriesEntry>,
  now: number,
): Omit<NewsSeriesData, "id"> & { hidden: boolean; plainName: string } {
  const { wrapUp } = edition;
  const launches = edition.posts.filter((post) => post !== wrapUp);
  const first = Math.min(...edition.posts.map((post) => post.publishedAt));

  // The wrap-up's rows, matched to the edition's posts first, then to any post from around then.
  const listed = new Map<SeriesPost, { order: number; date: string | null }>();
  if (wrapUp) {
    const own = resolver(launches);
    const nearby = resolver(
      all.filter(
        (post) =>
          post !== wrapUp &&
          post.publishedAt >= first - 7 * DAY_MS &&
          post.publishedAt <= wrapUp.publishedAt,
      ),
    );
    let order = 0;
    for (const section of wrapUp.wrapUp ?? []) {
      for (const row of section.entries) {
        const post = own(row) ?? nearby(row);
        if (post && !listed.has(post)) {
          listed.set(post, { order: order++, date: section.date });
          if (!launches.includes(post)) {
            launches.push(post);
          }
        }
      }
    }
  }

  const year = new Date(first).getUTCFullYear();
  const entry = entryFor(edition.tag, year, entries);
  const themes = new Map((entry?.themes ?? []).map(({ date, theme }) => [date, theme]));
  const sections = (wrapUp?.wrapUp ?? []).filter((section) => section.date !== null);
  const dates = sections.length
    ? sections.flatMap((section) => (section.date ? [section.date] : []))
    : launches.map((post) => dateOf(post.publishedAt));
  const dayDates = [...new Set(dates)].sort();

  const byDay = new Map<string, Array<SeriesPost>>(dayDates.map((date) => [date, []]));
  const more: Array<SeriesPost> = [];
  for (const post of launches) {
    const date = listed.get(post)?.date ?? dateOf(post.publishedAt);
    (byDay.get(date) ?? more).push(post);
  }
  const rank = (post: SeriesPost) => listed.get(post)?.order ?? Infinity;
  const ordered = (posts: Array<SeriesPost>) =>
    posts
      .sort((a, b) => rank(a) - rank(b) || a.publishedAt - b.publishedAt)
      .map((post) => postData(post));
  const sectionTheme = new Map(sections.map((section) => [section.date, section.theme]));
  // A wrap-up's day whose posts aren't in the archive yet is left out until they are.
  const days = dayDates.flatMap((date) => {
    const dayPosts = byDay.get(date) ?? [];
    return dayPosts.length
      ? [
          {
            date,
            theme: themes.get(date) ?? sectionTheme.get(date) ?? null,
            posts: ordered(dayPosts),
          },
        ]
      : [];
  });

  const posts = wrapUp ? [...launches, wrapUp] : launches;
  const times = posts.map((post) => post.publishedAt);
  const from = dateOf(Math.min(...times));
  const to = dateOf(Math.max(...times));
  const today = dateOf(now);
  const running = !wrapUp && now - first < 7 * DAY_MS;
  const plannedDays = [
    ...new Set([
      ...dayDates,
      ...[...themes.keys()].filter(
        (date) =>
          dayStart(date) >= dayStart(from) - 7 * DAY_MS && dayStart(date) <= first + 21 * DAY_MS,
      ),
      ...(running ? weekdaysThroughFriday(from) : []),
    ]),
  ].sort();
  const last = plannedDays.at(-1) ?? to;
  const live = !wrapUp && today >= from && today <= last;
  const tag = edition.tag;
  const plainName = /\d{4}$/.test(tag) ? tag : `${tag} ${year}`;
  return {
    name: entry?.name ?? plainName,
    plainName,
    tag,
    from,
    to,
    live,
    today: live ? Math.max(0, plannedDays.filter((date) => date <= today).length - 1) : null,
    pinned: entry?.pinned ?? false,
    hidden: entry?.hidden ?? false,
    postCount: posts.length,
    wrapUp: wrapUp ? postData(wrapUp) : null,
    days,
    plannedDays,
    more: ordered(more),
  };
}

/**
 * Every series in `posts`, newest first, leaving out those an admin hid. `posts` are tagged
 * posts from the blog's feeds, wrap-ups, and the archive's posts a wrap-up may list, which is
 * how a week older than the feeds reach is filled in.
 */
export function detectSeries(
  posts: ReadonlyArray<SeriesPost>,
  entries: ReadonlyArray<SeriesEntry>,
  now: number,
): Array<NewsSeriesData> {
  const mainTag = new Map<string, string>();
  for (const entry of entries) {
    mainTag.set(key(entry.tag), entry.tag.trim());
    for (const tag of entry.also ?? []) {
      mainTag.set(key(tag), entry.tag.trim());
    }
  }
  const byTag = new Map<string, { tag: string; posts: Set<SeriesPost> }>();
  for (const post of posts) {
    for (const raw of post.tags) {
      if (!isSeriesTag(raw, entries)) {
        continue;
      }
      const tag = mainTag.get(key(raw)) ?? raw.trim();
      const group = byTag.get(key(tag)) ?? { tag, posts: new Set() };
      group.posts.add(post);
      byTag.set(key(tag), group);
    }
  }
  const editions = [...byTag.values()].flatMap((group) => editionsOf(group.tag, [...group.posts]));

  // Each wrap-up goes with the edition it's part of, shares a tag with, or lists posts from.
  const wrapUps = posts.filter(isWrapUp).sort((a, b) => a.publishedAt - b.publishedAt);
  const used = new Set<SeriesPost>();
  for (const edition of editions) {
    const start = edition.posts[0]?.publishedAt ?? 0;
    const end = edition.posts.at(-1)?.publishedAt ?? 0;
    const inRange = (post: SeriesPost) =>
      !used.has(post) &&
      post.publishedAt >= start &&
      post.publishedAt <= end + WRAP_UP_WITHIN_DAYS * DAY_MS;
    const find = resolver(edition.posts);
    const wrapUp =
      [...edition.posts].reverse().find((post) => isWrapUp(post) && !used.has(post)) ??
      wrapUps.find(
        (post) =>
          inRange(post) &&
          (post.tags.some((tag) => key(mainTag.get(key(tag)) ?? tag) === key(edition.tag)) ||
            entriesOf(post).filter((row) => find(row)).length >= 2),
      );
    if (wrapUp) {
      used.add(wrapUp);
      edition.wrapUp = wrapUp;
      for (const post of edition.tagged) {
        if (post.publishedAt > end && post.publishedAt <= wrapUp.publishedAt) {
          edition.posts.push(post);
        }
      }
      if (!edition.posts.includes(wrapUp)) {
        edition.posts.push(wrapUp);
      }
    }
  }

  // A wrap-up from before the feeds reach is a week of its own, from the posts it lists.
  for (const wrapUp of wrapUps) {
    const tag = weekInTitle(wrapUp.title);
    if (used.has(wrapUp) || !tag) {
      continue;
    }
    const find = resolver(
      posts.filter(
        (post) =>
          post !== wrapUp &&
          post.publishedAt <= wrapUp.publishedAt &&
          post.publishedAt >= wrapUp.publishedAt - (MAX_SPAN_DAYS + WRAP_UP_WITHIN_DAYS) * DAY_MS,
      ),
    );
    const listed = [...new Set(entriesOf(wrapUp).flatMap((row) => find(row) ?? []))];
    if (listed.length >= MIN_POSTS) {
      editions.push({
        tag: mainTag.get(key(tag)) ?? tag,
        posts: [...listed, wrapUp],
        wrapUp,
        tagged: [],
      });
    }
  }

  const built = editions
    .map((edition) => buildSeries(edition, posts, entries, now))
    .sort((a, b) => a.from.localeCompare(b.from));
  const taken = new Set<string>();
  const names = new Set<string>();
  const series: Array<NewsSeriesData> = [];
  for (const { hidden, plainName, ...one } of built) {
    // The id comes from the tag and year, never a name an admin gave it, so renaming a series
    // keeps its address. The earliest edition keeps the plain id, so one found later never
    // changes it. The month tells editions apart in the id and the name, built once on the server
    // for everyone, in English, and UTC like `from`.
    const month = MONTH_NAMES[Number(one.from.slice(5, 7)) - 1] ?? "";
    let id = slugify(plainName);
    let name = one.name;
    if (taken.has(id)) {
      id = slugify(`${plainName} ${month.slice(0, 3)}`);
    }
    if (names.has(name)) {
      name = `${one.name} (${month})`;
    }
    taken.add(id);
    names.add(one.name);
    if (!hidden) {
      series.push({ ...one, id, name });
    }
  }
  return series.reverse();
}

/**
 * The week the homepage and /news lead with: one an admin pinned, else one running, else one that
 * ended in the last few days; the newest of them.
 */
export function featuredSeries(
  series: ReadonlyArray<NewsSeriesData>,
  now: number,
): NewsSeriesData | null {
  const recent = (one: NewsSeriesData) => now - dayStart(one.to) < (FEATURE_DAYS + 1) * DAY_MS;
  return (
    series.find((one) => one.pinned) ??
    series.find((one) => one.live) ??
    series.find((one) => recent(one)) ??
    null
  );
}

/** The posts of a week's days so far, for "36 posts so far". */
export function launchCount(series: NewsSeriesData): number {
  return series.days.reduce((sum, day) => sum + day.posts.length, 0);
}

/** Whether a page address's last part could be a series' id. */
export function isSeriesId(id: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length <= 90;
}

/** A series' id from what someone pastes: the id, or its Graffiti URL. */
export function parseSeriesReference(input: string): string | null {
  const path = URL.canParse(input) ? new URL(input).pathname : input.trim();
  const id = /^\/?(?:news\/series\/)?([^/]+)\/?$/.exec(path)?.[1] ?? "";
  return isSeriesId(id) ? id : null;
}

/** A series page's path. */
export function seriesPath(id: string): string {
  return `/news/series/${id}`;
}

/** The ids of a series' posts as News items (`blog/<slug>`), for leaving them out of lists it stands in for. */
export function seriesItemIds(series: NewsSeriesData): Set<string> {
  const posts = [...series.days.flatMap((day) => day.posts), ...series.more];
  if (series.wrapUp) {
    posts.push(series.wrapUp);
  }
  return new Set(posts.map((post) => newsItemId("blog", post.slug)));
}

/**
 * The posts a series shows as pictures: today's first few while it runs (or its latest day's,
 * before today's are out), and afterward each day's lead launch.
 */
export function seriesTiles(series: NewsSeriesData, count = 3): Array<SeriesPostData> {
  if (series.today !== null) {
    const date = series.plannedDays[series.today];
    const day = series.days.filter((one) => one.date <= (date ?? "")).at(-1) ?? series.days.at(-1);
    return day?.posts.slice(0, count) ?? [];
  }
  return series.days.slice(0, count).flatMap((day) => day.posts.slice(0, 1));
}

/**
 * A day (`YYYY-MM-DD`) in words, the reader's way: its weekday ("Mon"), or with `long`, the
 * weekday and date ("Monday, September 28"). Read as UTC so it's the same day wherever it's read.
 */
export function formatSeriesDay(date: string, region: RegionFormats, long = false): string {
  const at = Date.parse(`${date}T12:00:00Z`);
  const clock = { timeZone: "UTC", region };
  return long ? dateText(at, clock, { weekday: "long", month: "long" }) : weekdayLabel(at, clock);
}

/**
 * A series' dates, "Sep 28–Oct 5", or with `long` "September 28–October 5, 2026", read as
 * UTC like `formatSeriesDay`.
 */
export function formatSeriesDates(
  series: NewsSeriesData,
  region: RegionFormats,
  long = false,
): string {
  return dateRangeText(
    Date.parse(`${series.from}T12:00:00Z`),
    Date.parse(`${series.to}T12:00:00Z`),
    { timeZone: "UTC", region },
    long ? { month: "long", year: true } : {},
  );
}
