import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { HourglassMediumIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { toHref } from "~/client/href";

import { RecipientBranding } from "~/components/general/recipient-branding";
import { useCspNonce } from "~/utils/nonce";

import type { Props } from "./waiting.server";

export default function WaitingForTurnToSignPage(props: Props) {
  const { documentPathForEditing, branding } = props;
  const cspNonce = useCspNonce();

  return (
    <>
      <RecipientBranding branding={branding} cspNonce={cspNonce} />

      <StatusPage
        icon={HourglassMediumIcon}
        color="blue"
        title="Waiting for Your Turn"
        actions={
          documentPathForEditing ? (
            <Button size="sm" variant="ghost" asChild>
              <Link href={toHref(documentPathForEditing)}>
                Were you trying to edit this document instead?
              </Link>
            </Button>
          ) : (
            <Button size="sm" variant="ghost" asChild>
              <Link href="/">Return Home</Link>
            </Button>
          )
        }
      >
        It's currently not your turn to sign. You will receive an email with instructions once it's
        your turn to sign the document, so please check your email for updates.
      </StatusPage>
    </>
  );
}
