import { isExternalHref } from "@graffiti/shared/links.ts";
import { ActionChoiceItems } from "@graffiti/ui/ActionChoiceItems";
import { actionLabel } from "@graffiti/ui/actions";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { AppLink } from "@graffiti/ui/AppLink";
import { AuditButton } from "@graffiti/ui/AuditButton";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Menu, Stack, Tooltip } from "@mantine/core";
import { ArrowSquareOutIcon, ArrowUpRightIcon, CaretDownIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { createContext, use, useEffect } from "react";
import type { ReactNode } from "react";

import { present } from "./sparseList.ts";
import type { SparseList } from "./sparseList.ts";

import classes from "./EntityPage.module.css";

/**
 * Something a person can do to the thing an `EntityPage` is about: an `Action`, as its right-click
 * menu lists it, with what its button needs.
 */
export type EntityPageAction = Action & {
  /** The button's words, when its mark and arrow say the rest: "Backstage" for Open in Backstage. */
  short?: string | undefined;
  /**
   * It opens the same thing, or what's written or said about it, in another app. A page lists each
   * one it has, and two or more become one Open in button with a menu of them, `short` their names
   * there. While its `href` isn't known, that button holds its place.
   */
  elsewhere?: boolean | undefined;
  /** The button's mark at 14px, like a service's own; the action's icon when left out. */
  mark?: ReactNode | undefined;
  /** It's running, so the button waits. */
  pending?: boolean | undefined;
  /** What the button says while `pending`: "Archiving…". */
  loadingLabel?: string | undefined;
  /** What an audited action records and who it tells, a sentence: the button's tip. */
  audit?: string | undefined;
  /**
   * Why it can't be done here, a sentence: the button is dashed with this as its tip, and `href`
   * leads to where that's explained.
   */
  unavailable?: string | undefined;
  /** The button's `data-tour` name, for a tour that points at it. */
  tour?: string | undefined;
};

/** The most that get a button; the rest are in the ⋯ menu. */
const BUTTONS_MAX = 2;

/**
 * Whether an action gets a button. What can't be undone stays in the menu, and so does copying,
 * unless it's the page's `primary` action: an emoji's name is what people come to its page for.
 */
function takesButton(action: EntityPageAction): boolean {
  return (
    action.group !== "destructive" && (action.copy === undefined || action.group === "primary")
  );
}

/** The most of a page's other apps that a right-click menu lists on their own, not in a submenu. */
const OPEN_IN_INLINE_MAX = 2;

interface EntityPageActionLists {
  row: ReadonlyArray<EntityPageAction>;
  menu: ReadonlyArray<EntityPageAction>;
}

/**
 * A page's actions as its row draws them and as its right-click menu lists them, with every way to
 * open it elsewhere gathered where the first of them is. Both come from the page's one list.
 */
function gatherOpenIn(actions: ReadonlyArray<EntityPageAction>): EntityPageActionLists {
  const elsewhere = actions.filter((action) => action.elsewhere);
  const first = elsewhere[0];
  const known = elsewhere.every(({ href }) => href !== undefined);
  if (!first || (elsewhere.length === 1 && known)) {
    return { row: actions, menu: actions };
  }
  const openIn: EntityPageAction = {
    label: fbs(
      "Open in",
      "Button on the page of a person, team, service, or ticket that opens a menu of the other apps it’s in, and that menu’s name in the page’s right-click menu",
    ),
    icon: ArrowSquareOutIcon,
    group: "open",
    choices: elsewhere.flatMap(({ short, label, icon, mark, href }) =>
      href === undefined ? [] : [{ label: short ?? label, icon, mark, href }],
    ),
  };
  const row = actions.flatMap((action) =>
    action === first ? [openIn] : action.elsewhere ? [] : [action],
  );
  return {
    row,
    menu: known && elsewhere.length > OPEN_IN_INLINE_MAX ? row : actions.filter(leadsSomewhere),
  };
}

/** Whether a way to open it elsewhere knows where that is yet. */
function leadsSomewhere(action: EntityPageAction): boolean {
  return !action.elsewhere || action.href !== undefined;
}

/** Tells the `EntityPage` around a row which actions it has, for the column's right-click menu. */
export const EntityPageMenuContext = createContext<
  ((actions: ReadonlyArray<EntityPageAction>) => void) | null
>(null);

/**
 * An `EntityPage`'s one row of actions: the first two as buttons of one width, the rest in a ⋯
 * after them. Its other apps share one Open in button, or have the button when there's only one. A
 * page passes its actions as data; draw this yourself only for actions that load on their own,
 * behind a `Pending`, and pass that as the page's `actions`.
 */
export function EntityPageActions({
  actions: given,
  error,
}: {
  actions: SparseList<EntityPageAction>;
  /** Why the last one didn't work, under the row. */
  error?: string | null | undefined;
}) {
  const { row: actions } = gatherOpenIn(present(given));
  const list = use(EntityPageMenuContext);
  useEffect(() => {
    list?.(gatherOpenIn(present(given)).menu);
    return () => list?.([]);
  }, [list, given]);
  const buttons = actions.filter(takesButton).slice(0, BUTTONS_MAX);
  const rest = actions.filter((action) => !buttons.includes(action));
  return actions.length === 0 ? null : (
    <Stack gap={6}>
      <div className={classes.actions} data-pair={buttons.length === BUTTONS_MAX || undefined}>
        {buttons.map((action) => (
          <EntityPageActionButton key={action.label} action={action} />
        ))}
        {rest.length > 0 && <ActionsButton actions={() => rest} variant="default" />}
      </div>
      <ControlNote>{error}</ControlNote>
    </Stack>
  );
}

function EntityPageActionButton({ action }: { action: EntityPageAction }) {
  const { icon: ActionIcon, href, onSelect, choices, pending = false } = action;
  const label = actionLabel(action);
  const mark = action.mark ?? <ActionIcon size={14} />;
  const shared = {
    size: "xs",
    variant: "default",
    leftSection: mark,
    children: action.short ?? label,
    loading: pending,
    className: classes.action,
    "data-tour": action.tour,
    ...(action.short !== undefined && { "aria-label": label }),
  } as const;
  if (action.copy !== undefined) {
    return (
      <CopyButton
        withText
        value={action.copy}
        label={action.short ?? label}
        className={classes.action}
        onCopied={onSelect}
      />
    );
  }
  if (action.audit !== undefined) {
    return (
      <AuditButton
        mark={mark}
        note={action.audit}
        className={classes.action}
        data-tour={action.tour}
        loading={pending}
        loadingLabel={action.loadingLabel}
        onClick={onSelect}
      >
        {action.short ?? label}
      </AuditButton>
    );
  }
  if (choices) {
    return (
      <Menu position="bottom-start" width={240} shadow="md">
        <Menu.Target>
          <Button
            {...shared}
            // None known yet: it holds its place.
            disabled={choices.length === 0}
            rightSection={<CaretDownIcon size={12} aria-hidden />}
          />
        </Menu.Target>
        <Menu.Dropdown>
          <ActionChoiceItems choices={choices} />
        </Menu.Dropdown>
      </Menu>
    );
  }
  if (action.unavailable !== undefined) {
    return (
      <Tooltip label={action.unavailable} multiline w={280} openDelay={150} position="bottom-start">
        <Button
          {...shared}
          component={AppLink}
          href={href ?? ""}
          aria-label={action.unavailable}
          className={`${classes.action} ${classes.unavailable}`}
        />
      </Tooltip>
    );
  }
  if (href !== undefined) {
    return (
      <Button
        {...shared}
        component={AppLink}
        href={href}
        onClick={onSelect}
        rightSection={
          isExternalHref(href) && (
            <ArrowUpRightIcon
              size={12}
              weight="bold"
              color="var(--mantine-color-dimmed)"
              aria-hidden
            />
          )
        }
      />
    );
  }
  // One that does nothing yet is a link whose address the page hasn't loaded: it holds its place.
  return (
    <LoadingButton
      {...shared}
      loadingLabel={action.loadingLabel}
      disabled={!onSelect}
      onClick={onSelect}
    />
  );
}
