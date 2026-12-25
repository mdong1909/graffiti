import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Button } from "@mantine/core";
import { HourglassMediumIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { toHref } from "~/client/url/href";
import { DocumentSigningAuthPageView } from "~/tools/esignature/signing/auth/document-signing-auth-page";

import type { Props } from "./waiting.server";

export default function WaitingForTurnToSignPage(props: Props) {
  if (!props.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView reason={props.reason} />;
  }

  return <WaitingForTurnToSign {...props} />;
}

type AllowedProps = Extract<Props, { isDocumentAccessValid: true }>;

const WaitingForTurnToSign = (props: AllowedProps) => {
  const { documentPathForEditing } = props;

  return (
    <StatusPage
      icon={HourglassMediumIcon}
      color="blue"
      title="Waiting for Your Turn"
      actions={
        documentPathForEditing ? (
          <Button
            size="xs"
            variant="subtle"
            color="gray"
            component={Link}
            href={toHref(documentPathForEditing)}
          >
            Were you trying to edit this document instead?
          </Button>
        ) : (
          <Button size="xs" variant="subtle" color="gray" component={Link} href="/">
            Return Home
          </Button>
        )
      }
    >
      It's currently not your turn to sign. You will receive an email with instructions once it's
      your turn to sign the document, so please check your email for updates.
    </StatusPage>
  );
};
