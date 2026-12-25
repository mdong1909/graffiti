import { SideColumnLayout } from "@graffiti/ui/SideColumnLayout";
import { Container } from "@mantine/core";

import { EmailList, EmailPicker } from "../../src/emails/email-list";
import { EmailPreview } from "../../src/emails/email-preview";
import type { Props } from "./[email].server";

export default function EmailPage({ emails, email, view }: Props) {
  return (
    <Container size="lg" w="100%" p="md">
      <SideColumnLayout
        sideWidth={230}
        narrow="hide"
        side={<EmailList emails={emails} current={email.slug} view={view} />}
      >
        <EmailPicker emails={emails} current={email.slug} view={view} />
        <EmailPreview email={email} view={view} />
      </SideColumnLayout>
    </Container>
  );
}
