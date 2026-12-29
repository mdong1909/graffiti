import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { EditSurface } from "@graffiti/ui/EditSurface";
import { EditVeil } from "@graffiti/ui/EditVeil";
import { FactGrid } from "@graffiti/ui/FactGrid";
import type { FactGroup } from "@graffiti/ui/FactGrid";
import { PlaceholderText, usePlaceholder } from "@graffiti/ui/loading/Placeholder";
import { Sections } from "@graffiti/ui/Sections";
import { SideColumnLayout } from "@graffiti/ui/SideColumnLayout";
import { Anchor, Container, Text, Title } from "@mantine/core";
import { fbs } from "fbtee";
import { Children, Fragment, useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { PartBoundary } from "../errors/PartBoundary.tsx";
import { EntityPageActions, EntityPageMenuContext } from "./EntityPageActions.tsx";
import type { EntityPageAction } from "./EntityPageActions.tsx";
import { PageAccentWash } from "./PageAccentWash.tsx";
import { PAGE_WIDTH_SIZE } from "./pageWidth.ts";
import type { SparseList } from "./sparseList.ts";

import classes from "./EntityPage.module.css";

export interface EntityColumnProps {
  /** Its mark, photo, or icon: 56px for a team, 80px for a person, a `Mark` at `lg` for the rest. */
  mark: ReactNode;
  /** Its name, the page's heading. `undefined` inside a `Placeholder` draws a bar. */
  title: ReactNode;
  /**
   * The ID people paste for it (`FLOW-412`, `+checkout`), drawn only where it isn't the title.
   * Never a word for its kind: the mark says that.
   */
  handle?: string | null | undefined;
  /** Its state, after the ID: a `Badge` or two. */
  badge?: ReactNode | undefined;
  /**
   * What it is in a sentence or two; past three lines, the rest is behind a More. Leave it out on a
   * page that never has one, so nothing holds its place.
   */
  about?: string | null | undefined;
  /**
   * What's known about it, each led by its mark, in groups that answer one question: whose it is,
   * then where and when, then how to reach it. The most asked about comes first.
   */
  facts: ReadonlyArray<FactGroup>;
  /**
   * What a person can do to it, the most used first, and every other app it's in (`elsewhere`),
   * which share one Open in button. The first two are buttons and the rest are in a ⋯; a
   * right-click on the column lists them all. Actions that load on their own are an
   * `EntityPageActions` behind a `Pending`.
   */
  actions?: SparseList<EntityPageAction> | ReactElement | undefined;
  /**
   * While the thing is being edited, the fields that take the place of its facts and actions, with
   * Done among them. The rest of the page sets back behind a veil until it's nothing again.
   */
  editing?: ReactNode | undefined;
  /**
   * Draws the heading and `about` inside something of the page's own, the name under the mark, like
   * the monitor some people's profiles have. For a flourish, never for another layout.
   */
  frame?: ((heading: ReactElement) => ReactNode) | undefined;
}

export type EntityPageProps = {
  /**
   * A person's or a team's `#rrggbb`, or an accent's name: the page's accent, and a wash of it from
   * the top.
   */
  color?: string | null | undefined;
  /** Keeps the app's own accent on buttons and other controls, so `color` is only the wash. */
  washOnly?: boolean | undefined;
  /** What it's made of, as `Section`s: a team's members, a service's dependencies. */
  children?: ReactNode | undefined;
} & (
  | (EntityColumnProps & { column?: undefined })
  | {
      /**
       * Its side column where that loads after the rest of the page, as from another app: an
       * `EntityColumn` in a `PagePart`, whose fallback is the same column with what's known. The
       * sections beside it stay as they are when it comes.
       */
      column: ReactElement;
    }
);

/**
 * The page of one thing: a person, a team, a service, a ticket. One side column says what it is,
 * the same way on every page: its mark and name, its facts in one grid, then one row of actions.
 * The wide column beside it holds what it's made of. The column stays in view as the page scrolls;
 * on a phone it comes first.
 *
 * A page hands over data and never draws the column: a fact that isn't a mark and a few words is a
 * `Section`. The header's tool name leads back to where the page was opened from.
 *
 * Each section, fact, and action it's given stands alone: one whose own record is missing, or kept
 * from the viewer, is left out, and never turns the page into its "missing" screen.
 */
export function EntityPage(props: EntityPageProps) {
  const { color, washOnly, children } = props;
  const veiled = props.column === undefined && Boolean(props.editing);
  // What the row lists, once it's drawn: its data here, or whatever it loads.
  const [menu, setMenu] = useState<ReadonlyArray<EntityPageAction>>([]);
  const page = (
    <Container size={PAGE_WIDTH_SIZE.wide} w="100%" py="xl">
      <SideColumnLayout
        side={
          // Around the column whether or not it's edited, so nothing in it is drawn again.
          <EditSurface active={veiled}>
            <ContextMenu actions={() => menu} enabled={!veiled && menu.length > 0}>
              <EntityPageMenuContext value={setMenu}>
                {props.column === undefined ? <EntityColumn {...props} /> : props.column}
              </EntityPageMenuContext>
            </ContextMenu>
          </EditSurface>
        }
        sideWidth={280}
        gap={56}
        sticky={!veiled}
      >
        <Sections data-level-lists>{Children.map(children, partAlone)}</Sections>
      </SideColumnLayout>
    </Container>
  );
  const veil = veiled && <EditVeil />;
  return color ? (
    <PageAccentWash color={color} washOnly={washOnly} className={classes.page}>
      {veil}
      {page}
    </PageAccentWash>
  ) : (
    <div className={classes.page}>
      {veil}
      {page}
    </div>
  );
}

/**
 * What the thing is, in its page's side column: its mark and name, its facts, then its actions. An
 * `EntityPage` draws it from its own props, and takes one as `column` where it loads by itself.
 */
export function EntityColumn(props: EntityColumnProps) {
  const { mark, title, handle, badge, about, facts, actions, editing, frame } = props;
  const heading = (
    <>
      <div className={classes.heading}>
        <div className={classes.mark}>{mark}</div>
        <div className={classes.name}>
          <Title order={1} className={classes.title}>
            <PlaceholderText width={140}>
              {typeof title === "string" ? betweenWords(title) : title}
            </PlaceholderText>
          </Title>
          <div className={classes.under} data-badge={badge ? true : undefined}>
            {handle && handle !== title && (
              <Text size="sm" c="dimmed">
                {handle}
              </Text>
            )}
            {badge}
          </div>
        </div>
      </div>
      {"about" in props && <EntityAbout about={about} />}
    </>
  );
  return (
    <div className={classes.column}>
      {frame ? frame(<div className={classes.framed}>{heading}</div>) : heading}
      {editing || (
        <>
          <div className={classes.facts} data-framed={frame ? true : undefined}>
            <FactGrid groups={facts.map((group) => group.map(factAlone))} />
          </div>
          {isList(actions) ? (
            <EntityPageActions actions={actions} />
          ) : (
            actions && <PartBoundary>{actions}</PartBoundary>
          )}
        </>
      )}
    </div>
  );
}

/** One section of the page, whose missing record leaves out that section alone. */
function partAlone(part: ReactNode): ReactNode {
  return part ? <PartBoundary>{part}</PartBoundary> : part;
}

/** A fact whose missing record leaves out that fact alone. */
function factAlone(fact: FactGroup[number]): FactGroup[number] {
  return fact && fact.value ? { ...fact, value: partAlone(fact.value) } : fact;
}

function isList(actions: EntityColumnProps["actions"]): actions is SparseList<EntityPageAction> {
  return Array.isArray(actions);
}

/**
 * A name written as one word (`CheckoutErrorRateHigh`, `edge/config_store`), which may wrap between
 * the words in it. Anywhere else, one too long for its line would break before its last letter.
 */
function betweenWords(name: string): ReactNode {
  return /\s/.test(name)
    ? name
    : name.split(/(?<=[a-z\d])(?=[A-Z])|(?<=[A-Za-z\d][_/.:])(?=[^_/.:])/).map((word, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {word}
        </Fragment>
      ));
}

/** A few lines on what it is, cut at three with the rest a click away. */
function EntityAbout({ about }: { about: string | null | undefined }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const text = ref.current;
    if (!text || open) {
      return;
    }
    const observer = new ResizeObserver(() => setCut(text.scrollHeight > text.clientHeight + 1));
    observer.observe(text);
    return () => observer.disconnect();
  }, [about, open]);
  const placeholder = usePlaceholder();
  if (!about) {
    return about === undefined && placeholder ? (
      <Text size="sm">
        <PlaceholderText width="85%" />
      </Text>
    ) : null;
  }
  return (
    <div>
      <Text ref={ref} size="sm" className={classes.about} data-clamped={!open || undefined}>
        {about}
      </Text>
      {(cut || open) && (
        <Anchor component="button" type="button" size="sm" onClick={() => setOpen(!open)}>
          {open
            ? fbs("Less", "Button that shortens what a team or service is, at its page's top")
            : fbs(
                "More",
                "Button that shows the rest of what a team or service is, at its page's top",
              )}
        </Anchor>
      )}
    </div>
  );
}
