import { isElement } from "@graffiti/shared/dom.ts";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent, FocusEvent, ReactNode } from "react";

import classes from "./ConversationBars.module.css";

/** One message a person sent, as its bar goes to it. */
export interface ConversationBar {
  /** Its record's id, which its link is named by. */
  id: string;
  /** Its permalink. */
  href: string;
  /** The start of it, which names the bar. */
  label: string;
}

/** How long the pointer or the focus stays on a bar before it's what someone looks at, in milliseconds. */
const REST_MS = 150;

/**
 * A short bar for each message people sent in a long conversation, down the empty space at its left:
 * where the reader is, and a way to any of them. The one being read is dark and long, and the ones
 * near the pointer reach out to it. Pointing at one or moving to it with the arrow keys shows its
 * start and what came of it, and clicking it or pressing Enter goes there.
 *
 * They keep their spacing however many there are: about 25 show at once, around the one being read,
 * and scroll on their own under the pointer, fading at an end with more past it. They're absolute in the
 * conversation's frame, so nothing moves as they come: draw them only where that space is empty.
 */
export function ConversationBars({
  bars,
  current,
  card,
  onGo,
  onRest,
  label,
}: {
  bars: ReadonlyArray<ConversationBar>;
  /** The id of the message being read. */
  current: string | null;
  /** What pointing at a bar shows beside it. */
  card: (id: string) => ReactNode;
  /** Going to one, beside following its link. */
  onGo?: ((id: string) => void) | undefined;
  /** Someone rests on one, and may go there next: load it. One they only pass over isn't said. */
  onRest?: ((id: string) => void) | undefined;
  /** What the bars are, read aloud: "Messages in this thread". */
  label: string;
}) {
  const frame = useRef<HTMLElement>(null);
  const [shown, setShown] = useState<{ id: string; top: number } | null>(null);
  const show = useCallback((event: MouseEvent | FocusEvent) => {
    const bar = barOf(event.target);
    const box = frame.current?.getBoundingClientRect();
    const id = bar?.dataset["bar"];
    if (bar && box && id !== undefined) {
      const { top, height } = bar.getBoundingClientRect();
      setShown({ id, top: top - box.top + height / 2 });
    }
  }, []);
  const hide = useCallback(() => setShown(null), []);

  const rested = shown?.id;
  useEffect(() => {
    if (rested === undefined || onRest === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => onRest(rested), REST_MS);
    return () => clearTimeout(timer);
  }, [rested, onRest]);

  const at: CSSProperties & { "--at": string } = { "--at": `${shown?.top ?? 0}px` };
  return (
    <nav
      ref={frame}
      className={classes.frame}
      aria-label={label}
      onMouseOver={show}
      onFocus={show}
      onMouseLeave={hide}
      onBlur={hide}
      onKeyDown={moveBetweenBars}
    >
      <Bars bars={bars} current={current} onGo={onGo} />
      {shown && (
        <div className={classes.card} style={at} aria-hidden>
          {card(shown.id)}
        </div>
      )}
    </nav>
  );
}

/** The bars alone, so pointing along them draws none of them again. */
const Bars = memo(function Bars({
  bars,
  current,
  onGo,
}: {
  bars: ReadonlyArray<ConversationBar>;
  current: string | null;
  onGo: ((id: string) => void) | undefined;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ above: false, below: false });
  const measure = useCallback(() => {
    const element = list.current;
    if (element) {
      const above = element.scrollTop > 1;
      const below = element.scrollTop + element.clientHeight < element.scrollHeight - 1;
      setMore((now) => (now.above === above && now.below === below ? now : { above, below }));
    }
  }, []);

  // Around where the reader is, from the first time they're drawn and as they read on. Set rather than
  // `scrollIntoView`, which would scroll the conversation as well.
  useLayoutEffect(() => {
    const element = list.current;
    const bar = element?.querySelector<HTMLElement>("[aria-current]");
    if (element && !element.matches(":hover, :focus-within")) {
      element.scrollTop = bar
        ? bar.offsetTop - (element.clientHeight - bar.offsetHeight) / 2
        : element.scrollHeight;
    }
    measure();
  }, [current, bars, measure]);

  // One stop for Tab, and the arrow keys from there.
  const stop = bars.some(({ id }) => id === current) ? current : bars.at(-1)?.id;
  return (
    <div
      ref={list}
      className={classes.bars}
      data-above={more.above || undefined}
      data-below={more.below || undefined}
      onScroll={measure}
    >
      {bars.map(({ id, href, label }) => (
        <a
          key={id}
          href={href}
          className={classes.bar}
          data-bar={id}
          aria-label={label}
          aria-current={id === current || undefined}
          tabIndex={id === stop ? 0 : -1}
          onClick={onGo && (() => onGo(id))}
        />
      ))}
    </div>
  );
});

function barOf(target: EventTarget): HTMLElement | null {
  return isElement(target) ? target.closest<HTMLElement>("[data-bar]") : null;
}

function moveBetweenBars(event: KeyboardEvent<HTMLElement>): void {
  const bar = barOf(event.target);
  const bars = [...(bar?.parentElement?.querySelectorAll<HTMLElement>("[data-bar]") ?? [])];
  const at = bar === null ? -1 : bars.indexOf(bar);
  const goes = new Map([
    ["ArrowDown", at + 1],
    ["ArrowUp", at - 1],
    ["Home", 0],
    ["End", bars.length - 1],
  ]);
  const next = bars[goes.get(event.key) ?? -1];
  if (next) {
    event.preventDefault();
    next.focus();
  }
}
