import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { ZDocumentAccessAuthSchema } from "@graffiti/shared/types/document-auth.ts";
import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import type { TConfirmationMethods } from "@graffiti/shared/types/identity-confirmation.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { PasswordInput } from "@graffiti/ui/primitives/password-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Anchor, Box, Group, Paper, Stack, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  EyeIcon,
  FileTextIcon,
  SealCheckIcon,
  SignatureIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { isPasskeyPromptError } from "~/client/auth/ask-for-passkey";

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
    nextSigner?: { name: string; email: string },
    accessAuthOptions?: TDocumentAccessAuth,
    proof?: SigningProof,
  ) => void | Promise<void>;
  recipient: Pick<Recipient, "name" | "email" | "role" | "token">;
  disabled?: boolean;
  allowDictateNextSigner?: boolean;
  defaultNextSigner?: {
    name: string;
    email: string;
  };

  /**
   * Whether an emailed or authenticator code is asked for before the document is completed.
   */
  isCodeRequired: boolean;

  /**
   * What the signer confirms with. Null for a vendor, who signs by link.
   */
  confirmation: TConfirmationMethods | null;
  buttonSize?: "sm" | "lg";
  position?: "start" | "end" | "center";

  /** When provided, replaces the confirmation form (and 2FA step) as the dialog body. */
  children?: ReactNode;

  onOpenChange?: (open: boolean) => void;
};

const ZNextSignerFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: zEmail("Invalid email address"),
  accessAuthOptions: ZDocumentAccessAuthSchema.optional(),
  password: z.string().optional(),
});

type TNextSignerFormSchema = z.infer<typeof ZNextSignerFormSchema>;

export const DocumentSigningCompleteDialog = ({
  isSubmitting,
  documentTitle,
  isComplete,
  fieldsValidated,
  onSignatureComplete,
  recipient,
  disabled = false,
  allowDictateNextSigner = false,
  isCodeRequired,
  confirmation,
  defaultNextSigner,
  buttonSize = "lg",
  position,
  children,
  onOpenChange,
}: DocumentSigningCompleteDialogProps) => {
  const [showDialog, setShowDialog] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const [showTwoFactorForm, setShowTwoFactorForm] = useState(false);
  const [twoFactorValidationError, setTwoFactorValidationError] = useState<string | null>(null);

  // Set by the button pressed, so a second choice does not need its own form.
  const [isUsingPasskey, setIsUsingPasskey] = useState(confirmation?.hasPassword === false);

  const canDictateNextSigner = allowDictateNextSigner && Boolean(defaultNextSigner);

  const form = useForm<TNextSignerFormSchema>({
    resolver: canDictateNextSigner ? zodResolver(ZNextSignerFormSchema) : undefined,
    defaultValues: {
      name: defaultNextSigner?.name ?? "",
      email: defaultNextSigner?.email ?? "",
      password: "",
    },
  });

  const handleOpenChange = (open: boolean) => {
    if (form.formState.isSubmitting || !isComplete) {
      return;
    }

    if (open) {
      setCompletionError(null);

      form.reset({
        name: defaultNextSigner?.name ?? "",
        email: defaultNextSigner?.email ?? "",
        password: "",
      });
    }

    setShowDialog(open);
    onOpenChange?.(open);
  };

  const onFormSubmit = async (data: TNextSignerFormSchema) => {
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

      const nextSigner =
        allowDictateNextSigner && data.name && data.email
          ? { name: data.name, email: data.email }
          : undefined;

      await onSignatureComplete(nextSigner, data.accessAuthOptions, getProof(data.password));
    } catch (error) {
      const err = AppError.parseError(error);

      if (isPasskeyPromptError(error)) {
        setCompletionError(PASSKEY_NOT_USED_ERROR);

        return;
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

  const getProof = (password: string | undefined): SigningProof | undefined => {
    if (!confirmation) {
      return undefined;
    }

    return isUsingPasskey ? { type: "PASSKEY" } : { type: "PASSWORD", password: password ?? "" };
  };

  const onTwoFactorFormSubmit = (validatedAuthOptions: TDocumentAccessAuth) => {
    form.setValue("accessAuthOptions", validatedAuthOptions);

    setShowTwoFactorForm(false);
    setTwoFactorValidationError(null);

    // Now trigger the form submission with auth options
    void form.handleSubmit(onFormSubmit)();
  };

  return (
    <Dialog open={showDialog} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          className={classes.fullWidth}
          type="button"
          size={buttonSize}
          onClick={fieldsValidated}
          loading={isSubmitting}
          disabled={disabled}
        >
          {match({ isComplete, role: recipient.role })
            .with({ isComplete: false }, () => <>Next Field</>)
            .with({ isComplete: true, role: RecipientRole.APPROVER }, () => <>Approve</>)
            .with({ isComplete: true, role: RecipientRole.VIEWER }, () => <>Mark as viewed</>)
            .with({ isComplete: true }, () => <>Complete</>)
            .exhaustive()}
        </Button>
      </DialogTrigger>

      <DialogContent position={position}>
        <DialogHeader icon={ROLE_ICONS[recipient.role]}>
          <DialogTitle>Are you sure?</DialogTitle>
          <DialogDescription>
            {match(recipient.role)
              .with(RecipientRole.VIEWER, () => (
                <>You are about to complete viewing the following document</>
              ))
              .with(RecipientRole.SIGNER, () => (
                <>You are about to complete signing the following document</>
              ))
              .with(RecipientRole.APPROVER, () => (
                <>You are about to complete approving the following document</>
              ))
              .with(RecipientRole.ASSISTANT, () => (
                <>You are about to complete assisting the following document</>
              ))
              .with(RecipientRole.CC, () => null)
              .exhaustive()}
          </DialogDescription>
        </DialogHeader>

        <Paper withBorder radius="md" px="sm" py={8}>
          <Group gap="xs" wrap="nowrap">
            <FileTextIcon size={16} className={classes.titleIcon} aria-hidden />

            <Text size="sm" fw={500} truncate title={documentTitle}>
              {documentTitle}
            </Text>
          </Group>
        </Paper>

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
            <fieldset disabled={form.formState.isSubmitting} className={classes.stackFieldset}>
              <Form {...form}>
                <form method="post" onSubmit={form.handleSubmit(onFormSubmit)}>
                  <Stack gap="md">
                    {canDictateNextSigner && (
                      <div className={classes.fieldRow}>
                        <FormField
                          control={form.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem className={classes.grow}>
                              <FormLabel>Next Recipient Name</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={`Enter the next signer's name`} />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem className={classes.grow}>
                              <FormLabel>Next Recipient Email</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="email"

                                  placeholder={`Enter the next signer's email`}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}

                    {confirmation?.hasPassword && !isUsingPasskey && (
                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <PasswordInput
                                {...field}
                                autoComplete="current-password"
                                placeholder="Enter your password to confirm it's you"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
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

                    <DialogFooter>
                      {completionError && (
                        <Box flex={1}>
                          <ControlNote>{completionError}</ControlNote>
                        </Box>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowDialog(false)}
                        disabled={form.formState.isSubmitting}
                      >
                        Cancel
                      </Button>

                      <Button
                        type="submit"
                        disabled={!isComplete}
                        loading={form.formState.isSubmitting}
                      >
                        {match(recipient.role)
                          .with(RecipientRole.VIEWER, () => <>Mark as Viewed</>)
                          .with(RecipientRole.SIGNER, () => <>Sign</>)
                          .with(RecipientRole.APPROVER, () => <>Approve</>)
                          .with(RecipientRole.CC, () => <>Mark as Viewed</>)
                          .with(RecipientRole.ASSISTANT, () => <>Complete</>)
                          .exhaustive()}
                      </Button>
                    </DialogFooter>
                  </Stack>
                </form>
              </Form>
            </fieldset>
          ))}
      </DialogContent>
    </Dialog>
  );
};

const PASSKEY_NOT_USED_ERROR =
  "Your passkey wasn't used, so nothing has been signed. Try again. If you no longer have it, sign out and choose “Forgot your password?” to set a password, then sign with that.";

const ROLE_ICONS: Record<RecipientRole, Icon> = {
  [RecipientRole.SIGNER]: SignatureIcon,
  [RecipientRole.APPROVER]: SealCheckIcon,
  [RecipientRole.VIEWER]: EyeIcon,
  [RecipientRole.ASSISTANT]: CheckCircleIcon,
  [RecipientRole.CC]: CheckCircleIcon,
};
