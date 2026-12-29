import {
  drawChips,
  editAroundChips,
  findChips,
  saveChips,
  stepOverChip,
  toChipText,
} from "@graffiti/shared/issues/issueChips.ts";
import {
  findTypedReference,
  rankIssues,
  shortenIssueLinks,
} from "@graffiti/shared/issues/issueReferences.ts";
import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { rankMentionCandidates } from "@graffiti/shared/people/mentionCandidates.ts";
import { completeMention, findTypedMention } from "@graffiti/shared/people/textMentions.ts";
import { Popover, Textarea } from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import { ListChecksIcon } from "@phosphor-icons/react";
import { Fragment, useId, useLayoutEffect, useRef, useState } from "react";
import type {
  ClipboardEvent,
  ComponentProps,
  KeyboardEvent,
  ReactNode,
  Ref,
  RefObject,
} from "react";
import { flushSync } from "react-dom";

import { Mark } from "../Mark.tsx";
import { SuggestionMenu, suggestionId } from "../markdown/SuggestionMenu.tsx";
import type { SuggestionMenuRow } from "../markdown/SuggestionMenu.tsx";

import classes from "./MentionTextarea.module.css";

export type TaggablePerson = {
  id: string;
  name: string;
  /** Their picture, 28px. */
  face: ReactNode;
};

type MentionTextareaProps = Omit<
  ComponentProps<typeof Textarea>,
  "ref" | "value" | "onChange" | "onSelect"
> & {
  ref?: Ref<HTMLTextAreaElement> | undefined;
  value: string;
  onChange: (value: string) => void;
  /** Whoever `@` offers. */
  people: ReadonlyArray<TaggablePerson>;
  /** The issues `#` offers, by number or title. A pasted link to one becomes its number. */
  issues?: ReadonlyArray<ReferredIssue> | undefined;
};

/**
 * A plain text field where `@` offers people, and `#` issues. Picking one writes `@` and their whole name, or a chip
 * with the issue's number and title. `value` holds only `#` and the number, which `MentionedText` draws as the same chip
 * and `splitIssueReferences` finds again, as `splitMentions` does a name.
 */
export const MentionTextarea = ({
  value,
  onChange,
  people,
  issues = [],
  ref,
  onBlur,
  onKeyDown,
  onPaste,
  onCompositionEnd,
  ...props
}: MentionTextareaProps) => {
  const menuId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const merged = useMergedRef(input, ref);
  // Where the caret was after the last key that changed the text. Null once it moves away.
  const [caret, setCaret] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);
  // What the field holds, where an issue's number has its title after it.
  const [field, setField] = useState(() => drawField(value, issues));
  const shown = field.text;

  // Changed from outside, as when it's cleared, or an issue has a new title.
  if (field.value !== value || saveChips(shown, field.issues) !== saveChips(shown, issues)) {
    setField(drawField(value, issues));
  }

  const write = (text: string) => {
    const saved = saveChips(text, issues);

    setField({ text, value: saved, issues });
    onChange(saved);
  };

  const chips = findChips(shown, issues);
  // Where the selection last was, to tell which way it's moving.
  const last = useRef({ start: 0, end: 0 });
  const { typed, label, candidates } = findCandidates(shown, caret, { people, issues, chips });
  const isOpen = candidates.length > 0;

  const pick = (index: number) => {
    const candidate = candidates[index];

    if (!typed || !candidate) {
      return;
    }

    const completed = completeMention(shown, typed, candidate.mention);

    if (
      props.maxLength !== undefined &&
      saveChips(completed.text, issues).length > props.maxLength
    ) {
      return;
    }

    show(completed);
    setCaret(null);
  };

  const show = ({ text, caret: next }: TypedText) => {
    // The caret can only go after a chip once it is there.
    flushSync(() => {
      write(text);
    });
    last.current = { start: next, end: next };
    input.current?.setSelectionRange(next, next);
  };

  const arrange = (typedText: TypedText): TypedText => {
    const edited = editAroundChips(shown, typedText, issues, last.current);
    const drawn = drawChips(edited, issues);

    return { text: drawn.text, caret: drawn.caret ?? edited.caret };
  };

  // The field's own limit has room for the titles, which goes to whatever is written over a chip.
  const countOver = ({ text }: TypedText) => {
    const { length } = saveChips(text, issues);

    return length > value.length ? Math.max(length - (props.maxLength ?? length), 0) : 0;
  };

  /** Takes what was typed, as much of it as fits, with the chips in it whole. */
  const settle = (typedText: TypedText) => {
    let next = arrange(typedText);
    const over = countOver(next);

    if (over > 0) {
      const { text, caret: end } = typedText;
      // Not half of an emoji.
      const kept = text.slice(0, Math.max(end - over, 0)).replace(/[\uD800-\uDBFF]$/, "");

      next = arrange({ text: kept + text.slice(end), caret: kept.length });

      if (countOver(next) > 0) {
        next = { text: shown, caret: last.current.end };
      }
    }

    if (next.text === typedText.text) {
      last.current = { start: next.caret, end: next.caret };
      write(next.text);
    } else {
      show(next);
    }

    setCaret(next.caret);
  };

  const followKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // The same keys also pick a word while someone types Chinese or Japanese.
    const canPick = isOpen && !event.nativeEvent.isComposing && !event.shiftKey;
    const act =
      canPick &&
      {
        ArrowDown: () => setSelected((selected + 1) % candidates.length),
        ArrowUp: () => setSelected((selected - 1 + candidates.length) % candidates.length),
        Enter: () => pick(selected),
        Tab: () => pick(selected),
        Escape: () => setCaret(null),
      }[event.key];

    if (act) {
      event.preventDefault();
      event.stopPropagation();
      act();
    } else {
      onKeyDown?.(event);
    }
  };

  const shortenPasted = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    onPaste?.(event);

    const area = event.currentTarget;
    const { selectionStart, selectionEnd } = area;
    const pasted = event.clipboardData.getData("text/plain");
    const shortened = shortenIssueLinks(pasted, issues, window.location.href);

    if (event.defaultPrevented || shortened === pasted) {
      return;
    }

    const after = shown.slice(selectionEnd);
    // A number that touches a word isn't read as an issue.
    const lead = /[\p{L}\p{N}_#&/]$/u.test(shown.slice(0, selectionStart)) ? " " : "";
    const isLast = /#\d+$/.test(shortened);
    const drawn = drawChips({ text: shortened, caret: null }, issues).text;
    const words = `${lead}${drawn}${isLast ? " " : ""}`;
    const end = isLast && after.startsWith(" ") ? selectionEnd + 1 : selectionEnd;

    // The field would cut it short, perhaps in the middle of a number.
    if (
      props.maxLength !== undefined &&
      saveChips(shown.slice(0, selectionStart) + words + shown.slice(end), issues).length >
        props.maxLength
    ) {
      return;
    }

    event.preventDefault();
    area.setSelectionRange(selectionStart, end);
    // Deprecated, but the only way to write in a field that undo can take back.
    document.execCommand("insertText", false, words);
  };

  return (
    <Popover
      opened={isOpen}
      position="top-start"
      offset={6}
      withRoles={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
    >
      <Popover.Target>
        <div className={classes.field}>
          <Textarea
            {...props}
            ref={merged}
            aria-autocomplete="list"
            aria-controls={isOpen ? menuId : undefined}
            aria-activedescendant={isOpen ? suggestionId(menuId, selected) : undefined}
            // The titles don't count.
            maxLength={
              props.maxLength === undefined
                ? undefined
                : props.maxLength + shown.length - value.length
            }
            value={shown}
            onChange={({ currentTarget, nativeEvent }) => {
              const typedText = { text: currentTarget.value, caret: currentTarget.selectionStart };
              setSelected(0);

              // Changing the text while someone types Chinese or Japanese would end the word.
              if ("isComposing" in nativeEvent && nativeEvent.isComposing) {
                write(typedText.text);
                setCaret(typedText.caret);
                return;
              }

              settle(typedText);
            }}
            onCompositionEnd={(event) => {
              const { value: text, selectionStart } = event.currentTarget;

              settle({ text, caret: selectionStart });
              onCompositionEnd?.(event);
            }}
            onSelect={({ currentTarget }) => {
              const { selectionStart, selectionEnd, selectionDirection } = currentTarget;
              const start = stepOverChip(selectionStart, last.current.start, chips);
              const end =
                selectionStart === selectionEnd
                  ? start
                  : stepOverChip(selectionEnd, last.current.end, chips);

              last.current = { start, end };

              if (start !== selectionStart || end !== selectionEnd) {
                currentTarget.setSelectionRange(start, end, selectionDirection);
              }

              if (start !== caret) {
                setCaret(null);
              }
            }}
            onBlur={(event) => {
              setCaret(null);
              onBlur?.(event);
            }}
            onKeyDown={followKey}
            onPaste={shortenPasted}
          />
          {chips.length > 0 && <ChipTints field={input} text={shown} chips={chips} />}
        </div>
      </Popover.Target>
      <Popover.Dropdown p={0} bd="none" bg="none">
        <SuggestionMenu
          id={menuId}
          label={label}
          query={typed?.query ?? ""}
          rows={candidates.map(({ row }) => row)}
          selected={selected}
          empty="Nothing matches"
          onPick={pick}
          onSelect={setSelected}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

const drawField = (value: string, issues: ReadonlyArray<ReferredIssue>) => ({
  text: drawChips({ text: value, caret: null }, issues).text,
  /** What it saves, and with which titles, to tell when either changes from outside. */
  value,
  issues,
});

type TypedText = {
  text: string;
  caret: number;
};

type ChipTintsProps = {
  field: RefObject<HTMLTextAreaElement | null>;
  text: string;
  chips: ReturnType<typeof findChips>;
};

/** The field's text again, unseen, exactly over it, with a tint wherever a chip is. */
const ChipTints = ({ field, text, chips }: ChipTintsProps) => {
  const tints = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const from = field.current;
    const over = tints.current;

    if (!from || !over) {
      return;
    }

    const place = () => {
      const style = getComputedStyle(from);

      for (const name of COPIED_STYLES) {
        over.style.setProperty(name, style.getPropertyValue(name));
      }

      const box = from.getBoundingClientRect();
      const around = over.offsetParent?.getBoundingClientRect() ?? box;

      over.style.top = `${box.top - around.top + from.clientTop}px`;
      over.style.left = `${box.left - around.left + from.clientLeft}px`;
      // Without its borders, and its scrollbar where that takes room.
      over.style.width = `${from.clientWidth}px`;
      over.style.height = `${from.clientHeight}px`;
      scroll();
    };

    const scroll = () => {
      if (words.current) {
        words.current.style.transform = `translateY(${-from.scrollTop}px)`;
      }
    };

    const resizes = new ResizeObserver(place);

    place();
    resizes.observe(from);
    from.addEventListener("scroll", scroll);

    return () => {
      resizes.disconnect();
      from.removeEventListener("scroll", scroll);
    };
  }, [field, text]);

  return (
    <div ref={tints} className={classes.tints} aria-hidden>
      <div ref={words}>
        {chips.map(({ start, end }, index) => (
          <Fragment key={start}>
            {text.slice(chips[index - 1]?.end ?? 0, start)}
            <span className={classes.chip} data-chip="">
              {text.slice(start, end)}
            </span>
          </Fragment>
        ))}
        {text.slice(chips.at(-1)?.end)}
      </div>
    </div>
  );
};

/** Whatever decides where each letter goes. */
const COPIED_STYLES = [
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "font-family",
  "font-size",
  "font-weight",
  "font-feature-settings",
  "line-height",
  "letter-spacing",
  "text-align",
];

type Candidate = {
  /** What picking it writes. */
  mention: string;
  row: SuggestionMenuRow;
};

/** What is being typed at the caret, and what it can be. */
const findCandidates = (
  text: string,
  caret: number | null,
  {
    people,
    issues,
    chips,
  }: {
    people: ReadonlyArray<TaggablePerson>;
    issues: ReadonlyArray<ReferredIssue>;
    chips: ReturnType<typeof findChips>;
  },
) => {
  // A title can have a `#` or `@` of its own, which nobody is typing.
  const leaveChips = <T extends { start: number; end: number }>(found: T | null) =>
    found && chips.some(({ start, end }) => found.start < end && found.end > start) ? null : found;
  // A `#` can follow an `@` that never became a name, or one that did, and the nearest to the caret is what's typed.
  const issue = caret === null ? null : leaveChips(findTypedReference(text, caret));
  const person = caret === null || issue ? null : leaveChips(findTypedMention(text, caret, people));

  return issue
    ? {
        typed: issue,
        label: "Issues",
        candidates: rankIssues(issue.query, issues).map(({ number, title }): Candidate => ({
          mention: toChipText({ number, title }),
          row: {
            key: String(number),
            icon: <Mark color="indigo" icon={ListChecksIcon} />,
            title,
            label: `#${number}`,
          },
        })),
      }
    : {
        typed: person,
        label: "People",
        candidates: (person ? rankPeople(person.query, people) : []).map(
          ({ id, name, face }): Candidate => ({
            mention: `@${name}`,
            row: { key: id, icon: face, title: name },
          }),
        ),
      };
};

const rankPeople = (query: string, people: ReadonlyArray<TaggablePerson>) =>
  rankMentionCandidates(query, [
    {
      label: "People",
      // An id can be matched too. Nobody knows theirs here, so typing "@3" shouldn't find person 3.
      people: people.map((person, index) => ({ person: { ...person, id: `#${index}` } })),
    },
  ]).map(({ person }) => person);
