import { rankMentionCandidates } from "@graffiti/shared/people/mentionCandidates.ts";
import { completeMention, findTypedMention } from "@graffiti/shared/people/textMentions.ts";
import { Popover, Textarea } from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import { useId, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent, ReactNode, Ref } from "react";
import { flushSync } from "react-dom";

import { SuggestionMenu, suggestionId } from "../markdown/SuggestionMenu.tsx";

export type TaggablePerson = {
  id: string;
  name: string;
  /** Their picture, 28px. */
  face: ReactNode;
};

type MentionTextareaProps = Omit<
  ComponentProps<typeof Textarea>,
  "ref" | "value" | "onChange" | "onBlur" | "onSelect" | "onKeyDown"
> & {
  ref?: Ref<HTMLTextAreaElement> | undefined;
  value: string;
  onChange: (value: string) => void;
  /** Whoever `@` offers. */
  people: ReadonlyArray<TaggablePerson>;
};

/**
 * A plain text field where `@` offers people. Picking one writes `@` and their whole name, which `MentionedText` draws
 * as a mention and `splitMentions` finds again.
 */
export const MentionTextarea = ({
  value,
  onChange,
  people,
  ref,
  ...props
}: MentionTextareaProps) => {
  const menuId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const merged = useMergedRef(input, ref);
  // Where the caret was after the last key that changed the text. Null once it moves away.
  const [caret, setCaret] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);
  const typed = caret === null ? null : findTypedMention(value, caret, people);
  const candidates = typed ? rankPeople(typed.query, people) : [];
  const isOpen = candidates.length > 0;

  const pick = (index: number) => {
    const person = candidates[index];

    if (!typed || !person) {
      return;
    }

    const completed = completeMention(value, typed, person.name);

    if (props.maxLength !== undefined && completed.text.length > props.maxLength) {
      return;
    }

    // The caret can only go after the name once the name is there.
    flushSync(() => {
      onChange(completed.text);
      setCaret(null);
    });
    input.current?.setSelectionRange(completed.caret, completed.caret);
  };

  const followKey = (event: KeyboardEvent) => {
    // The same keys also pick a word while someone types Chinese or Japanese.
    if (!isOpen || event.nativeEvent.isComposing || event.shiftKey) {
      return;
    }

    const act = {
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
            onBlur={() => setCaret(null)}
            onKeyDown={followKey}
          />
        </div>
      </Popover.Target>
      <Popover.Dropdown p={0} bd="none" bg="none">
        <SuggestionMenu
          id={menuId}
          label="People"
          query={typed?.query ?? ""}
          rows={candidates.map(({ id, name, face }) => ({ key: id, icon: face, title: name }))}
          selected={selected}
          empty="No one matches"
          onPick={pick}
          onSelect={setSelected}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

const rankPeople = (query: string, people: ReadonlyArray<TaggablePerson>) =>
  rankMentionCandidates(query, [
    {
      label: "People",
      // An id can be matched too. Nobody knows theirs here, so typing "@3" shouldn't find person 3.
      people: people.map((person, index) => ({ person: { ...person, id: `#${index}` } })),
    },
  ]).map(({ person }) => person);
