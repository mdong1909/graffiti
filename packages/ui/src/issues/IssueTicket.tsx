import { Stack, Title } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./IssueTicket.module.css";

type IssueFact = {
  label: string;
  value: ReactNode;
  /** Not a button, whose words start inside its padding. */
  isPlain?: boolean;
};

type IssueTicketProps = {
  /** Leave it out in a panel, which has it in its header. */
  title?: string;
  /** Over the page, with the way back. */
  header?: ReactNode;
  /** Ones without a value are left out. */
  facts: ReadonlyArray<IssueFact>;
  /** Stays in reach at the bottom: the box for an update. */
  foot: ReactNode;
  children: ReactNode;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const IssueTicket = ({ title, header, facts, foot, children }: IssueTicketProps) => (
  <article className={classes.root} aria-label={title}>
    {header}

    <div className={classes.scroll}>
      <div className={classes.ticket} data-untitled={title === undefined || undefined}>
        {title !== undefined && (
          <Title order={2} size="h2" className={classes.title}>
            {title}
          </Title>
        )}

        <dl className={classes.facts}>
          {facts.map(
            ({ label, value, isPlain }) =>
              Boolean(value) && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd data-plain={isPlain || undefined}>{value}</dd>
                </div>
              ),
          )}
        </dl>

        <Stack gap="lg" className={classes.main}>
          {children}
        </Stack>
      </div>
    </div>

    <div className={classes.foot}>{foot}</div>
  </article>
);
