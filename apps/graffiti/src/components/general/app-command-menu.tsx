import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { DOCUMENTS_PAGE_SHORTCUT, SETTINGS_PAGE_SHORTCUT } from '@graffiti/lib/constants/keyboard-shortcuts';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@graffiti/ui/primitives/command';
import { Dialog, DialogContent } from '@graffiti/ui/primitives/dialog';
import { VisuallyHidden } from '@mantine/core';
import {
  ArrowBendDownLeftIcon,
  ArrowLeftIcon,
  CheckIcon,
  CircleNotchIcon,
  FileTextIcon,
  GearIcon,
  GlobeIcon,
  KeyIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
  UserIcon,
} from '@phosphor-icons/react';
import { Link, useRouter } from '@void/react';
import { defaultFilter as commandScore } from 'cmdk';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { Theme, useTheme } from 'remix-themes';
import { match } from 'ts-pattern';
import { toHref } from '~/client/href';

import { useOptionalCurrentTeam } from '~/providers/team';

import { useDocumentSearch } from '~/client/envelope/use-document-search';
import type { PromptCategory, PromptItem } from './app-command-menu.types';

import { useAdminSearchCategories } from './use-admin-search-categories';
import classes from './app-command-menu.module.css';

/**
 * The maximum number of results the personal document search returns.
 */
const PERSONAL_SEARCH_RESULTS_CAP = 20;

/**
 * The minimum score for a hardcoded item to count as a fuzzy match.
 */
const MIN_FUZZY_SCORE = 0.1;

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
  const [search, setSearch] = useState('');
  const [activePage, setActivePage] = useState<'theme' | null>(null);
  const [activeChip, setActiveChip] = useState('all');
  const [commandValue, setCommandValue] = useState('');

  // Support both controlled and uncontrolled usage.
  const isPromptOpen = open ?? isOpen;

  const debouncedSearch = useDebouncedValue(search, 200);
  const trimmedSearch = debouncedSearch.trim();

  // cmdk keeps a stale selection value behind when the entire result list is
  // replaced, which prevents it from auto selecting the first new result.
  // Controlling the value and clearing it whenever the query changes makes
  // cmdk reliably select the first item once the new results register.
  useEffect(() => {
    setCommandValue('');
  }, [debouncedSearch, activePage]);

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

  // Hide the page scrollbar while the prompt is open. Radix's scroll lock
  // blocks wheel and touch scrolling, but the page scrolls on the root
  // element so its scrollbar stays visible and draggable.
  useEffect(() => {
    if (!isPromptOpen) {
      return;
    }

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    const previousOverflow = document.documentElement.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';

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
        setActiveChip('all');
        setSearch('');
        setCommandValue('');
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

  const goToPage = useCallback((page: 'theme') => {
    setActivePage(page);
    setSearch('');
  }, []);

  // Fall back to the first available team so the default view always shows
  // the document page links, even outside a team context such as the
  // admin pages.
  const teamUrl = useMemo(() => currentTeam?.url || teams[0]?.url || null, [currentTeam, teams]);

  // Fuzzy match and rank the hardcoded items using the same scorer cmdk uses
  // internally, so abbreviations like "setg" still match "Settings".
  const filterBySearch = useCallback(
    (items: Array<PromptItem>) => {
      if (!hasValidSearch) {
        return items;
      }

      return items
        .flatMap((item) => {
          const score = commandScore(item.label, trimmedSearch);

          return score >= MIN_FUZZY_SCORE ? [{ item, score }] : [];
        })
        .sort((a, b) => b.score - a.score)
        .map(({ item }) => item);
    },
    [hasValidSearch, trimmedSearch],
  );

  const categories = useMemo(() => {
    const documentPageLinks: Array<PromptItem> = teamUrl
      ? [
          {
            id: 'documents-all',
            label: 'All documents',
            path: `/t/${teamUrl}/documents?status=ALL`,
            icon: FileTextIcon,
            shortcut: DOCUMENTS_PAGE_SHORTCUT.replace('+', ''),
          },
          {
            id: 'documents-draft',
            label: 'Draft documents',
            path: `/t/${teamUrl}/documents?status=DRAFT`,
            icon: FileTextIcon,
          },
          {
            id: 'documents-completed',
            label: 'Completed documents',
            path: `/t/${teamUrl}/documents?status=COMPLETED`,
            icon: FileTextIcon,
          },
          {
            id: 'documents-pending',
            label: 'Pending documents',
            path: `/t/${teamUrl}/documents?status=PENDING`,
            icon: FileTextIcon,
          },
          {
            id: 'documents-inbox',
            label: 'Inbox documents',
            path: `/t/${teamUrl}/documents?status=INBOX`,
            icon: FileTextIcon,
          },
        ]
      : [];

    const settingsLinks: Array<PromptItem> = [
      {
        id: 'settings-main',
        label: 'Settings',
        path: '/settings/profile',
        icon: GearIcon,
        shortcut: SETTINGS_PAGE_SHORTCUT.replace('+', ''),
      },
      { id: 'settings-profile', label: 'Profile', path: '/settings/profile', icon: UserIcon },
      { id: 'settings-password', label: 'Password', path: '/settings/security', icon: KeyIcon },
      { id: 'settings-theme', label: 'Change theme', icon: PaletteIcon, onAction: () => goToPage('theme') },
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
        id: 'documents',
        label: 'Documents',
        items: documentItems,
        count: documentItems.length,
        chipCount: personalDocumentItems.length > 0 ? personalDocumentItems.length : null,
        isCapped: personalDocumentItems.length >= PERSONAL_SEARCH_RESULTS_CAP,
        isGlobal: false,
      },
      {
        id: 'settings',
        label: 'Settings',
        items: settingsItems,
        count: settingsItems.length,
        chipCount: settingsItems.length,
        isCapped: false,
        isGlobal: false,
      },
    ];

    return allCategories.filter((category) => category.items.length > 0);
  }, [teamUrl, hasValidSearch, searchDocumentsData, adminSearchCategories, filterBySearch, goToPage]);

  const effectiveChip = categories.some((category) => category.id === activeChip && category.chipCount !== null)
    ? activeChip
    : 'all';

  const visibleCategories =
    effectiveChip === 'all' ? categories : categories.filter((category) => category.id === effectiveChip);

  const totalVisibleCount = visibleCategories.reduce((total, category) => total + category.count, 0);
  const isVisibleCountCapped = visibleCategories.some((category) => category.isCapped);

  const totalAllCount = categories.reduce((total, category) => total + category.count, 0);
  const isAllCountCapped = categories.some((category) => category.isCapped);

  const isAnySearchFetching = isFetchingDocuments || isFetchingAdminSearch;

  const hasSearchError = isDocumentsSearchError || isAdminSearchError;

  const goToSettings = useCallback(() => push('/settings/profile'), [push]);
  const goToDocuments = useCallback(() => {
    if (teamUrl) {
      push(`/t/${teamUrl}/documents?status=ALL`);
    }
  }, [push, teamUrl]);

  useHotkeys(['ctrl+k', 'meta+k'], toggleOpen, { preventDefault: true });
  useHotkeys(SETTINGS_PAGE_SHORTCUT, goToSettings);
  useHotkeys(DOCUMENTS_PAGE_SHORTCUT, goToDocuments);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Escape goes to the previous page, or closes the prompt at the root.
    // Backspace goes to the previous page when the search is empty.
    if (event.key === 'Escape' || (event.key === 'Backspace' && !search)) {
      event.preventDefault();

      if (activePage === null) {
        setOpen(false);
      }

      setActivePage(null);
    }
  };

  const isSearchLoading = isAnySearchFetching && hasValidSearch;

  const showSearchError = hasValidSearch && !isAnySearchFetching && hasSearchError;

  const showNoResults = hasValidSearch && totalVisibleCount === 0 && !isAnySearchFetching && !hasSearchError;

  const placeholder = match(activePage)
    .with('theme', () => 'Search themes…')
    .otherwise(() => (isUserAdmin ? 'Search documents, users, teams…' : 'Type a command or search...'));

  return (
    <Dialog open={isPromptOpen} onOpenChange={setOpen}>
      <DialogContent hideClose={true} overlayClassName={classes.overlay} className={classes.dialog}>
        <Command
          shouldFilter={false}
          loop={true}
          value={commandValue}
          onValueChange={setCommandValue}
          onKeyDown={handleKeyDown}
        >
          <div className={classes.inputArea}>
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={placeholder}
              className={classes.input}
            />

            <button
              type="button"
              onClick={() => {
                // Mirror the escape key behaviour: back on sub pages,
                // otherwise close.
                if (activePage !== null) {
                  setActivePage(null);
                  return;
                }

                setOpen(false);
              }}
              className={classes.escButton}
            >
              esc
            </button>
          </div>

          {activePage === null && (
            <div className={classes.chips}>
              <PromptChip
                label="All"
                count={formatChipCount(totalAllCount, isAllCountCapped)}
                isActive={effectiveChip === 'all'}
                onSelect={() => setActiveChip('all')}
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
          )}

          <CommandList className={classes.list}>
            {activePage === null && (
              <>
                {isSearchLoading && (
                  // The single loading state, replacing the results while any
                  // search is in flight. Mirrors the padding and content
                  // height of the no results state below so swapping between
                  // them doesn't change the height of the prompt.
                  <div className={classes.loading}>
                    <div className={classes.loadingInner}>
                      <CircleNotchIcon size={16} className={classes.spinner} />
                    </div>
                  </div>
                )}

                {!isSearchLoading &&
                  visibleCategories.map((category) => (
                    <CommandGroup
                      key={category.id}
                      heading={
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
                    >
                      {category.items.map((item) => (
                        <PromptCommandItem key={item.id} item={item} query={trimmedSearch} push={push} />
                      ))}
                    </CommandGroup>
                  ))}

                {showSearchError && totalVisibleCount > 0 && (
                  // Partial failure: the results from the searches that
                  // succeeded stay visible, flagged as incomplete.
                  <div className={classes.partialError}>Some searches failed — results may be incomplete.</div>
                )}

                {showSearchError && totalVisibleCount === 0 && (
                  // Total failure: an honest error state instead of a
                  // misleading "No results", height-matched to it so the
                  // prompt doesn't jump.
                  <div className={classes.state}>
                    <div className={classes.stateTitle}>Something went wrong</div>
                    <div className={classes.stateDescription}>We couldn’t complete the search. Try again.</div>
                  </div>
                )}

                {showNoResults && (
                  <div className={classes.state}>
                    <div className={classes.stateTitle}>No results for “{trimmedSearch}”</div>
                    <div className={classes.stateDescription}>Try a different search or switch category.</div>
                  </div>
                )}
              </>
            )}

            {activePage === 'theme' && (
              <PromptThemeCommands query={trimmedSearch} push={push} onBack={() => setActivePage(null)} />
            )}
          </CommandList>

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
        </Command>
      </DialogContent>
    </Dialog>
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
    <button type="button" onClick={onSelect} aria-pressed={isActive} className={classes.chip}>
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

const PromptCommandItem = ({
  item,
  query,
  push,
  disabled = false,
}: {
  item: PromptItem;
  query: string;
  push: (_path: string) => void;
  disabled?: boolean;
}) => {
  const { label } = item;

  const onSelect = () => {
    if (item.onAction) {
      item.onAction();
      return;
    }

    if (item.path) {
      push(item.path);
    }
  };

  const content = (
    <>
      <span className={classes.itemIcon} data-initials={Boolean(item.initials)}>
        {item.initials ? item.initials : item.icon && <item.icon size={16} />}
      </span>

      <span className={classes.itemText}>
        <span className={classes.itemLabel}>
          <HighlightedText text={label} query={query} />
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
    <CommandItem value={item.id} onSelect={onSelect} disabled={disabled} className={classes.item}>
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

            // Plain clicks bubble to the CommandItem which navigates and
            // closes the prompt via onSelect.
            event.preventDefault();
          }}
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </CommandItem>
  );
};

const PromptBackCommand = ({ onBack }: { onBack: () => void }) => {
  return (
    <PromptCommandItem
      query=""
      push={() => undefined}
      item={{
        id: 'back',
        label: 'Back',
        icon: ArrowLeftIcon,
        onAction: onBack,
      }}
    />
  );
};

const PromptThemeCommands = ({
  query,
  push,
  onBack,
}: {
  query: string;
  push: (_path: string) => void;
  onBack: () => void;
}) => {
  const [theme, setTheme, metadata] = useTheme();

  const themes = [
    { id: 'theme-light', label: 'Light Mode', icon: SunIcon, theme: Theme.LIGHT },
    { id: 'theme-dark', label: 'Dark Mode', icon: MoonIcon, theme: Theme.DARK },
    { id: 'theme-system', label: 'System Theme', icon: MonitorIcon, theme: null },
  ] as const;

  const visibleThemes = themes.filter((item) => !query || commandScore(item.label, query) >= MIN_FUZZY_SCORE);

  const isThemeChecked = (itemTheme: Theme | null) => {
    if (itemTheme === null) {
      return metadata.definedBy === 'SYSTEM';
    }

    return metadata.definedBy === 'USER' && theme === itemTheme;
  };

  return (
    <>
      <PromptBackCommand onBack={onBack} />

      <CommandGroup heading="Theme" className={classes.group}>
        {visibleThemes.map((item) => (
          <PromptCommandItem
            key={item.id}
            query={query}
            push={push}
            item={{
              id: item.id,
              label: item.label,
              icon: item.icon,
              onAction: () => setTheme(item.theme),
              isChecked: isThemeChecked(item.theme),
            }}
          />
        ))}
      </CommandGroup>
    </>
  );
};
