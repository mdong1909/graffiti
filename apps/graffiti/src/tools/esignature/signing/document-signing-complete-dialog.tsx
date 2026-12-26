import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { Recipient, Signature } from "@graffiti/shared/records/rows.ts";
import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import type { TConfirmationMethods } from "@graffiti/shared/types/identity-confirmation.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Anchor, Button, Fieldset, Group, Paper, PasswordInput, Stack, Text } from "@mantine/core";
import { FileTextIcon, SignatureIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";

import { isPasskeyPromptError } from "~/client/auth/ask-for-passkey";
import { DialogTrigger } from "~/client/ui/dialog-trigger";
import { SignatureRender } from "~/client/ui/signature-pad/signature-render";

import { getSigningCompletionErrorMessage } from "../documents/error-messages";
import { AccessAuth2FAForm } from "./auth/access-auth-2fa-form";
import { DocumentSigningDisclosure } from "./document-signing-disclosure";

import classes from "./document-signing.module.css";

/**
 * How a signer with an account chose to confirm that it is them.
 */
export type SigningProof = { type: "PASSWORD"; password: string } | { type: "PASSKEY" };

export type DocumentSigningCompleteDialogProps = {
  isSubmitting: boolean;
  documentTitle: string;
  /**
   * Whether the recipient has filled in everything needed to complete.
   */
  isComplete: boolean;
  fieldsValidated: () => void | Promise<void>;
  onSignatureComplete: (
    accessAuthOptions?: TDocumentAccessAuth,
    proof?: SigningProof,
  ) => void | Promise<void>;
  recipient: Pick<Recipient, "token" | "email">;
  signature?: Pick<Signature, "typedSignature" | "signatureImageAsBase64"> | null;
  disabled?: boolean;

  /**
   * Whether an emailed or authenticator code is asked for before the document is completed.
   */
  isCodeRequired: boolean;

  /**
   * What the signer confirms with. Null for a vendor, who signs by link.
   */
  confirmation: TConfirmationMethods | null;

  /**
   * Until when the signer needn't confirm, because they have just signed in.
   */
  confirmedUntil?: Date | null;
  buttonSize?: "xs" | "md";

  /** When provided, replaces the confirmation form (and 2FA step) as the dialog body. */
  children?: ReactNode;

  onOpenChange?: (open: boolean) => void;
};

type CompletionForm = {
  accessAuthOptions?: TDocumentAccessAuth;
  password: string;
};

export const DocumentSigningCompleteDialog = ({
  isSubmitting,
  documentTitle,
  isComplete,
  fieldsValidated,
  onSignatureComplete,
  recipient,
  signature,
  disabled = false,
  isCodeRequired,
  confirmation: confirmationMethods,
  confirmedUntil = null,
  buttonSize = "md",
  children,
  onOpenChange,
}: DocumentSigningCompleteDialogProps) => {
  const [showDialog, setShowDialog] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const [showTwoFactorForm, setShowTwoFactorForm] = useState(false);
  const [twoFactorValidationError, setTwoFactorValidationError] = useState<string | null>(null);

  // Decided when the dialog opens. The server decides again, and asks for it if the time has run out since.
  const [isConfirmationNeeded, setIsConfirmationNeeded] = useState(true);
  const confirmation = isConfirmationNeeded ? confirmationMethods : null;

  // Set by the button pressed, so a second choice does not need its own form.
  const [isUsingPasskey, setIsUsingPasskey] = useState(confirmationMethods?.hasPassword === false);

  const form = useForm<CompletionForm>({
    defaultValues: {
      password: "",
    },
  });

  const handleOpenChange = (open: boolean) => {
    if (form.formState.isSubmitting || !isComplete) {
      return;
    }

    if (open) {
      setCompletionError(null);
      setIsConfirmationNeeded(!confirmedUntil || confirmedUntil <= new Date());

      form.reset({
        password: "",
      });
    }

    setShowDialog(open);
    onOpenChange?.(open);
  };

  const onFormSubmit = async (data: CompletionForm) => {
    setCompletionError(null);

    try {
      if (confirmation?.hasPassword && !isUsingPasskey && !data.password) {
        form.setError("password", {
          message: "Enter your password",
        });

        return;
      }

      // Check if 2FA is required
      if (isCodeRequired && !data.accessAuthOptions) {
        setShowTwoFactorForm(true);
        return;
      }

      await onSignatureComplete(data.accessAuthOptions, getProof(data.password));
    } catch (error) {
      const err = AppError.parseError(error);

      if (isPasskeyPromptError(error)) {
        setCompletionError(PASSKEY_NOT_USED_ERROR);

        return;
      }

      if (err.code === "CONFIRMATION_REQUIRED") {
        setIsConfirmationNeeded(true);
      }

      if (err.code === "IDENTITY_NOT_CONFIRMED" && !isUsingPasskey) {
        form.setValue("password", "");
        form.setError("password", {
          message: "That password isn't right",
        });

        return;
      }

      if (AppErrorCode.TWO_FACTOR_AUTH_FAILED === err.code) {
        // This was a 2FA validation failure - show the 2FA dialog again with error
        form.setValue("accessAuthOptions", undefined);

        setTwoFactorValidationError("Invalid verification code. Please try again.");
        setShowTwoFactorForm(true);

        return;
      }

      if (AppErrorCode.TOO_MANY_REQUESTS === err.code && data.accessAuthOptions) {
        form.setValue("accessAuthOptions", undefined);

        setTwoFactorValidationError(
          "Too many verification attempts. Please wait 15 minutes and try again.",
        );
        setShowTwoFactorForm(true);

        return;
      }

      // This dialog owns the completion error for every signing surface so the
      // user gets a specific, actionable message. Callers should run their own
      // side effects and rethrow rather than reporting the error themselves.
      setCompletionError(getSigningCompletionErrorMessage(err.code).description);
    }
  };

  const getProof = (password: string): SigningProof | undefined => {
    if (!confirmation) {
      return undefined;
    }

    return isUsingPasskey ? { type: "PASSKEY" } : { type: "PASSWORD", password };
  };

  const onTwoFactorFormSubmit = (validatedAuthOptions: TDocumentAccessAuth) => {
    form.setValue("accessAuthOptions", validatedAuthOptions);

    setShowTwoFactorForm(false);
    setTwoFactorValidationError(null);

    // Now trigger the form submission with auth options
    void form.handleSubmit(onFormSubmit)();
  };

  const preview = signature?.signatureImageAsBase64 || signature?.typedSignature;
  const isConfirming = !children && !showTwoFactorForm;

  return (
    <>
      <DialogTrigger onOpen={() => handleOpenChange(true)}>
        <LoadingButton
          className={classes.fullWidth}
          type="button"
          size={buttonSize}
          onClick={fieldsValidated}
          loading={isSubmitting}
          loadingLabel="Completing…"
          disabled={disabled}
        >
          {isComplete ? "Review and sign" : "Next Field"}
        </LoadingButton>
      </DialogTrigger>

      <Dialog
        opened={showDialog}
        onClose={() => handleOpenChange(false)}
        icon={SignatureIcon}
        title="Review and sign"
        description="Check the document and your signing details. Signing is final."
        error={isConfirming && completionError}
        // The two-factor step is a form of its own, so the dialog is one only while confirming.
        onSubmit={isConfirming ? form.handleSubmit(onFormSubmit) : undefined}
        footer={
          isConfirming && (
            <>
              <Button
                type="button"
                variant="default"
                onClick={() => setShowDialog(false)}
                disabled={form.formState.isSubmitting}
              >
                Back to document
              </Button>

              <LoadingButton
                type="submit"
                disabled={!isComplete}
                loading={form.formState.isSubmitting}
                loadingLabel="Signing…"
              >
                Sign document
              </LoadingButton>
            </>
          )
        }
      >
        <FormSection>
          <Paper withBorder radius="md" px="sm" py={8}>
            <Group gap="xs" wrap="nowrap">
              <FileTextIcon size={16} className={classes.titleIcon} aria-hidden />

              <Text size="sm" fw={500} className={classes.reviewText}>
                {documentTitle}
              </Text>
            </Group>
            <Text size="sm" c="dimmed" mt="xs" className={classes.reviewText}>
              Signing as {recipient.email}
            </Text>
            {preview && (
              <Group justify="center" mt="xs">
                <div className={classes.signaturePreview}>
                  <SignatureRender value={preview} />
                </div>
              </Group>
            )}
          </Paper>
        </FormSection>

        <FormSection>
          {match({ hasChildren: Boolean(children), showTwoFactorForm })
            .with({ hasChildren: true }, () => children)
            .with({ showTwoFactorForm: true }, () => (
              <AccessAuth2FAForm
                token={recipient.token}
                error={twoFactorValidationError}
                onSubmit={onTwoFactorFormSubmit}
              />
            ))
            .otherwise(() => (
              <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
                <Stack gap="md">
                  {confirmation?.hasPassword && !isUsingPasskey && (
                    <Controller
                      control={form.control}
                      name="password"
                      render={({ field, fieldState }) => (
                        <PasswordInput
                          label="Password"
                          error={fieldState.error?.message}
                          {...field}
                          autoComplete="current-password"
                          placeholder="Enter your password to confirm it's you"
                        />
                      )}
                    />
                  )}

                  {confirmation && isUsingPasskey && (
                    <Text size="sm" c="dimmed">
                      Your device will ask for your passkey to confirm it's you.
                    </Text>
                  )}

                  {confirmation?.hasPassword && confirmation.hasPasskey && (
                    <Anchor
                      component="button"
                      type="button"
                      size="sm"
                      className={classes.switchProof}
                      onClick={() => {
                        setCompletionError(null);
                        form.clearErrors("password");
                        setIsUsingPasskey(!isUsingPasskey);
                      }}
                    >
                      {isUsingPasskey ? "Use your password instead" : "Use a passkey instead"}
                    </Anchor>
                  )}

                  <DocumentSigningDisclosure />
                </Stack>
              </Fieldset>
            ))}
        </FormSection>
      </Dialog>
    </>
  );
};

const PASSKEY_NOT_USED_ERROR =
  "Your passkey wasn't used, so nothing has been signed. Try again. If you no longer have it, sign out and choose “Forgot your password?” to set a password, then sign with that.";
