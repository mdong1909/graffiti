import { formatPath } from "@graffiti/shared/constants/app.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DialogFooter } from "@graffiti/ui/primitives/dialog";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Box } from "@mantine/core";
import { useState } from "react";
import { match } from "ts-pattern";
import { auth } from "void/client";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "../document-signing.module.css";

export type DocumentSigningAuthAccountProps = {
  actionTarget?: "FIELD" | "DOCUMENT";
  onOpenChange: (value: boolean) => void;
};

export const DocumentSigningAuthAccount = ({
  actionTarget = "FIELD",
  onOpenChange,
}: DocumentSigningAuthAccountProps) => {
  const { recipient } = useRequiredDocumentSigningAuthContext();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleChangeAccount = async (email: string) => {
    try {
      setIsSigningOut(true);
      setSignOutError(null);

      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

      const emailHash = `#email=${encodeURIComponent(email)}`;

      await auth.signOut();

      window.location.assign(
        formatPath(`/signin?returnTo=${encodeURIComponent(currentPath)}${emailHash}`),
      );
    } catch {
      setIsSigningOut(false);

      setSignOutError("We were unable to log you out at this time.");
    }
  };

  return (
    <fieldset disabled={isSigningOut} className={classes.stackFieldset}>
      <Notice tone="warning">
        <p>
          {match({ role: recipient.role, actionTarget })
            .with({ role: RecipientRole.SIGNER, actionTarget: "FIELD" }, () => (
              <>
                To sign this field, you need to be logged in as <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.SIGNER, actionTarget: "DOCUMENT" }, () => (
              <>
                To sign this document, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "FIELD" }, () => (
              <>
                To approve this field, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "DOCUMENT" }, () => (
              <>
                To approve this document, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "FIELD" }, () => (
              <>
                To view this field, you need to be logged in as <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "DOCUMENT" }, () => (
              <>
                To mark this document as viewed, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "FIELD" }, () => (
              <>
                To view this field, you need to be logged in as <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "DOCUMENT" }, () => (
              <>
                To view this document, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "FIELD" }, () => (
              <>
                To assist with this field, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "DOCUMENT" }, () => (
              <>
                To assist with this document, you need to be logged in as{" "}
                <strong>{recipient.email}</strong>
              </>
            ))
            .exhaustive()}
        </p>
      </Notice>

      <DialogFooter>
        {signOutError && (
          <Box flex={1}>
            <ControlNote>{signOutError}</ControlNote>
          </Box>
        )}

        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>

        <Button onClick={async () => handleChangeAccount(recipient.email)} loading={isSigningOut}>
          Login
        </Button>
      </DialogFooter>
    </fieldset>
  );
};
