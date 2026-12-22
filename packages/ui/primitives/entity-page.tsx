import { Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { FactGrid, visibleFactGroups } from "./fact-grid";
import type { FactGroup } from "./fact-grid";
import { Sections } from "./section";

import classes from "./entity-page.module.css";

export type EntityPageProps = {
  /** What kind of thing it is: a `Mark` at `lg`, or an avatar of that size. */
  mark: ReactNode;
  /** Its name, the page's h1. */
  title: ReactNode;
  /** The ID people paste for it, under the title. Never a word for its kind: the mark says that. */
  handle?: ReactNode;
  /** Its state, after the handle: a `Badge` or two. */
  badge?: ReactNode;
  /** What it is, or where it stands, in a sentence or two. */
  about?: ReactNode;
  /** What's known about it, in groups that each answer one question; empty facts are left out. */
  facts: ReadonlyArray<FactGroup>;
  /** What a person can do to it, the most used first: buttons, then a ⋯ menu. */
  actions?: ReactNode;
  /** What it's made of, as `Section`s. */
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
};

/**
 * Gravity's page of one thing (a document, a user, a team). A side column says what it is, the
 * same way on every page: its mark and name, its facts in one grid, then one row of actions. The
 * wide column beside it holds what it's made of, as sections. The side column stays in view as the
 * page scrolls; on a phone it comes first.
 */
export const EntityPage = ({
  mark,
  title,
  handle,
  badge,
  about,
  facts,
  actions,
  children,
  className,
  "data-testid": testId,
}: EntityPageProps) => {
  const hasFacts = visibleFactGroups(facts).length > 0;

  return (
    <div
      className={className ? `${classes.layout} ${className}` : classes.layout}
      data-testid={testId}
    >
      <div className={classes.columns}>
        <aside className={classes.side}>
          <div className={classes.heading}>
            <div className={classes.mark}>{mark}</div>

            <div className={classes.name}>
              <Title order={1} className={classes.title}>
                {title}
              </Title>

              {(handle || badge) && (
                <div className={classes.under}>
                  {handle && (
                    <Text component="span" size="sm" c="dimmed" className={classes.handle}>
                      {handle}
                    </Text>
                  )}
                  {badge}
                </div>
              )}
            </div>
          </div>

          {about && (
            <Text size="sm" c="dimmed" className={classes.about}>
              {about}
            </Text>
          )}

          {hasFacts && <FactGrid groups={facts} className={classes.facts} />}

          {actions && <div className={classes.actions}>{actions}</div>}
        </aside>

        <Sections className={classes.main}>{children}</Sections>
      </div>
    </div>
  );
};
