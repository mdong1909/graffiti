import { NativeSelect, NavLink, Stack, Text } from "@mantine/core";
import { Link, useRouter } from "@void/react";

import type { EmailView } from "./view";
import { getEmailHref } from "./view";

import classes from "./email-list.module.css";

type EmailListProps = {
  emails: ReadonlyArray<{ slug: string; title: string; group: string }>;
  /** The slug of the email that's open. */
  current: string;
  /** Kept from one email to the next. */
  view: EmailView;
};

/** Every email the app sends, under what it's about. */
export const EmailList = ({ emails, current, view }: EmailListProps) => (
  <Stack component="nav" gap="md" aria-label="Emails">
    {groupEmails(emails).map(([group, entries]) => (
      <div key={group}>
        <Text size="xs" c="dimmed" fw={600} px="sm" pb={4}>
          {group}
        </Text>
        {entries.map(({ slug, title }) => (
          <NavLink
            key={slug}
            component={Link}
            href={getEmailHref(slug, view)}
            label={title}
            active={slug === current}
            aria-current={slug === current ? "page" : undefined}
          />
        ))}
      </div>
    ))}
  </Stack>
);

/** The same list as one control, for a page too narrow to have the list beside the email. */
export const EmailPicker = ({ emails, current, view }: EmailListProps) => {
  const router = useRouter();

  return (
    <NativeSelect
      className={classes.picker}
      aria-label="Email"
      value={current}
      data={groupEmails(emails).map(([group, entries]) => ({
        group,
        items: entries.map(({ slug, title }) => ({ value: slug, label: title })),
      }))}
      onChange={(event) => void router.visit(getEmailHref(event.currentTarget.value, view))}
    />
  );
};

const groupEmails = (emails: EmailListProps["emails"]) => [
  ...Map.groupBy(emails, ({ group }) => group),
];
