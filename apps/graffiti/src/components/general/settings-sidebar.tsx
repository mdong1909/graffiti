import type { SettingsNavItem, SettingsNavScope } from '@graffiti/lib/utils/settings-nav';
import { Button } from '@graffiti/ui/primitives/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@graffiti/ui/primitives/collapsible';
import { CaretRightIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { toHref } from '~/client/href';

import classes from './settings-sidebar.module.css';

export type SettingsSidebarProps = {
  children: ReactNode;
  'data-testid'?: string;
};

export const SettingsSidebar = ({ children, 'data-testid': testId }: SettingsSidebarProps) => {
  return (
    <aside className={classes.sidebar} data-testid={testId}>
      {children}
    </aside>
  );
};

export type SettingsSidebarGroupProps = {
  heading: ReactNode;
  switcher?: ReactNode;
  items: Array<SettingsNavItem>;

  /**
   * The item for the current page, from `findActiveSettingsNav`. May belong to another group.
   */
  activeItem: SettingsNavItem | null;
  scope: SettingsNavScope;
  emptyState?: ReactNode;
};

export const SettingsSidebarGroup = ({
  heading,
  switcher,
  items,
  activeItem,
  scope,
  emptyState,
}: SettingsSidebarGroupProps) => {
  const grouped = groupNavEntries(items);

  return (
    <div className={classes.group} data-testid="settings-sidebar-group">
      <div className={classes.heading}>{heading}</div>
      {switcher && <div className={classes.switcher}>{switcher}</div>}

      {items.length === 0 && emptyState}

      <nav className={classes.nav}>
        {grouped.map((entry) => {
          if (entry.kind === 'flat') {
            return (
              <NavItemLink
                key={`${entry.item.key}-${entry.item.path}`}
                item={entry.item}
                isActive={entry.item === activeItem}
                scope={scope}
              />
            );
          }

          return (
            <CollapsibleNavSection
              key={`${entry.parent.key}-${entry.parent.path}`}
              parent={entry.parent}
              childItems={entry.children}
              activeItem={activeItem}
              scope={scope}
            />
          );
        })}
      </nav>
    </div>
  );
};

type NavItemLinkProps = {
  item: SettingsNavItem;
  isActive: boolean;
  scope: SettingsNavScope;
};

const NavItemLink = ({ item, isActive, scope }: NavItemLinkProps) => {
  return (
    <Button variant="ghost" size="sm" className={classes.navItem} data-active={isActive} asChild>
      <Link
        href={toHref(item.path)}
        aria-current={isActive ? 'page' : undefined}
        data-testid={`settings-nav-${scope}-${item.key}`}
      >
        {item.icon && <item.icon size={16} weight={isActive ? 'duotone' : 'regular'} className={classes.navIcon} />}
        {item.label}
      </Link>
    </Button>
  );
};

type CollapsibleNavSectionProps = {
  parent: SettingsNavItem;
  childItems: Array<SettingsNavItem>;
  activeItem: SettingsNavItem | null;
  scope: SettingsNavScope;
};

const CollapsibleNavSection = ({ parent, childItems, activeItem, scope }: CollapsibleNavSectionProps) => {
  const hasActiveChild = activeItem !== null && childItems.includes(activeItem);

  const [isOpen, setIsOpen] = useState(hasActiveChild);

  // Auto-open when navigating to a sub-route. Closing while on a sub-route is
  // respected (state stays closed) until the user navigates away and back.
  useEffect(() => {
    if (hasActiveChild) {
      setIsOpen(true);
    }
  }, [hasActiveChild]);

  const ParentIcon = parent.icon ? parent.icon : null;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={classes.navItem}
          // Emphasises the parent when one of its children is the active page.
          data-has-active-child={hasActiveChild}
          data-testid={`settings-nav-${scope}-${parent.key}`}
          aria-expanded={isOpen}
        >
          {ParentIcon && (
            <ParentIcon size={16} weight={hasActiveChild ? 'duotone' : 'regular'} className={classes.navIcon} />
          )}
          {parent.label}
          <CaretRightIcon size={16} className={classes.chevron} data-open={isOpen} />
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className={classes.subNav}>
          {childItems.map((child) => (
            <NavItemLink
              key={`${child.key}-${child.path}`}
              item={child}
              isActive={child === activeItem}
              scope={scope}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

type GroupedNavEntry =
  | { kind: 'flat'; item: SettingsNavItem }
  | { kind: 'collapsible'; parent: SettingsNavItem; children: Array<SettingsNavItem> };

/**
 * Walk a flat item list and group consecutive `isSubNav` items under their preceding
 * `isSubNavParent`. Anything else renders as a flat entry.
 */
const groupNavEntries = (items: Array<SettingsNavItem>): Array<GroupedNavEntry> => {
  const entries: Array<GroupedNavEntry> = [];
  let currentCollapsible: { parent: SettingsNavItem; children: Array<SettingsNavItem> } | null = null;

  for (const item of items) {
    if (item.isSubNavParent) {
      currentCollapsible = { parent: item, children: [] };
      entries.push({ kind: 'collapsible', ...currentCollapsible });
      continue;
    }

    if (item.isSubNav && currentCollapsible) {
      currentCollapsible.children.push(item);
      continue;
    }

    currentCollapsible = null;
    entries.push({ kind: 'flat', item });
  }

  return entries;
};
