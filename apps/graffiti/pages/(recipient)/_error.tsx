import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Code, Text, Button } from "@mantine/core";
import { HouseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type { ErrorPageProps } from "@void/react";
import { Link } from "@void/react";

export default function RecipientErrorPage({ error }: ErrorPageProps) {
  return (
    <StatusPage
      icon={WarningCircleIcon}
      color="red"
      role="alert"
      eyebrow={
        <Text size="xs" fw={500} c="dimmed">
          Error {error.status} · Ref <Code fz="xs">{error.id}</Code>
        </Text>
      }
      title="Something went wrong"
      actions={
        <Button size="xs" variant="subtle" color="gray" component={Link} href="/">
          <HouseIcon size={14} />
          Go home
        </Button>
      }
    >
      {error.message}
    </StatusPage>
  );
}
