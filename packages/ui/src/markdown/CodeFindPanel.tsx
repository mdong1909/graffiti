import { ActionIcon, Group, Text, TextInput, Tooltip } from "@mantine/core";
import { CaretDownIcon, CaretUpIcon, XIcon } from "@phosphor-icons/react";
import type { SearchSession } from "@pierre/diffs/react";
import { useSyncExternalStore } from "react";

import { CodeButton } from "./CodeButton.tsx";
import { findCount } from "./codeChrome.ts";

import classes from "./pierre.module.css";

type FindOption = "caseSensitive" | "wholeWord" | "regex";

/**
 * Pierre's Find, drawn with Mantine through `renderSearchPanel`: Pierre runs the search and
 * highlights matches, and hands this the session to read and drive.
 */
export function CodeFindPanel({
  search,
  inputRef,
}: {
  search: SearchSession;
  inputRef: (node: HTMLInputElement | null) => void;
}) {
  const state = useSyncExternalStore(
    (onChange) => search.subscribe(() => onChange()),
    () => search.getSnapshot(),
  );
  const option = (key: FindOption, label: string, glyph: string) => (
    <Tooltip label={label} withArrow>
      <ActionIcon
        size="xs"
        variant={state[key] ? "light" : "subtle"}
        {...(!state[key] && { color: "gray" })}
        aria-label={label}
        aria-pressed={state[key]}
        onClick={() => search.setState({ [key]: !state[key] })}
      >
        <Text
          component="span"
          ff="monospace"
          fz="xs"
          fw={600}
          lh={1}
          td={key === "wholeWord" ? "underline" : undefined}
        >
          {glyph}
        </Text>
      </ActionIcon>
    </Tooltip>
  );
  return (
    <Group ref={(node) => search.panelRef(node)} className={classes.find} gap={2} wrap="nowrap">
      <TextInput
        ref={inputRef}
        size="xs"
        flex={1}
        miw={0}
        placeholder="Find"
        aria-label="Find in code"
        value={state.text}
        onChange={(event) => search.setState({ text: event.currentTarget.value })}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            search.navigate(event.shiftKey ? "previous" : "next");
          } else if (event.key === "Escape") {
            event.preventDefault();
            search.close();
          }
        }}
        rightSectionWidth={64}
        rightSectionPointerEvents="all"
        rightSection={
          <Group gap={2} wrap="nowrap">
            {option("caseSensitive", "Match case", "Aa")}
            {option("wholeWord", "Match whole word", "ab")}
            {option("regex", "Use regular expression", ".*")}
          </Group>
        }
      />
      <Text
        size="xs"
        c="dimmed"
        miw={56}
        px={4}
        ta="center"
        style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
      >
        {findCount(state)}
      </Text>
      <CodeButton
        label="Previous match (⇧↵)"
        disabled={state.matchCount === 0}
        onClick={() => search.navigate("previous")}
      >
        <CaretUpIcon size={14} />
      </CodeButton>
      <CodeButton
        label="Next match (↵)"
        disabled={state.matchCount === 0}
        onClick={() => search.navigate("next")}
      >
        <CaretDownIcon size={14} />
      </CodeButton>
      <CodeButton label="Close (Esc)" onClick={() => search.close()}>
        <XIcon size={14} />
      </CodeButton>
    </Group>
  );
}
