import { followsEnd, isBarDrag, longScroll } from "@graffiti/shared/long-list/index.ts";
import type {
  ListLayout,
  ListPart,
  ListRange,
  LongListRows,
  SeenRow,
} from "@graffiti/shared/long-list/index.ts";

import { scrollParent } from "../scrollParent.ts";
import { claimScroll, untilReaderMoves } from "../settling.ts";
import { copiedRows } from "./copyRows.ts";
import { ListEnds } from "./ends.ts";
import type { ListEnd, LoadRows } from "./ends.ts";
import { whenIdle } from "./idle.ts";
import { LongListNodes } from "./nodes.ts";
import type { DrawnBox } from "./nodes.ts";
import { leaveAt, leftAt } from "./places.ts";
import { keyAt } from "./view.ts";
import type { LongListView } from "./view.ts";

/** Where a row goes on screen: at its top, its middle, or the least scrolling that shows it. */
export type RowAlign = "start" | "center" | "nearest";

/** The rows on screen, `from` up to `to`, and those drawn around them. */
interface RowsInView {
  readonly from: number;
  readonly to: number;
  /** The drawn ones: what to have loaded, since scrolling shows them next. */
  readonly near: { readonly from: number; readonly to: number };
}

/** What the page wants told and done as the list moves. */
export interface LongListEvents {
  readonly follow: boolean;
  /**
   * A list of up to this many rows draws the rest while the browser is idle, so the browser's own
   * find, printing and select-all work in it as in any list.
   */
  readonly wholeUpTo: number;
  /** How much of the top of the screen the list's own headings cover, when it's the page that scrolls. */
  readonly covered: number;
  readonly onView: ((view: RowsInView) => void) | undefined;
  readonly onFollowing: ((following: boolean) => void) | undefined;
  readonly loadBefore: LoadRows | null | undefined;
  readonly loadAfter: LoadRows | null | undefined;
  readonly rowText: ((index: number) => string) | undefined;
  /** The IDs the address names. */
  readonly targets: ReadonlyArray<string>;
}

/** How the list has React draw. */
interface LongListDraw<Row> {
  readonly draw: (view: LongListView<Row>) => void;
  /** Runs a draw at once (`flushSync`), so rows are on the page before the frame that shows them. */
  readonly now: (draw: () => void) => void;
  /** Told how the last load at an end went. */
  readonly loaded: (end: ListEnd, failed: boolean) => void;
}

/** Where some text came up: in the row with `key`, the `nth` time from 0. */
export interface RowMatch {
  readonly key: string;
  readonly nth: number;
}

/** A row or a group's heading, and where it should be, in pixels from the top of the scroller. */
interface HeldPart {
  readonly row: number | null;
  readonly group: number | null;
  readonly y: number;
}

/** How far past the screen rows are drawn, and the least of that there may be left, in pixels. */
interface RowMargin {
  readonly draw: number;
  readonly keep: number;
}

/** A row to bring on screen, which stays put while rows around it are drawn and measured. */
interface SoughtRow {
  readonly key: string;
  readonly align: RowAlign;
  /** Whether it's held until the reader scrolls, as a link's target is while the page settles. */
  readonly until: "drawn" | "reader";
  /** Where it was on screen, for one someone goes back to. */
  readonly y?: number | undefined;
}

/** How many rows more each idle moment draws at each end. */
const IDLE_ROWS = 20;
/** How many screens from an end the next page of rows loads. */
const LOAD_SCREENS = 1.5;
/**
 * How long without a scroll event counts as rest, in milliseconds, for scrolling a browser doesn't
 * say the end of: Firefox leaves `scrollend` out for some wheels.
 */
const REST_MS = 200;
/**
 * How long a wheel's turn or a touch may take to scroll anything. A busy browser needs far longer
 * than a frame, and Firefox drops the turn if the list writes the scroll position before then.
 */
const START_MS = 1000;
/** Rounds of drawing and measuring before a change that never settles is left as it is. */
const MAX_ROUNDS = 10;

/** How long a row that's linked to, or come back to, is held while the page settles around it. */
const HOLD_MS = 5000;
/** What starts a scroll, before the browser has scrolled anything. */
const SCROLL_STARTS = ["wheel", "touchstart"] as const;
/** What ends a touch. One that hasn't scrolled anything by then was a tap. */
const TOUCH_ENDS = ["touchend", "touchcancel"] as const;

/** What a list's place is kept by, for coming back to it: its page, and its name on the page. */
interface ListMemory {
  readonly page: string;
  readonly name: string;
}

/**
 * The part of a long list that works on the page itself: it measures what's drawn, keeps what's
 * being read in place, and decides what to draw next. `useLongList` gives it each render's view
 * and draws the views it asks for.
 *
 * Rows sit in normal flow between gaps. When something above the screen turns out taller than it
 * was guessed, the gap above what's drawn gives up as much in the same frame (`#slack`), and the
 * scroll position isn't touched: writing to it stops a flick on iOS. Once scrolling rests, the two
 * are put right together, which moves nothing on screen.
 */
export class LongListController<Row> {
  /** Null for a list that always opens at its top, as a picker's does. */
  readonly #memory: ListMemory | null;
  #view: LongListView<Row>;
  #parts: ReadonlyArray<ListPart> = [];
  #events: LongListEvents;
  #draw: LongListDraw<Row> | null = null;

  readonly nodes = new LongListNodes();
  readonly #ends = new ListEnds((end, failed) => {
    this.#draw?.loaded(end, failed);
    if (!failed) {
      this.#load();
    }
  });
  #scroller: HTMLElement | null = null;
  readonly #keepers = new Map<string, number>();

  /** What's drawn, top to bottom, where it last sat on screen. */
  #boxes: ReadonlyArray<DrawnBox> = [];
  /** Whether something moved since `#boxes` was read. Reading makes the browser lay the page out. */
  #stale = false;
  /** How far the list's top is above the scroller's. */
  #above = 0;
  /** How much taller the gaps above what's drawn are than the rows they stand for. */
  #slack = 0;
  #viewport = 0;
  #held: HeldPart | null = null;
  #sought: SoughtRow | null = null;
  #focus: string | null = null;
  #focused: SeenRow | null = null;
  #following: boolean;
  /** Whether the reader just reached the very end, which rows measured on the way may move. */
  #reachedEnd = false;
  /** Whether a finger, a wheel, or momentum is moving the list now. */
  #scrolling = false;
  /** The scroll position the list last saw or set. */
  #at = 0;
  #direction = 0;
  #rounds = 0;
  /** Whether the browser is about to paint, so what's drawn has to be on the page before it does. */
  #painting = false;
  #stopIdle: (() => void) | null = null;
  #restTimer: number | undefined;
  /** Whether a wheel turned or a finger came down, and nothing has scrolled yet. */
  #starting = false;
  /** What the address names, and whether that row is still to turn up. */
  #address = "";
  #awaiting = false;
  /** Stops listening for the reader to take over from what's awaited or held. */
  #stopHolding: (() => void) | null = null;
  /** Lets the page put its own scroll position back again. */
  #unclaim: (() => void) | null = null;
  #seen: RowsInView | null = null;
  #found: {
    readonly query: string;
    readonly rows: LongListRows<Row>;
    readonly matches: ReadonlyArray<RowMatch>;
  } | null = null;

  constructor(memory: ListMemory | null, view: LongListView<Row>, events: LongListEvents) {
    this.#memory = memory;
    this.#view = view;
    this.#events = events;
    this.#following = events.follow;
    const place = memory === null ? null : leftAt(memory.page, memory.name);
    if (place !== null) {
      this.#sought = { key: place.key, align: "start", until: "reader", y: place.y };
      this.#following = false;
      // Where someone was matters more than the row the address named when they first came.
      this.#address = events.targets.join(" ");
    }
  }

  /** Starts listening, once the list is on the page. */
  attach(draw: LongListDraw<Row>): () => void {
    const { container } = this.nodes;
    if (container === null) {
      return () => {};
    }
    this.#draw = draw;
    const scroller = scrollParent(container);
    this.#scroller = scroller;
    this.#at = scroller.scrollTop;
    const ended = new AbortController();
    const { signal } = ended;
    const isPage = scroller === document.documentElement;
    const target = isPage ? document : scroller;
    target.addEventListener("scroll", () => this.#beforePaint(() => this.#onScroll()), {
      signal,
      passive: true,
    });
    target.addEventListener(
      "scrollend",
      () => {
        // The end of the scroll before, when another has started.
        if (!this.#starting) {
          this.#beforePaint(() => this.#onRest());
        }
      },
      { signal },
    );
    for (const type of SCROLL_STARTS) {
      // The scroll it starts hasn't happened yet, and Firefox drops it if the list scrolls first.
      target.addEventListener(
        type,
        () => {
          this.#starting = true;
          this.#stir(START_MS);
        },
        { signal, passive: true, capture: true },
      );
    }
    for (const type of TOUCH_ENDS) {
      target.addEventListener(
        type,
        () => {
          if (this.#starting) {
            this.#starting = false;
            this.#stir(REST_MS);
          }
        },
        { signal, passive: true, capture: true },
      );
    }
    container.addEventListener("copy", (event) => this.#onCopy(event), { signal });
    container.addEventListener("focusin", () => this.#noteFocus(), { signal });
    container.addEventListener("focusout", () => this.#noteBlur(), { signal });
    // What's above the list in the page counts too: a section that loads late moves the list down.
    const page = isPage ? document.body : scroller.firstElementChild;
    const resized = new ResizeObserver(() => {
      // To a fraction of a pixel, which `scrollHeight` leaves out.
      const before = page?.getBoundingClientRect().height;
      this.#rounds = 0;
      this.#beforePaint(() => this.#settle());
      if (page !== null && page.getBoundingClientRect().height !== before) {
        // The list just resized the page itself. Told of that now, the browser would report a
        // loop as an error; from the next frame it's no news.
        resized.unobserve(page);
        requestAnimationFrame(() => {
          if (!signal.aborted) {
            resized.observe(page);
          }
        });
      }
    });
    if (isPage) {
      // The page's own element is as tall as what it holds. Its window is what it scrolls in.
      window.addEventListener("resize", () => this.#beforePaint(() => this.#settle()), { signal });
    } else {
      resized.observe(scroller);
    }
    if (page !== null) {
      resized.observe(page);
    }
    this.nodes.observe(resized);
    if (this.#sought?.until === "reader") {
      this.#claim();
      this.#holdUntilReader(HOLD_MS);
    } else if (this.#awaiting) {
      this.#holdUntilReader();
    }
    this.#settle();
    return () => {
      ended.abort();
      this.#stopHolding?.();
      this.#unclaim?.();
      this.#unclaim = null;
      resized.disconnect();
      this.nodes.observe(null);
      window.clearTimeout(this.#restTimer);
      this.#stopIdle?.();
      this.#stopIdle = null;
      this.#ends.changed();
      this.#draw = null;
    };
  }

  /** Takes in what was just drawn, before the browser paints it. */
  commit(view: LongListView<Row>, parts: ReadonlyArray<ListPart>, events: LongListEvents): void {
    const before = this.#view;
    const drawn = view !== before || parts !== this.#parts;
    this.#view = view;
    this.#parts = parts;
    this.#events = events;
    const changed =
      view.content.rows !== before.content.rows || view.content.groups !== before.content.groups;
    if (changed) {
      this.#rounds = 0;
      this.#ends.changed();
      // What was the end isn't any more, so nothing takes the reader on to the new one.
      this.#reachedEnd = false;
      this.#holdStayed(before, view);
      this.#claim();
    }
    const sought = this.#seekTarget(changed);
    if ((drawn || sought) && this.#draw !== null) {
      // Nothing is drawn at once from in here, where React is finishing a draw already.
      const painting = this.#painting;
      this.#painting = false;
      this.#settle();
      this.#painting = painting;
    }
  }

  /** Runs what the browser calls just before it paints. Rows drawn then are on the page at once. */
  #beforePaint(run: () => void): void {
    this.#painting = true;
    run();
    this.#painting = false;
  }

  /** Keeps a row drawn after it leaves the screen, until the returned function runs. */
  keep(key: string): () => void {
    this.#keepers.set(key, (this.#keepers.get(key) ?? 0) + 1);
    return () => {
      const left = (this.#keepers.get(key) ?? 1) - 1;
      if (left === 0) {
        this.#keepers.delete(key);
      } else {
        this.#keepers.set(key, left);
      }
    };
  }

  /** Whether the list has a row, drawn or not. */
  has(key: string): boolean {
    return this.#indexOf(key) >= 0;
  }

  /** Brings a row on screen. Says whether the list has it. */
  scrollTo(key: string, align: RowAlign = "nearest"): boolean {
    if (this.#indexOf(key) < 0) {
      return false;
    }
    this.#letGo();
    this.#sought = { key, align, until: "drawn" };
    this.#scrolling = false;
    this.#setFollowing(false);
    this.#rounds = 0;
    this.#settle();
    return true;
  }

  /** Brings a row on screen and gives it the focus: its first control, or the row. */
  focus(key: string): boolean {
    this.#focus = key;
    return this.scrollTo(key);
  }

  /**
   * Every place `query` comes up in the text of the rows it has, ignoring case, in order: a row's
   * key, and which of the matches in it. None in a list whose rows have no text. It's the same
   * array until the rows change, so asking again costs nothing.
   */
  find(query: string): ReadonlyArray<RowMatch> {
    const { rows } = this.#view.content;
    if (this.#found?.query !== query || this.#found.rows !== rows) {
      this.#found = { query, rows, matches: this.#lookFor(query) };
    }
    return this.#found.matches;
  }

  #lookFor(query: string): ReadonlyArray<RowMatch> {
    const { rowText } = this.#events;
    const wanted = query.toLowerCase();
    const { content } = this.#view;
    const matches: Array<RowMatch> = [];
    for (let index = 0; rowText && wanted !== "" && index < content.rows.length; index += 1) {
      const text = rowText(index).toLowerCase();
      let nth = 0;
      for (
        let at = text.indexOf(wanted);
        at !== -1;
        at = text.indexOf(wanted, at + wanted.length)
      ) {
        const key = keyAt(content, index);
        if (key !== null) {
          matches.push({ key, nth });
        }
        nth += 1;
      }
    }
    return matches;
  }

  /** Goes to the end, and follows it when the list does. */
  toEnd(): void {
    this.#letGo();
    this.#held = null;
    this.#scrolling = false;
    this.#setFollowing(true);
    this.#rounds = 0;
    this.#show(this.#rangeAt(this.#view.layout.total - this.#viewport));
    this.#settle();
  }

  /** The key of the first row on screen; null when none is drawn there. */
  firstKey(): string | null {
    return (
      this.#boxes.find(({ key, bottom }) => key !== null && bottom > this.#inset())?.key ?? null
    );
  }

  /** Tries the page of rows that failed to load again. */
  retry(end: ListEnd): void {
    this.#ends.retry(end);
    this.#load();
  }

  /**
   * Seeks the row the address names, once per address, whenever it turns up, unless someone has
   * started reading by then. Says whether it did.
   */
  #seekTarget(changed: boolean): boolean {
    const { targets } = this.#events;
    const address = targets.join(" ");
    const isNew = address !== this.#address;
    if (isNew) {
      this.#letGo();
      this.#address = address;
      this.#awaiting = address !== "";
      if (this.#awaiting) {
        this.#holdUntilReader();
      }
    }
    if (!this.#awaiting || !(isNew || changed)) {
      return false;
    }
    const key = targets.find((id) => this.#indexOf(id) >= 0);
    if (key === undefined) {
      return false;
    }
    this.#letGo();
    this.#sought = { key, align: "center", until: "reader" };
    this.#holdUntilReader(HOLD_MS);
    this.#setFollowing(false);
    return true;
  }

  /** Holds or awaits a row until the reader takes over, or `ms` have passed. */
  #holdUntilReader(ms?: number): void {
    this.#stopHolding?.();
    this.#stopHolding = untilReaderMoves(() => this.#letGo(), ms);
  }

  /** Keeps the page from restoring its own scroll position, once the list has the row to go back to. */
  #claim(): void {
    const sought = this.#sought;
    if (
      this.#unclaim === null &&
      this.#scroller !== null &&
      sought?.y !== undefined &&
      this.has(sought.key)
    ) {
      this.#unclaim = claimScroll(this.#scroller);
    }
  }

  /** Whether it went to the row with an ID the address names, or someone has been reading since. */
  isDoneWith(target: string): boolean {
    return !this.#awaiting && this.#address.split(" ").includes(target);
  }

  /** Stops holding a row in place, or waiting for one. */
  #letGo(): void {
    this.#stopHolding?.();
    this.#stopHolding = null;
    this.#unclaim?.();
    this.#unclaim = null;
    this.#awaiting = false;
    this.#sought = null;
  }

  #indexOf(key: string): number {
    const { content } = this.#view;
    const near = this.#boxes.find((box) => box.key === key)?.row;
    if (near !== null && near !== undefined && keyAt(content, near) === key) {
      return near;
    }
    for (let index = 0; index < content.rows.length; index += 1) {
      if (keyAt(content, index) === key) {
        return index;
      }
    }
    return -1;
  }

  /** After the rows change: what to hold in place, and what happens to the focus. */
  #holdStayed(before: LongListView<Row>, after: LongListView<Row>): void {
    if (this.#above <= 0 && !this.#events.loadBefore) {
      // At the very top of a list, rows that arrive show, as in any list. History goes above.
      this.#slack = 0;
      this.#held = null;
    } else {
      this.#held = this.#stayedPart(before, after) ?? {
        row: 0,
        group: null,
        y: this.nodes.padding(after, this.#parts),
      };
    }
    const focused = this.#focused;
    if (focused !== null && !hasFocus() && indexOfKey(after, focused) < 0) {
      const next = Math.min(focused.index, after.content.rows.length - 1);
      this.#focus = keyAt(after.content, next);
    }
  }

  /**
   * The first thing on screen that's still in the list, a row or a heading, and where it was. With
   * nothing on screen left it's the nearest row that is, or else the heading they were under.
   */
  #stayedPart(before: LongListView<Row>, after: LongListView<Row>): HeldPart | null {
    const rows = new Map(after.stayed.rows.map(({ from, to }) => [from, to]));
    const groups = new Map(after.stayed.groups.map(({ from, to }) => [from, to]));
    // The heading that's stuck near the top of the screen while its rows are on it.
    const stuck = this.#boxes.findLast(
      (box) => box.group !== null && box.top <= this.nodes.headingStop(box.group),
    );
    const stop = this.nodes.headingStop(stuck?.group ?? null);
    let nearest: HeldPart | null = null;
    let away = Infinity;
    for (const box of this.#boxes) {
      if (box.group !== null) {
        const group = groups.get(box.group);
        const hadRows = (before.content.groups?.[box.group]?.rows ?? 0) > 0;
        const closed = group !== undefined && hadRows && after.content.groups?.[group]?.rows === 0;
        // One that's stuck isn't where its rows are, and stays put only as it closes over them.
        const y = box === stuck && closed ? stop : box.top;
        if (group !== undefined && y >= 0 && y < this.#viewport) {
          return { row: null, group, y };
        }
        if (group !== undefined && box === stuck && nearest === null) {
          nearest = { row: null, group, y: stop };
        }
        continue;
      }
      const row = box.row === null ? undefined : rows.get(box.row);
      if (row === undefined) {
        continue;
      }
      const part: HeldPart = { row, group: null, y: box.top };
      if (box.bottom > 0 && box.top < this.#viewport) {
        return part;
      }
      const distance = Math.max(-box.bottom, box.top - this.#viewport);
      if (distance < away) {
        nearest = part;
        away = distance;
      }
    }
    return nearest;
  }

  #onScroll(): void {
    this.#rounds = 0;
    const moved = this.#noticeScroll();
    if (moved === 0 || this.#boxes.length === 0) {
      return;
    }
    if (this.#sought?.until === "reader") {
      // Something else moved the page, as going back does while it fills in.
      this.#settle();
      return;
    }
    this.#sought = null;
    if (isBarDrag(moved, this.#viewport)) {
      const { layout } = this.#view;
      const rowsTop = longScroll(layout.total, this.#viewport).toRows(this.#above);
      this.#slack = this.#above - rowsTop;
      this.#held = this.#placedAt(rowsTop);
      if (!this.#show(this.#rangeAt(rowsTop))) {
        this.#settle();
      }
      return;
    }
    this.#holdTop();
    this.#tell();
    this.#ensure();
    this.#load();
  }

  /**
   * Takes in how far someone scrolled since the list last looked, and returns it. A browser
   * scrolls before it says so, and rows can arrive in between: taken for rows that moved, that
   * scroll would be undone.
   */
  #noticeScroll(): number {
    const scroller = this.#scroller;
    if (scroller?.clientHeight === 0) {
      this.#viewport = 0;
    }
    const moved = scroller === null ? 0 : scroller.scrollTop - this.#at;
    if (scroller === null || moved === 0 || this.#viewport === 0) {
      return 0;
    }
    this.#at += moved;
    this.#above += moved;
    this.#boxes = this.#boxes.map((box) => ({
      ...box,
      top: box.top - moved,
      bottom: box.bottom - moved,
    }));
    this.#direction = Math.sign(moved);
    this.#starting = false;
    this.#stir(REST_MS);
    const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    this.#reachedEnd = left <= 1;
    this.#setFollowing(followsEnd(left, moved));
    return moved;
  }

  /** Notes that someone is scrolling, until nothing has for `ms`. */
  #stir(ms: number): void {
    this.#scrolling = true;
    window.clearTimeout(this.#restTimer);
    this.#restTimer = window.setTimeout(() => this.#beforePaint(() => this.#onRest()), ms);
  }

  #onRest(): void {
    window.clearTimeout(this.#restTimer);
    this.#scrolling = false;
    this.#starting = false;
    this.#direction = 0;
    this.#rounds = 0;
    this.#settle();
    this.#reachedEnd = false;
    this.#leave();
  }

  /** How far into the list the top of the screen is: less than 0 while its top is on screen. */
  #readAbove(): number {
    return this.#screenTop() - this.nodes.top(this.#view, this.#parts);
  }

  #screenTop(): number {
    const scroller = this.#scroller;
    return scroller === null || scroller === document.documentElement
      ? 0
      : scroller.getBoundingClientRect().top + scroller.clientTop;
  }

  /**
   * Measures what's drawn, puts the row being read back where it was, and draws more where the
   * screen needs it. It runs before the browser paints, so none of it is seen.
   */
  #settle(): void {
    const scroller = this.#scroller;
    if (scroller === null) {
      return;
    }
    this.#sizeGaps();
    const wasHidden = this.#viewport === 0;
    this.#viewport = scroller.clientHeight;
    if (this.#viewport === 0) {
      // Hidden, with nothing to measure and its scroll position gone until it's shown again.
      return;
    }
    const { scrollTop: at } = scroller;
    if (wasHidden || (at < this.#at && scroller.scrollHeight - at - this.#viewport <= 1)) {
      // Nobody scrolled: the browser moved it as the list was shown, or got too short to reach so far.
      this.#at = at;
    }
    const moved = this.#noticeScroll();
    if (this.#held !== null) {
      this.#held = { ...this.#held, y: this.#held.y - moved };
    }
    if (this.#measure()) {
      this.#sizeGaps();
    }
    this.#read();
    if (this.#drawSought()) {
      return;
    }
    // Read together: a browser may move the scroll position as the gaps change size below.
    const above = this.#readAbove();
    const { scrollTop } = scroller;
    const { layout } = this.#view;

    const held = this.#holding();
    if (held !== null) {
      const box = this.#boxes.find((each) => each.row === held.row && each.group === held.group);
      this.#slack += held.y - (box?.top ?? partStart(layout, held) - (above - this.#slack));
    }
    const rowsTop = above - this.#slack;
    const right = longScroll(layout.total, this.#viewport).toScroll(rowsTop) - rowsTop;
    const wrong = right - this.#slack;
    // A row that's sought moves the scroll to it, whatever else is moving the page.
    const resting = !this.#scrolling || this.#sought !== null;
    this.#sizeGaps();
    if (Math.abs(wrong) >= 1 && (this.#following || resting || this.#slackShows(rowsTop))) {
      const wanted = scrollTop + wrong;
      this.#slack = right;
      this.#sizeGaps();
      this.#scrollTo(wanted);
      // Browsers round where they scroll to, and the gaps make up the difference.
      const off = scroller.scrollTop - wanted;
      if (Math.abs(off) < 1) {
        this.#slack += off;
        this.#sizeGaps();
      }
    }
    if (this.#following || this.#reachedEnd) {
      this.#scrollTo(scroller.scrollHeight);
    }
    this.#above = this.#readAbove();
    this.#read();
    if (this.#sought?.until === "drawn" && this.#covers(this.#sought.key)) {
      this.#sought = null;
    }
    this.#holdTop();
    this.#giveFocus();
    this.#tell();
    if (!this.#ensure() && !this.#dropKept()) {
      this.#load();
      this.#fill();
    }
  }

  /** Reads where everything drawn is and records its size. Says whether any was news. */
  #measure(): boolean {
    this.#boxes = this.nodes.read(this.#view, this.#parts, this.#screenTop());
    this.#stale = false;
    return this.nodes.record(this.#view, this.#boxes);
  }

  /** Reads where everything drawn is again, when something moved since. */
  #read(): void {
    if (this.#stale) {
      this.#boxes = this.nodes.read(this.#view, this.#parts, this.#screenTop());
      this.#stale = false;
    }
  }

  /** Sizes the gaps, which can't give up more than they have: the slack is what they took. */
  #sizeGaps(): void {
    const { taken, resized } = this.nodes.sizeGaps(
      this.#view,
      this.#parts,
      this.#slack,
      this.#viewport,
    );
    this.#slack = taken;
    this.#stale ||= resized;
  }

  /** Draws the rows around the one to bring on screen, when it isn't drawn. Says whether it did. */
  #drawSought(): boolean {
    const sought = this.#sought;
    if (sought === null || this.#boxes.some((box) => box.key === sought.key)) {
      return false;
    }
    const index = this.#indexOf(sought.key);
    this.#rounds += 1;
    return (
      index >= 0 &&
      this.#rounds <= MAX_ROUNDS &&
      this.#show(this.#rangeAt(this.#view.layout.rowStart(index) - this.#viewport / 2))
    );
  }

  /**
   * Whether the gaps can't hold the slack: there's too little above to take from, or the reader
   * has come as far up as the empty space it left.
   */
  #slackShows(rowsTop: number): boolean {
    const start = this.#drawnStart();
    return start + this.#slack < 0 || (this.#slack > 0 && start - rowsTop > 0);
  }

  /** Where the range that's drawn starts, in the list's own pixels: at a heading, or a row. */
  #drawnStart(): number {
    const { range, layout } = this.#view;
    return layout.headings !== null && layout.firstRow(range.groupFrom) === range.from
      ? layout.headingStart(range.groupFrom)
      : layout.rowStart(range.from);
  }

  #drawnEnd(): number {
    const { range, layout } = this.#view;
    return Math.max(
      range.to > range.from ? layout.rowEnd(range.to - 1) : 0,
      range.groupTo > range.groupFrom ? layout.headingEnd(range.groupTo - 1) : 0,
    );
  }

  /** The row to hold in place, and where. */
  #holding(): HeldPart | null {
    const sought = this.#sought;
    if (sought === null) {
      return this.#held;
    }
    const box = this.#boxes.find((each) => each.key === sought.key);
    if (box === undefined || box.row === null) {
      return this.#held;
    }
    const height = box.bottom - box.top;
    const inset = this.#inset() + this.#headingOver(box.row);
    const room = this.#viewport - inset;
    if (sought.y !== undefined) {
      return { row: box.row, group: null, y: sought.y };
    }
    if (sought.align === "center" && height < room) {
      return { row: box.row, group: null, y: inset + (room - height) / 2 };
    }
    if (sought.align === "nearest" && box.top >= inset && box.bottom <= this.#viewport) {
      return { row: box.row, group: null, y: box.top };
    }
    return {
      row: box.row,
      group: null,
      y:
        sought.align === "nearest" && box.bottom > this.#viewport && height < room
          ? this.#viewport - height
          : inset,
    };
  }

  /** How much of the top of the screen is covered: by the page, as its styles say, and the list. */
  #inset(): number {
    const scroller = this.#scroller;
    const padding =
      scroller === null ? 0 : Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop);
    return this.#events.covered + (Number.isNaN(padding) ? 0 : padding);
  }

  /** How tall the heading that sticks over `row` is. */
  #headingOver(row: number): number {
    const { layout } = this.#view;
    return layout.headings === null ? 0 : layout.headings.size(layout.groupOf(row));
  }

  #covers(key: string): boolean {
    const box = this.#boxes.find((each) => each.key === key);
    return box !== undefined && box.top < this.#viewport && box.bottom > 0;
  }

  /** Holds the first row on screen, or nothing while the list's top is on screen. */
  #holdTop(): void {
    if (this.#above <= 0 && !this.#events.loadBefore) {
      this.#held = null;
      return;
    }
    const box = this.#boxes.find(
      (each) => each.row !== null && each.bottom > 0 && each.top < this.#viewport,
    );
    // With nothing on screen drawn yet, it holds the row that will be.
    this.#held =
      box === undefined
        ? this.#placedAt(this.#rowsTop())
        : { row: box.row, group: null, y: box.top };
  }

  /** The row at the top of the screen with the list's pixel `rowsTop` there, drawn or not. */
  #placedAt(rowsTop: number): HeldPart {
    const { layout } = this.#view;
    const { from } = layout.within(Math.max(0, rowsTop), Math.max(0, rowsTop));
    return { row: from, group: null, y: layout.rowStart(from) - rowsTop };
  }

  #scrollTo(top: number): void {
    const scroller = this.#scroller;
    if (scroller !== null) {
      scroller.scrollTop = top;
      this.#at = scroller.scrollTop;
      this.#stale = true;
    }
  }

  #setFollowing(following: boolean): void {
    const next = following && this.#events.follow;
    if (next !== this.#following) {
      this.#following = next;
      this.#events.onFollowing?.(next);
    }
  }

  /** The rows to draw with the pixel `rowsTop` of the list at the top of the screen. */
  #rangeAt(rowsTop: number): ListRange {
    const { layout } = this.#view;
    const { above, below } = this.#margins();
    const top = rowsTop - above.draw;
    const bottom = rowsTop + this.#viewport + below.draw;
    return layout.within(Math.max(0, top), Math.min(layout.total, Math.max(1, bottom)));
  }

  /**
   * How far past the screen rows are drawn on each side, and how close the last of them may come
   * before more are. The two are near each other on the side someone's heading for, so a few rows
   * are drawn often and no one frame has many to draw.
   */
  #margins(): Record<"above" | "below", RowMargin> {
    const near = Math.max(300, Math.min(900, this.#viewport * 0.75));
    const side = (towards: number): RowMargin =>
      this.#direction === towards
        ? { draw: near * 1.5, keep: near }
        : { draw: near, keep: near / 4 };
    return { above: side(-1), below: side(1) };
  }

  /** Draws more when what's drawn comes close to running out. Says whether it did. */
  #ensure(): boolean {
    const { layout, range } = this.#view;
    const top = this.#rowsTop();
    const { above, below } = this.#margins();
    const enough =
      (this.#drawnStart() <= top - above.keep || (range.from === 0 && range.groupFrom === 0)) &&
      (this.#drawnEnd() >= top + this.#viewport + below.keep ||
        (range.to >= layout.rows.count &&
          (layout.headings === null || range.groupTo >= layout.headings.count)));
    if (enough || this.#viewport === 0) {
      return false;
    }
    this.#rounds += 1;
    return this.#rounds <= MAX_ROUNDS && this.#show(this.#rangeAt(top));
  }

  /** The list's own pixel at the top of the screen. */
  #rowsTop(): number {
    return this.#above - this.#slack;
  }

  /** Draws `range`, with the rows that have to stay. Says whether that's a change. */
  #show(range: ListRange): boolean {
    const view = this.#view;
    const { rows } = view.content;
    let { from, to } = range;
    if (rows.length <= this.#events.wholeUpTo && from <= view.range.to && to >= view.range.from) {
      from = Math.min(from, view.range.from);
      to = Math.max(to, view.range.to);
    }
    const kept = this.#toKeep().filter((row) => row.index < from || row.index >= to);
    const same =
      from === view.range.from &&
      to === view.range.to &&
      range.groupFrom === view.range.groupFrom &&
      range.groupTo === view.range.groupTo;
    if (same || this.#draw === null) {
      return false;
    }
    const groupFrom = Math.min(
      range.groupFrom,
      from < range.from ? view.range.groupFrom : Infinity,
    );
    const groupTo = Math.max(range.groupTo, to > range.to ? view.range.groupTo : 0);
    this.#drawView({ ...view, range: { from, to, groupFrom, groupTo }, kept });
    return true;
  }

  /** Stops drawing rows that were kept and needn't be any more. Says whether there were any. */
  #dropKept(): boolean {
    const view = this.#view;
    if (view.kept.length === 0 || this.#draw === null) {
      return false;
    }
    const keys = new Set(this.#toKeep().map((row) => row.key));
    const kept = view.kept.filter((row) => keys.has(row.key));
    if (kept.length === view.kept.length) {
      return false;
    }
    this.#drawView({ ...view, kept });
    return true;
  }

  #drawView(view: LongListView<Row>): void {
    const draw = this.#draw;
    if (this.#painting) {
      draw?.now(() => draw.draw(view));
    } else {
      draw?.draw(view);
    }
  }

  /**
   * Drawn rows that stay in the page wherever the list scrolls: any that asked to, the ends of a
   * selection, and the focused one, with a row on each side of it for Tab to go to.
   */
  #toKeep(): ReadonlyArray<SeenRow> {
    const kept = new Map<number, SeenRow>();
    const add = (index: number | undefined) => {
      const key = index === undefined ? null : keyAt(this.#view.content, index);
      if (index !== undefined && key !== null) {
        kept.set(index, { index, key });
      }
    };
    const rowOf = (node: Node | null) =>
      node !== null && this.nodes.container?.contains(node)
        ? this.#rowAround(node)?.index
        : undefined;
    for (const { row, key } of this.#boxes) {
      if (row !== null && key !== null && this.#keepers.has(key)) {
        add(row);
      }
    }
    const selection = document.getSelection();
    if (selection !== null && !selection.isCollapsed) {
      add(rowOf(selection.anchorNode));
      add(rowOf(selection.focusNode));
    }
    const focused = rowOf(document.activeElement);
    if (focused !== undefined) {
      add(focused - 1);
      add(focused);
      add(focused + 1);
    }
    return [...kept.values()];
  }

  /** Draws the rest of a list that's small enough, a few rows at a time, while nothing happens. */
  #fill(): void {
    const { range, content, layout } = this.#view;
    const { length } = content.rows;
    if (
      this.#stopIdle !== null ||
      length > this.#events.wholeUpTo ||
      (range.from === 0 && range.to === length) ||
      layout.total === 0
    ) {
      return;
    }
    this.#stopIdle = whenIdle(() => {
      this.#stopIdle = null;
      if (this.#scrolling) {
        return;
      }
      const now = this.#view.range;
      const from = Math.max(0, now.from - IDLE_ROWS);
      const to = Math.min(this.#view.content.rows.length, now.to + IDLE_ROWS);
      const { headings } = this.#view.layout;
      this.#show({
        from,
        to,
        groupFrom: headings === null ? 0 : Math.min(now.groupFrom, this.#view.layout.groupOf(from)),
        groupTo:
          headings === null
            ? 0
            : to === length
              ? headings.count
              : Math.max(now.groupTo, this.#view.layout.groupOf(to - 1) + 1),
      });
    });
  }

  /** Asks for the next rows as either end comes near. */
  #load(): void {
    const { loadBefore, loadAfter } = this.#events;
    const top = this.#rowsTop();
    const near = this.#viewport * LOAD_SCREENS;
    if (this.#draw === null || this.#viewport === 0) {
      return;
    }
    if (loadBefore && top < near) {
      void this.#ends.load("before", loadBefore);
    }
    if (loadAfter && this.#view.layout.total - top - this.#viewport < near) {
      void this.#ends.load("after", loadAfter);
    }
  }

  #tell(): void {
    const { onView } = this.#events;
    if (!onView) {
      return;
    }
    const { range } = this.#view;
    const shown = this.#boxes.filter(
      (box) => box.row !== null && box.bottom > 0 && box.top < this.#viewport,
    );
    const from = shown[0]?.row ?? range.from;
    const to = (shown.at(-1)?.row ?? from - 1) + 1;
    const seen = this.#seen;
    if (
      seen === null ||
      seen.from !== from ||
      seen.to !== to ||
      seen.near.from !== range.from ||
      seen.near.to !== range.to
    ) {
      this.#seen = { from, to, near: { from: range.from, to: range.to } };
      onView(this.#seen);
    }
  }

  #giveFocus(): void {
    if (this.#focus !== null && this.nodes.focus(this.#focus)) {
      this.#focus = null;
    }
  }

  #noteFocus(): void {
    const { activeElement } = document;
    this.#focused = activeElement === null ? null : this.#rowAround(activeElement);
  }

  /** Forgets the focused row once someone leaves it, though not when it's the row that left. */
  #noteBlur(): void {
    const focused = this.#focused;
    // By then a row that's being removed is gone from the page.
    queueMicrotask(() => {
      if (
        focused !== null &&
        this.#focused === focused &&
        this.#boxes.some((box) => box.key === focused.key && this.nodes.has(focused.key)) &&
        !this.nodes.container?.contains(document.activeElement)
      ) {
        this.#focused = null;
      }
    });
  }

  #rowAround(node: Node): SeenRow | null {
    for (const { row, key } of this.#boxes) {
      if (row !== null && key !== null && this.nodes.isInRow(node, key)) {
        return { index: row, key };
      }
    }
    return null;
  }

  /** Copies the rows a selection runs over that aren't drawn, from their text. */
  #onCopy(event: ClipboardEvent): void {
    const { rowText } = this.#events;
    const selection = document.getSelection();
    if (rowText === undefined || selection === null || selection.rangeCount === 0) {
      return;
    }
    const text = copiedRows(selection.getRangeAt(0), {
      rowAround: (node) => {
        const row = this.#rowAround(node);
        const element = row === null ? null : this.nodes.rowElement(node, row.key);
        return row === null || element === null ? null : { index: row.index, element };
      },
      isDrawn: (index) => this.#boxes.some((box) => box.row === index),
      rowText,
    });
    if (text !== null && event.clipboardData !== null) {
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
    }
  }

  /** Notes where the reader is, for when they come back to this page. */
  #leave(): void {
    if (this.#memory === null || this.#viewport === 0) {
      return;
    }
    const box = this.#boxes.find((each) => each.key !== null && each.bottom > 0);
    leaveAt(
      this.#memory.page,
      this.#memory.name,
      box === undefined || box.key === null || this.#above <= 0
        ? null
        : { key: box.key, y: box.top },
    );
  }
}

/** Where a row or a heading starts, in the list's own pixels. */
function partStart(layout: ListLayout, { row, group }: HeldPart): number {
  return group === null ? layout.rowStart(row ?? 0) : layout.headingStart(group);
}

/** Where a row that was drawn is now; -1 when it's gone. */
function indexOfKey<Row>(view: LongListView<Row>, { index, key }: SeenRow): number {
  const { rows } = view.content;
  for (let near = 0; near < rows.length; near += 1) {
    const at = (index + near) % rows.length;
    if (keyAt(view.content, at) === key) {
      return at;
    }
  }
  return -1;
}

function hasFocus(): boolean {
  return document.activeElement !== null && document.activeElement !== document.body;
}
