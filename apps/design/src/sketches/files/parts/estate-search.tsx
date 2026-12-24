import { SearchBox, SearchGroup, SearchOption } from "@graffiti/shell/search/SearchBox.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkColor } from "@graffiti/ui/Mark";
import { ResultRow } from "@graffiti/ui/ResultRow";
import { SearchHighlight } from "@graffiti/ui/SearchHighlight";
import { useCombobox } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import {
  FilePdfIcon,
  GearIcon,
  MagnifyingGlassIcon,
  PaletteIcon,
  ShieldIcon,
  UserIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect } from "react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type EstateSearchProps = {
  startsFocused: boolean;
  words: string;
  onWordsChange: (words: string) => void;
  find: (words: string) => ReadonlyArray<EstateFile>;
  onSearch: (words: string) => void;
  onOpen: (id: string) => void;
};

/** The one search: files first, then the app's pages and people. Enter shows every file it found. */
export const EstateSearch = ({
  startsFocused,
  words,
  onWordsChange,
  find,
  onSearch,
  onOpen,
}: EstateSearchProps) => {
  const store = useCombobox({ onDropdownOpen: () => store.selectFirstOption() });
  const { targetRef } = store;

  const focus = () => targetRef.current?.focus();

  useHotkeys([["mod+K", focus]], []);

  useEffect(() => {
    if (startsFocused) {
      targetRef.current?.focus();
    }
  }, [startsFocused, targetRef]);

  const typed = words.trim();
  const files = typed === "" ? [] : find(typed);
  const groups = OTHERS.flatMap(({ label, items }) => {
    const found = items.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()));

    return found.length > 0 ? [{ label, items: found }] : [];
  });

  const onOptionSubmit = (value: string) => {
    store.closeDropdown();
    targetRef.current?.blur();

    if (value === ALL) {
      onSearch(typed);
      return;
    }

    if (files.some(({ id }) => id === value)) {
      onOpen(value);
    }
  };

  return (
    <SearchBox
      store={store}
      label="Search"
      placeholder="Search files, people and settings"
      query={words}
      onQueryChange={(query) => {
        onWordsChange(query);
        store.openDropdown();
      }}
      onScopeChange={() => {}}
      chips={[]}
      onOptionSubmit={onOptionSubmit}
      dropdownHidden={typed === ""}
    >
      <SearchHighlight query={typed}>
        <SearchOption value={ALL}>
          <ResultRow
            icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
            title={
              files.length === 0
                ? `No files match “${typed}”`
                : `Show ${files.length === 1 ? "the file" : `all ${files.length} files`} for “${typed}”`
            }
            label="Enter"
          />
        </SearchOption>
        {files.length > 0 && (
          <SearchGroup label="Files">
            {files.slice(0, SHOWN_FILES).map((file) => {
              const status = getFileStatus(file);

              return (
                <SearchOption key={file.id} value={file.id}>
                  <ResultRow
                    icon={<Mark color="red" icon={FilePdfIcon} />}
                    title={file.name}
                    subtitle={file.vendor ?? `Added ${formatDay(file.addedOn)}`}
                    label={
                      status && (
                        <Badge tone={status.tone} size="xs">
                          {status.label}
                        </Badge>
                      )
                    }
                  />
                </SearchOption>
              );
            })}
          </SearchGroup>
        )}
        {groups.map(({ label, items }) => (
          <SearchGroup key={label} label={label}>
            {items.map(({ name, about, icon, color }) => (
              <SearchOption key={name} value={name}>
                <ResultRow
                  icon={<Mark color={color} icon={icon} />}
                  title={name}
                  subtitle={about}
                />
              </SearchOption>
            ))}
          </SearchGroup>
        ))}
      </SearchHighlight>
    </SearchBox>
  );
};

const ALL = "all";
const SHOWN_FILES = 5;

type OtherResult = {
  name: string;
  about: string;
  icon: Icon;
  color: MarkColor;
};

const OTHERS: ReadonlyArray<{ label: string; items: ReadonlyArray<OtherResult> }> = [
  {
    label: "Go to",
    items: [
      { name: "Settings", about: "Your account", icon: GearIcon, color: "gray" },
      { name: "Admin panel", about: "The estate", icon: ShieldIcon, color: "gray" },
      { name: "Change theme", about: "Light or dark", icon: PaletteIcon, color: "gray" },
    ],
  },
  {
    label: "People",
    items: [
      { name: "Namey McFakerson", about: "Agent", icon: UserIcon, color: "blue" },
      { name: "Testy Placeholder", about: "Council", icon: UserIcon, color: "blue" },
    ],
  },
];
