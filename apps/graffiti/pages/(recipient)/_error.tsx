import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { Code, Text } from "@mantine/core";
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
        <Button size="sm" variant="ghost" asChild>
          <Link href="/">
            <HouseIcon size={14} />
            Go home
          </Link>
        </Button>
      }
    >
      {error.message}
    </StatusPage>
  );
}
