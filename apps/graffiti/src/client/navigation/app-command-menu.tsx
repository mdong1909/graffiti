import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import {
  DOCUMENTS_PAGE_SHORTCUT,
  SETTINGS_PAGE_SHORTCUT,
} from "@graffiti/shared/constants/keyboard-shortcuts.ts";
import { rankBySearch } from "@graffiti/ui/lib/search-match";
import {
  SearchDialog,
  SearchGroup,
  SearchList,
  SearchOption,
} from "@graffiti/ui/primitives/search-list";
import { SkeletonRows } from "@graffiti/ui/primitives/skeletons";
import { useSession } from "@graffiti/ui/providers/session";
import { VisuallyHidden } from "@mantine/core";
import {
  ArrowBendDownLeftIcon,
  ArrowLeftIcon,
  CheckIcon,
  FileTextIcon,
  GearIcon,
  GlobeIcon,
  KeyIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { Theme, useTheme } from "remix-themes";
import { match } from "ts-pattern";

import { useOptionalCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { useDocumentSearch } from "~/tools/esignature/documents/use-document-search";

import type { PromptCategory, PromptItem } from "./app-command-menu.types";
import { useAdminSearchCategories } from "./use-admin-search-categories";

import classes from "./app-command-menu.module.css";

/**
 * The maximum number of results the personal document search returns.
 */
const PERSONAL_SEARCH_RESULTS_CAP = 20;

export type AppCommandMenuProps = {
  open?: boolean;
  onOpenChange?: (_open: boolean) => void;
};

const formatChipCount = (count: number, isCapped: boolean) => (isCapped ? `≥${count}` : `${count}`);

export const AppCommandMenu = ({ open, onOpenChange }: AppCommandMenuProps) => {
  const { teams } = useSession();

  const router = useRouter();
  const currentTeam = useOptionalCurrentTeam();

  const [isOpen, setIsOpen] = useState(() => open ?? false);
  const [search, setSearch] = useState("");
  const [activePage, setActivePage] = useState<"theme" | null>(null);
  const [activeChip, setActiveChip] = useState("all");

  // Support both controlled and uncontrolled usage.
  const isPromptOpen = open ?? isOpen;

  const debouncedSearch = useDebouncedValue(search, 200);
  const trimmedSearch = debouncedSearch.trim();

  const hasValidSearch = trimmedSearch.length > 0;

  const {
    data: searchDocumentsData,
    isFetching: isFetchingDocuments,
    isError: isDocumentsSearchError,
  } = useDocumentSearch({
    query: debouncedSearch,
    // Sub pages filter their own local lists, so the searches pause while one is open.
    enabled: isPromptOpen && activePage === null && hasValidSearch,
  });

  const {
    isUserAdmin,
    categories: adminSearchCategories,
    isFetching: isFetchingAdminSearch,
    isError: isAdminSearchError,
  } = useAdminSearchCategories({
    query: trimmedSearch,
    open: isPromptOpen && activePage === null,
  });

  // Hide the page scrollbar while the prompt is open. The dialog's scroll lock
  // blocks wheel and touch scrolling, but the page scrolls on the root
  // element so its scrollbar stays visible and draggable.
  useEffect(() => {
    if (!isPromptOpen) {
      return;
    }

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    const previousOverflow = document.documentElement.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = "hidden";

    // Compensate for the removed scrollbar so the page doesn't shift.
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.documentElement.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [isPromptOpen]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      setIsOpen(nextOpen);
      onOpenChange?.(nextOpen);

      if (!nextOpen) {
        setActivePage(null);
        setActiveChip("all");
        setSearch("");
      }
    },
    [onOpenChange],
  );

  const toggleOpen = () => {
    setOpen(!isPromptOpen);
  };

  const push = useCallback(
    (path: string) => {
      void router.visit(toHref(path));
      setOpen(false);
    },
    [router, setOpen],
  );

  const goToPage = useCallback((page: "theme") => {
    setActivePage(page);
    setSearch("");
  }, []);

  // Fall back to the first available team so the default view always shows
  // the document page links, even outside a team context such as the
  // admin pages.
  const teamUrl = useMemo(() => currentTeam?.url || teams[0]?.url || null, [currentTeam, teams]);

  // Abbreviations such as "setg" still find "Settings".
  const filterBySearch = useCallback(
    (items: Array<PromptItem>) => rankBySearch(items, trimmedSearch, (item) => item.label),
    [trimmedSearch],
  );

  const categories = useMemo(() => {
    const documentPageLinks: Array<PromptItem> = teamUrl
      ? [
          {
            id: "documents-all",
            label: "All documents",
            path: `/t/${teamUrl}/documents?status=ALL`,
            icon: FileTextIcon,
            shortcut: DOCUMENTS_PAGE_SHORTCUT.replace("+", ""),
          },
          {
            id: "documents-draft",
            label: "Draft documents",
            path: `/t/${teamUrl}/documents?status=DRAFT`,
            icon: FileTextIcon,
          },
          {
            id: "documents-completed",
            label: "Completed documents",
            path: `/t/${teamUrl}/documents?status=COMPLETED`,
            icon: FileTextIcon,
          },
          {
            id: "documents-pending",
            label: "Pending documents",
            path: `/t/${teamUrl}/documents?status=PENDING`,
            icon: FileTextIcon,
          },
          {
            id: "documents-inbox",
            label: "Inbox documents",
            path: `/t/${teamUrl}/documents?status=INBOX`,
            icon: FileTextIcon,
          },
        ]
      : [];

    const settingsLinks: Array<PromptItem> = [
      {
        id: "settings-main",
        label: "Settings",
        path: "/settings/profile",
        icon: GearIcon,
        shortcut: SETTINGS_PAGE_SHORTCUT.replace("+", ""),
      },
      { id: "settings-profile", label: "Profile", path: "/settings/profile", icon: UserIcon },
      { id: "settings-password", label: "Password", path: "/settings/security", icon: KeyIcon },
      {
        id: "settings-theme",
        label: "Change theme",
        icon: PaletteIcon,
        onAction: () => goToPage("theme"),
      },
    ];

    const personalDocumentItems: Array<PromptItem> =
      hasValidSearch && searchDocumentsData
        ? searchDocumentsData.map((document) => ({
            id: `personal-document-${document.path}`,
            label: document.title,
            path: document.path,
            icon: FileTextIcon,
          }))
        : [];

    const documentItems = [...filterBySearch(documentPageLinks), ...personalDocumentItems];

    const settingsItems = filterBySearch(settingsLinks);

    const allCategories: Array<PromptCategory> = [
      ...adminSearchCategories,
      {
        id: "documents",
        label: "Documents",
        items: documentItems,
        count: documentItems.length,
        chipCount: personalDocumentItems.length > 0 ? personalDocumentItems.length : null,
        isCapped: personalDocumentItems.length >= PERSONAL_SEARCH_RESULTS_CAP,
        isGlobal: false,
      },
      {
        id: "settings",
        label: "Settings",
        items: settingsItems,
        count: settingsItems.length,
        chipCount: settingsItems.length,
        isCapped: false,
        isGlobal: false,
      },
    ];

    return allCategories.filter((category) => category.items.length > 0);
  }, [
    teamUrl,
    hasValidSearch,
    searchDocumentsData,
    adminSearchCategories,
    filterBySearch,
    goToPage,
  ]);

  const effectiveChip = categories.some(
    (category) => category.id === activeChip && category.chipCount !== null,
  )
    ? activeChip
    : "all";

  const visibleCategories =
    effectiveChip === "all"
      ? categories
      : categories.filter((category) => category.id === effectiveChip);

  const totalVisibleCount = visibleCategories.reduce(
    (total, category) => total + category.count,
    0,
  );
  const isVisibleCountCapped = visibleCategories.some((category) => category.isCapped);

  const totalAllCount = categories.reduce((total, category) => total + category.count, 0);
  const isAllCountCapped = categories.some((category) => category.isCapped);

  const isAnySearchFetching = isFetchingDocuments || isFetchingAdminSearch;

  const hasSearchError = isDocumentsSearchError || isAdminSearchError;

  const goToSettings = useCallback(() => push("/settings/profile"), [push]);
  const goToDocuments = useCallback(() => {
    if (teamUrl) {
      push(`/t/${teamUrl}/documents?status=ALL`);
    }
  }, [push, teamUrl]);

  useHotkeys(["ctrl+k", "meta+k"], toggleOpen, { preventDefault: true });
  useHotkeys(SETTINGS_PAGE_SHORTCUT, goToSettings);
  useHotkeys(DOCUMENTS_PAGE_SHORTCUT, goToDocuments);

  const goBackOrClose = () => {
    if (activePage === null) {
      setOpen(false);
      return;
    }

    setActivePage(null);
  };

  // Backspace in the empty search goes to the previous page, or closes the prompt at the root.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !search) {
      event.preventDefault();
      goBackOrClose();
    }
  };

  const isSearchLoading = isAnySearchFetching && hasValidSearch;

  const showSearchError = hasValidSearch && !isAnySearchFetching && hasSearchError;

  const showNoResults =
    hasValidSearch && totalVisibleCount === 0 && !isAnySearchFetching && !hasSearchError;

  const [theme, setTheme, themeMetadata] = useTheme();

  const isThemeChecked = (itemTheme: Theme | null) => {
    if (itemTheme === null) {
      return themeMetadata.definedBy === "SYSTEM";
    }

    return themeMetadata.definedBy === "USER" && theme === itemTheme;
  };

  const themeItems: Array<PromptItem> = rankBySearch(
    THEMES,
    trimmedSearch,
    (item) => item.label,
  ).map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    onAction: () => setTheme(item.theme),
    isChecked: isThemeChecked(item.theme),
  }));

  const backItem: PromptItem = {
    id: "back",
    label: "Back",
    icon: ArrowLeftIcon,
    onAction: () => setActivePage(null),
  };

  const shownItems =
    activePage === "theme"
      ? [backItem, ...themeItems]
      : isSearchLoading
        ? []
        : visibleCategories.flatMap((category) => category.items);

  const onOptionSubmit = (id: string) => {
    const item = shownItems.find((shownItem) => shownItem.id === id);

    if (item?.onAction) {
      item.onAction();
      return;
    }

    if (item?.path) {
      push(item.path);
    }
  };

  const placeholder = match(activePage)
    .with("theme", () => "Search themes…")
    .otherwise(() =>
      isUserAdmin ? "Search documents, users, teams…" : "Type a command or search...",
    );

  return (
    <SearchDialog
      label="Command menu"
      open={isPromptOpen}
      onOpenChange={setOpen}
      overlayClassName={classes.overlay}
      className={classes.dialog}
    >
      <SearchList
        size="lg"
        label={placeholder}
        placeholder={placeholder}
        query={search}
        onQueryChange={setSearch}
        onOptionSubmit={onOptionSubmit}
        onEscape={goBackOrClose}
        onKeyDown={handleKeyDown}
        resultsKey={`${activePage}:${shownItems.map((item) => item.id).join("|")}`}
        listClassName={classes.list}
        inputProps={{ rightSectionWidth: 56, rightSectionPointerEvents: "all" }}
        rightSection={
          // Mirrors the escape key: back on sub pages, otherwise close.
          <button type="button" onClick={goBackOrClose} className={classes.escButton}>
            esc
          </button>
        }
        header={
          activePage === null && (
            <div className={classes.chips}>
              <PromptChip
                label="All"
                count={formatChipCount(totalAllCount, isAllCountCapped)}
                isActive={effectiveChip === "all"}
                onSelect={() => setActiveChip("all")}
              />

              {categories
                .filter((category) => category.chipCount !== null)
                .map((category) => (
                  <PromptChip
                    key={category.id}
                    label={category.label}
                    count={formatChipCount(category.chipCount ?? 0, category.isCapped)}
                    isActive={effectiveChip === category.id}
                    isGlobal={category.isGlobal}
                    onSelect={() => setActiveChip(category.id)}
                  />
                ))}
            </div>
          )
        }
        footer={
          <div className={classes.footer}>
            <div className={classes.hints}>
              <span className={classes.inlineGroup}>
                <PromptKbd>↑</PromptKbd>
                <PromptKbd>↓</PromptKbd>
                Navigate
              </span>
              <span className={classes.inlineGroup}>
                <PromptKbd>↵</PromptKbd>
                Open
              </span>
              <span className={classes.inlineGroup}>
                <PromptKbd>esc</PromptKbd>
                {activePage === null ? <>Close</> : <>Back</>}
              </span>
            </div>

            <span className={classes.count}>
              {hasValidSearch
                ? isVisibleCountCapped
                  ? totalVisibleCount === 1
                    ? `≥${totalVisibleCount} result`
                    : `≥${totalVisibleCount} results`
                  : totalVisibleCount === 1
                    ? `${totalVisibleCount} result`
                    : `${totalVisibleCount} results`
                : totalVisibleCount === 1
                  ? `${totalVisibleCount} item`
                  : `${totalVisibleCount} items`}
            </span>
          </div>
        }
      >
        {activePage === null && (
          <>
            {isSearchLoading && (
              // The single loading state, replacing the results while any
              // search is in flight. As tall as the no results state below
              // so swapping between them doesn't change the height of the
              // prompt.
              <div className={classes.loading}>
                <SkeletonRows count={3} avatar={34} lines={[180, 120]} spacing="sm" />
              </div>
            )}

            {!isSearchLoading &&
              visibleCategories.map((category) => (
                <SearchGroup
                  key={category.id}
                  label={
                    category.isGlobal ? (
                      <span className={classes.inlineGroup}>
                        <GlobeIcon aria-hidden="true" size={12} weight="bold" />
                        <VisuallyHidden component="span">Global </VisuallyHidden>
                        {category.label}
                      </span>
                    ) : (
                      category.label
                    )
                  }
                  className={classes.group}
                  labelClassName={classes.groupLabel}
                >
                  {category.items.map((item) => (
                    <PromptOption key={item.id} item={item} query={trimmedSearch} />
                  ))}
                </SearchGroup>
              ))}

            {showSearchError && totalVisibleCount > 0 && (
              // Partial failure: the results from the searches that
              // succeeded stay visible, flagged as incomplete.
              <div className={classes.partialError}>
                Some searches failed — results may be incomplete.
              </div>
            )}

            {showSearchError && totalVisibleCount === 0 && (
              // Total failure: an honest error state instead of a
              // misleading "No results", height-matched to it so the
              // prompt doesn't jump.
              <div className={classes.state}>
                <div className={classes.stateTitle}>Something went wrong</div>
                <div className={classes.stateDescription}>
                  We couldn’t complete the search. Try again.
                </div>
              </div>
            )}

            {showNoResults && (
              <div className={classes.state}>
                <div className={classes.stateTitle}>No results for “{trimmedSearch}”</div>
                <div className={classes.stateDescription}>
                  Try a different search or switch category.
                </div>
              </div>
            )}
          </>
        )}

        {activePage === "theme" && (
          <>
            <PromptOption item={backItem} query="" />

            <SearchGroup
              label="Theme"
              className={classes.group}
              labelClassName={classes.groupLabel}
            >
              {themeItems.map((item) => (
                <PromptOption key={item.id} item={item} query={trimmedSearch} />
              ))}
            </SearchGroup>
          </>
        )}
      </SearchList>
    </SearchDialog>
  );
};

const PromptChip = ({
  label,
  count,
  isActive,
  isGlobal = false,
  onSelect,
}: {
  label: string;
  count: string;
  isActive: boolean;
  isGlobal?: boolean;
  onSelect: () => void;
}) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      // Keeps the focus in the search, so the arrow keys and Enter still reach the results.
      onMouseDown={(event) => event.preventDefault()}
      aria-pressed={isActive}
      className={classes.chip}
    >
      {isGlobal && (
        <>
          <GlobeIcon aria-hidden="true" size={14} />
          <VisuallyHidden component="span">Global </VisuallyHidden>
        </>
      )}
      {label}
      <span className={classes.chipCount}>{count}</span>
    </button>
  );
};

const PromptKbd = ({ children }: { children: React.ReactNode }) => {
  return <span className={classes.kbd}>{children}</span>;
};

const HighlightedText = ({ text, query }: { text: string; query: string }) => {
  if (!query) {
    return <>{text}</>;
  }

  const index = text.toLowerCase().indexOf(query.toLowerCase());

  if (index === -1) {
    return <>{text}</>;
  }

  return (
    <>
      {text.slice(0, index)}
      <mark className={classes.highlight}>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
};

const PromptOption = ({ item, query }: { item: PromptItem; query: string }) => {
  const content = (
    <>
      <span className={classes.itemIcon} data-initials={Boolean(item.initials)}>
        {item.initials ? item.initials : item.icon && <item.icon size={16} />}
      </span>

      <span className={classes.itemText}>
        <span className={classes.itemLabel}>
          <HighlightedText text={item.label} query={query} />
        </span>
        {item.sublabel && (
          <span className={classes.itemSublabel}>
            <HighlightedText text={item.sublabel} query={query} />
          </span>
        )}
      </span>

      {item.shortcut && <span className={classes.itemShortcut}>{item.shortcut}</span>}

      {item.isChecked && <CheckIcon size={16} className={classes.itemCheck} />}

      <span className={classes.itemEnter}>
        <ArrowBendDownLeftIcon size={12} weight="bold" />
      </span>
    </>
  );

  return (
    <SearchOption value={item.id} className={classes.item}>
      {item.path ? (
        <Link
          href={toHref(item.path)}
          tabIndex={-1}
          className={classes.itemLink}
          onClick={(event) => {
            // Let the browser handle modified clicks natively, such as opening
            // the link in a new tab, without navigating or closing the prompt.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
              event.stopPropagation();
              return;
            }

            // Plain clicks bubble to the option, which navigates and closes
            // the prompt.
            event.preventDefault();
          }}
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </SearchOption>
  );
};

const THEMES = [
  { id: "theme-light", label: "Light Mode", icon: SunIcon, theme: Theme.LIGHT },
  { id: "theme-dark", label: "Dark Mode", icon: MoonIcon, theme: Theme.DARK },
  { id: "theme-system", label: "System Theme", icon: MonitorIcon, theme: null },
] as const;
