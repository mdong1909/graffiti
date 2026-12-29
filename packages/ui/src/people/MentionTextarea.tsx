import { findTypedReference, rankIssues } from "@graffiti/shared/issues/issueReferences.ts";
import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { rankMentionCandidates } from "@graffiti/shared/people/mentionCandidates.ts";
import { completeMention, findTypedMention } from "@graffiti/shared/people/textMentions.ts";
import { Popover, Textarea } from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import { ListChecksIcon } from "@phosphor-icons/react";
import { useId, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent, ReactNode, Ref } from "react";
import { flushSync } from "react-dom";

import { Mark } from "../Mark.tsx";
import { SuggestionMenu, suggestionId } from "../markdown/SuggestionMenu.tsx";
import type { SuggestionMenuRow } from "../markdown/SuggestionMenu.tsx";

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
  /** The issues `#` offers, by number or title. */
  issues?: ReadonlyArray<ReferredIssue> | undefined;
};

/**
 * A plain text field where `@` offers people, and `#` issues. Picking one writes `@` and their whole name, or `#` and
 * its number, which `MentionedText` draws and `splitMentions` or `splitIssueReferences` finds again.
 */
export const MentionTextarea = ({
  value,
  onChange,
  people,
  issues = [],
  ref,
  onBlur,
  onKeyDown,
  ...props
}: MentionTextareaProps) => {
  const menuId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const merged = useMergedRef(input, ref);
  // Where the caret was after the last key that changed the text. Null once it moves away.
  const [caret, setCaret] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);
  const { typed, label, candidates } = findCandidates(value, caret, people, issues);
  const isOpen = candidates.length > 0;

  const pick = (index: number) => {
    const candidate = candidates[index];

    if (!typed || !candidate) {
      return;
    }

    const completed = completeMention(value, typed, candidate.mention);

    if (props.maxLength !== undefined && completed.text.length > props.maxLength) {
      return;
    }

    // The caret can only go after the mention once it is there.
    flushSync(() => {
      onChange(completed.text);
      setCaret(null);
    });
    input.current?.setSelectionRange(completed.caret, completed.caret);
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
        <div>
          <Textarea
            {...props}
            ref={merged}
            aria-autocomplete="list"
            aria-controls={isOpen ? menuId : undefined}
            aria-activedescendant={isOpen ? suggestionId(menuId, selected) : undefined}
            value={value}
            onChange={({ currentTarget }) => {
              onChange(currentTarget.value);
              setCaret(currentTarget.selectionStart);
              setSelected(0);
            }}
            onSelect={({ currentTarget }) => {
              if (currentTarget.selectionStart !== caret) {
                setCaret(null);
              }
            }}
            onBlur={(event) => {
              setCaret(null);
              onBlur?.(event);
            }}
            onKeyDown={followKey}
          />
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

type Candidate = {
  /** What picking it writes. */
  mention: string;
  row: SuggestionMenuRow;
};

/** What is being typed at the caret, and what it can be. */
const findCandidates = (
  text: string,
  caret: number | null,
  people: ReadonlyArray<TaggablePerson>,
  issues: ReadonlyArray<ReferredIssue>,
) => {
  // A `#` can follow an `@` that never became a name, or one that did, and the nearest to the caret is what's typed.
  const issue = caret === null ? null : findTypedReference(text, caret);
  const person = caret === null || issue ? null : findTypedMention(text, caret, people);

  return issue
    ? {
        typed: issue,
        label: "Issues",
        candidates: rankIssues(issue.query, issues).map(({ number, title }): Candidate => ({
          mention: `#${number}`,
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
