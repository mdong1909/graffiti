import { Button } from "@mantine/core";
import { HouseIcon, LinkBreakIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { StatusPage } from "~/client/ui/status-page";

export default function RecipientNotFoundPage() {
  return (
    <StatusPage
      icon={LinkBreakIcon}
      title="Document not found"
      actions={
        <Button size="xs" variant="subtle" color="gray" component={Link} href="/">
          <HouseIcon size={14} />
          Go home
        </Button>
      }
    >
      This link doesn't lead to a document you can open. It may be mistyped, or the document may
      have been deleted. Check the link in your email, or ask the sender for a new one.
    </StatusPage>
  );
}
