import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import type {
  TRecipientActionAuth,
  TRecipientActionAuthTypes,
} from "@graffiti/shared/types/document-auth.ts";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import { Group, Stack, Text } from "@mantine/core";
import { CaretLeftIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { match, P } from "ts-pattern";

import { DocumentSigningAuth2FA } from "./document-signing-auth-2fa";
import { DocumentSigningAuthAccount } from "./document-signing-auth-account";
import { DocumentSigningAuthPasskey } from "./document-signing-auth-passkey";
import { DocumentSigningAuthPassword } from "./document-signing-auth-password";
import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "../document-signing.module.css";

export type DocumentSigningAuthDialogProps = {
  title?: string;
  availableAuthTypes: Array<TRecipientActionAuthTypes>;
  description?: string;
  actionTarget: FieldType | "DOCUMENT";
  open: boolean;
  onOpenChange: (value: boolean) => void;

  /**
   * The callback to run when the reauth form is filled out.
   */
  onReauthFormSubmit: (values?: TRecipientActionAuth) => Promise<void> | void;
};

export const DocumentSigningAuthDialog = ({
  title,
  description,
  availableAuthTypes,
  open,
  onOpenChange,
  onReauthFormSubmit,
}: DocumentSigningAuthDialogProps) => {
  const { recipient, user, isCurrentlyAuthenticating } = useRequiredDocumentSigningAuthContext();

  // Filter out EXPLICIT_NONE from available auth types for the chooser
  const validAuthTypes = availableAuthTypes.filter(
    (authType) => authType !== DocumentAuth.EXPLICIT_NONE,
  );

  const [selectedAuthType, setSelectedAuthType] = useState<TRecipientActionAuthTypes | null>(() => {
    // Auto-select if there's only one valid option
    if (validAuthTypes.length === 1) {
      return validAuthTypes[0];
    }
    // Return null if multiple options - show chooser
    return null;
  });

  const handleOnOpenChange = (value: boolean) => {
    if (isCurrentlyAuthenticating) {
      return;
    }

    // Reset selected auth type when dialog closes
    if (!value) {
      setSelectedAuthType(() => {
        if (validAuthTypes.length === 1) {
          return validAuthTypes[0];
        }

        return null;
      });
    }

    onOpenChange(value);
  };

  const handleBackToChooser = () => {
    setSelectedAuthType(null);
  };

  // If no valid auth types available, don't render anything
  if (validAuthTypes.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={handleOnOpenChange}>
      <DialogContent>
        <DialogHeader
          icon={selectedAuthType && validAuthTypes.length > 1 ? undefined : LockSimpleIcon}
        >
          <DialogTitle>
            {selectedAuthType && validAuthTypes.length > 1 && (
              <Group gap="xs" wrap="nowrap" component="span">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleBackToChooser}
                  className={classes.iconButton}
                  aria-label="Back"
                >
                  <CaretLeftIcon size={14} />
                </Button>
                <span>{title || <>Sign field</>}</span>
              </Group>
            )}
            {(!selectedAuthType || validAuthTypes.length === 1) && (title || <>Sign field</>)}
          </DialogTitle>

          <DialogDescription>
            {description || <>Reauthentication is required to sign this field</>}
          </DialogDescription>
        </DialogHeader>

        {/* Show chooser if no auth type is selected and there are multiple options */}
        {!selectedAuthType && validAuthTypes.length > 1 && (
          <Stack gap="md">
            <Text c="dimmed" size="sm">
              Choose your preferred authentication method:
            </Text>
            <Stack gap="xs">
              {validAuthTypes.map((authType) => (
                <Button
                  key={authType}
                  type="button"
                  variant="outline"
                  className={classes.methodButton}
                  onClick={() => setSelectedAuthType(authType)}
                >
                  <div className={classes.methodText}>
                    <Text fw={500} size="sm">
                      {match(authType)
                        .with(DocumentAuth.ACCOUNT, () => <>Account</>)
                        .with(DocumentAuth.PASSKEY, () => <>Passkey</>)
                        .with(DocumentAuth.TWO_FACTOR_AUTH, () => <>2FA</>)
                        .with(DocumentAuth.PASSWORD, () => <>Password</>)
                        .exhaustive()}
                    </Text>

                    <Text c="dimmed" size="sm">
                      {match(authType)
                        .with(DocumentAuth.ACCOUNT, () => <>Sign in to your account</>)
                        .with(DocumentAuth.PASSKEY, () => <>Use your passkey for authentication</>)
                        .with(DocumentAuth.TWO_FACTOR_AUTH, () => <>Enter your 2FA code</>)
                        .with(DocumentAuth.PASSWORD, () => <>Enter your password</>)
                        .exhaustive()}
                    </Text>
                  </div>
                </Button>
              ))}
            </Stack>
          </Stack>
        )}

        {/* Show the selected auth component */}
        {selectedAuthType &&
          match({ documentAuthType: selectedAuthType, user })
            .with(
              { documentAuthType: DocumentAuth.ACCOUNT },
              {
                user: P.when((user) => !user || user.email !== recipient.email),
              }, // Assume all current auth methods requires them to be logged in.
              () => <DocumentSigningAuthAccount onOpenChange={onOpenChange} />,
            )
            .with({ documentAuthType: DocumentAuth.PASSKEY }, () => (
              <DocumentSigningAuthPasskey
                open={open}
                onOpenChange={onOpenChange}
                onReauthFormSubmit={onReauthFormSubmit}
              />
            ))
            .with({ documentAuthType: DocumentAuth.TWO_FACTOR_AUTH }, () => (
              <DocumentSigningAuth2FA
                open={open}
                onOpenChange={onOpenChange}
                onReauthFormSubmit={onReauthFormSubmit}
              />
            ))
            .with({ documentAuthType: DocumentAuth.PASSWORD }, () => (
              <DocumentSigningAuthPassword
                open={open}
                onOpenChange={onOpenChange}
                onReauthFormSubmit={onReauthFormSubmit}
              />
            ))
            .with({ documentAuthType: DocumentAuth.EXPLICIT_NONE }, () => null)
            .exhaustive()}
      </DialogContent>
    </Dialog>
  );
};
