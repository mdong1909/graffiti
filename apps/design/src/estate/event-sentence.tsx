import { Fragment } from "react";

import { getEventKind } from "./event-kinds";
import type { EstateEvent } from "./events";

import classes from "./event-sentence.module.css";

const PLACEHOLDER = /(\{\w+\})/;

type EventSentenceProps = {
  event: EstateEvent;
  /** Under the thing's own name, so the sentence leaves it out. */
  isBrief?: boolean;
};

/** What happened, with who did it and what it was done to picked out. */
export const EventSentence = ({ event, isBrief = false }: EventSentenceProps) => {
  const { sentence, brief } = getEventKind(event.kind);

  return (isBrief ? brief : sentence).split(PLACEHOLDER).map((part, index) => {
    const isStrong = part === "{actor}" || part === "{thing}";
    const text = fill(part, event);

    return isStrong ? (
      <span key={index} className={classes.strong}>
        {text}
      </span>
    ) : (
      <Fragment key={index}>{text}</Fragment>
    );
  });
};

/** The same as plain text, for a tooltip. */
export const getEventText = (event: EstateEvent) =>
  getEventKind(event.kind)
    .sentence.split(PLACEHOLDER)
    .map((part) => fill(part, event))
    .join("");

const fill = (part: string, event: EstateEvent) => {
  if (part === "{actor}") {
    return event.actorName ?? "Someone";
  }

  if (part === "{thing}") {
    return event.thing.title;
  }

  return part === "{detail}" ? (event.detail ?? "") : part;
};
