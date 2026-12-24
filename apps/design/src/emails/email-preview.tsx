import { Button, Code, Group, Stack, Text, Title } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { DesktopIcon, DeviceMobileIcon, TextAlignLeftIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import type { EmailView } from "./view";
import { getEmailHref } from "./view";

import classes from "./email-preview.module.css";

type EmailPreviewProps = {
  email: {
    slug: string;
    subject: string;
    to: string;
    when: string;
    template: string;
    sentFrom: string;
    html: string;
    text: string;
  };
  view: EmailView;
};

/** One email as it arrives, under who gets it, when, and the files it comes from. */
export const EmailPreview = ({ email, view }: EmailPreviewProps) => (
  <Stack gap="md">
    <Stack gap={4}>
      <Title order={1} size="h3">
        {email.subject}
      </Title>
      <Text size="sm">To: {email.to}</Text>
      <Text size="sm">{email.when}</Text>
      <Text size="xs" c="dimmed">
        <Code className={classes.path}>packages/email/templates/{email.template}.tsx</Code>, sent
        from <Code className={classes.path}>{email.sentFrom}</Code>
      </Text>
    </Stack>

    <Group gap={4} component="nav" aria-label="Views">
      {VIEWS.map(({ id, label, icon: ViewIcon }) => (
        <Button
          key={id}
          component={Link}
          href={getEmailHref(email.slug, id)}
          size="compact-sm"
          variant={id === view ? "light" : "subtle"}
          aria-current={id === view || undefined}
          leftSection={<ViewIcon size={14} />}
        >
          {label}
        </Button>
      ))}
    </Group>

    {view === "text" ? (
      <pre className={classes.text}>{email.text}</pre>
    ) : (
      <iframe
        className={classes.frame}
        data-phone={view === "phone" || undefined}
        srcDoc={email.html}
        sandbox=""
        title={email.subject}
      />
    )}
  </Stack>
);

const VIEWS: ReadonlyArray<{ id: EmailView; label: string; icon: Icon }> = [
  { id: "desktop", label: "Desktop", icon: DesktopIcon },
  { id: "phone", label: "Phone", icon: DeviceMobileIcon },
  { id: "text", label: "Plain text", icon: TextAlignLeftIcon },
];
