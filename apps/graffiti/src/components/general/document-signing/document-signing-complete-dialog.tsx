import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { ZDocumentAccessAuthSchema } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientAccessAuth } from "@graffiti/shared/types/document-auth.ts";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Group, Paper, Stack, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  EyeIcon,
  FileTextIcon,
  SealCheckIcon,
  SignatureIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { AccessAuth2FAForm } from "~/components/general/document-signing/access-auth-2fa-form";
import { DocumentSigningDisclosure } from "~/components/general/document-signing/document-signing-disclosure";
import { getSigningCompletionErrorMessage } from "~/utils/error-messages";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "./document-signing.module.css";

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
    accessAuthOptions?: TRecipientAccessAuth,
    directRecipient?: { name: string; email: string },
  ) => void | Promise<void>;
  recipient: Pick<Recipient, "name" | "email" | "role" | "token">;
  disabled?: boolean;
  allowDictateNextSigner?: boolean;
  defaultNextSigner?: {
    name: string;
    email: string;
  };
  recipientPayload?: {
    name: string;
    email: string;
  };
  buttonSize?: "sm" | "lg";
  position?: "start" | "end" | "center";
  disableNameInput?: boolean;

  /** When provided, replaces the confirmation form (and 2FA step) as the dialog body. */
  children?: ReactNode;

  onOpenChange?: (open: boolean) => void;
};

const ZNextSignerFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: zEmail("Invalid email address"),
  accessAuthOptions: ZDocumentAccessAuthSchema.optional(),
});

type TNextSignerFormSchema = z.infer<typeof ZNextSignerFormSchema>;

const ZDirectRecipientFormSchema = z.object({
  name: z.string(),
  email: zEmail("Invalid email address"),
});

type TDirectRecipientFormSchema = z.infer<typeof ZDirectRecipientFormSchema>;

export const DocumentSigningCompleteDialog = ({
  isSubmitting,
  documentTitle,
  isComplete,
  fieldsValidated,
  onSignatureComplete,
  recipient,
  disabled = false,
  allowDictateNextSigner = false,
  recipientPayload,
  defaultNextSigner,
  buttonSize = "lg",
  position,
  disableNameInput = false,
  children,
  onOpenChange,
}: DocumentSigningCompleteDialogProps) => {
  const [showDialog, setShowDialog] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const [showTwoFactorForm, setShowTwoFactorForm] = useState(false);
  const [twoFactorValidationError, setTwoFactorValidationError] = useState<string | null>(null);

  const { derivedRecipientAccessAuth } = useRequiredDocumentSigningAuthContext();

  const canDictateNextSigner = allowDictateNextSigner && Boolean(defaultNextSigner);

  const form = useForm<TNextSignerFormSchema>({
    resolver: canDictateNextSigner ? zodResolver(ZNextSignerFormSchema) : undefined,
    defaultValues: {
      name: defaultNextSigner?.name ?? "",
      email: defaultNextSigner?.email ?? "",
    },
  });

  const recipientForm = useForm<TDirectRecipientFormSchema>({
    resolver: zodResolver(ZDirectRecipientFormSchema),
    values: {
      name: recipientPayload?.name ?? "",
      email: recipientPayload?.email ?? "",
    },
  });

  const completionRequires2FA = useMemo(
    () =>
      derivedRecipientAccessAuth.includes("TWO_FACTOR_AUTH") ||
      derivedRecipientAccessAuth.includes("EXTERNAL_TWO_FACTOR_AUTH"),
    [derivedRecipientAccessAuth],
  );

  const handleOpenChange = (open: boolean) => {
    if (form.formState.isSubmitting || !isComplete) {
      return;
    }

    if (open) {
      setCompletionError(null);

      form.reset({
        name: defaultNextSigner?.name ?? "",
        email: defaultNextSigner?.email ?? "",
      });
    }

    setShowDialog(open);
    onOpenChange?.(open);
  };

  const onFormSubmit = async (data: TNextSignerFormSchema) => {
    setCompletionError(null);

    try {
      let recipientOverridePayload: { name: string; email: string } | undefined;

      if (recipientPayload && !recipientPayload.email) {
        const isFormValid = await recipientForm.trigger();

        if (!isFormValid) {
          return;
        }

        recipientOverridePayload = recipientForm.getValues();
      } else if (recipientPayload && recipientPayload.email && !recipient.email) {
        // Form is hidden because we already have an email for the signer,
        // but the DB recipient doesn't have one yet — send the override.
        recipientOverridePayload = recipientPayload;
      }

      // Check if 2FA is required
      if (completionRequires2FA && !data.accessAuthOptions) {
        setShowTwoFactorForm(true);
        return;
      }

      const nextSigner =
        allowDictateNextSigner && data.name && data.email
          ? { name: data.name, email: data.email }
          : undefined;

      await onSignatureComplete(nextSigner, data.accessAuthOptions, recipientOverridePayload);
    } catch (error) {
      const err = AppError.parseError(error);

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

  const onTwoFactorFormSubmit = (validatedAuthOptions: TRecipientAccessAuth) => {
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
              {recipientPayload && !recipientPayload.email && (
                <Form {...recipientForm}>
                  <div className={classes.fieldRow}>
                    <FormField
                      control={recipientForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem className={classes.grow}>
                          <FormLabel>Your Name</FormLabel>
                          <FormControl>
                            <Input
                              {...field}

                              placeholder="Enter your name"
                              disabled={disableNameInput}
                            />
                          </FormControl>

                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={recipientForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem className={classes.grow}>
                          <FormLabel>Your Email</FormLabel>
                          <FormControl>
                            <Input {...field} type="email" placeholder="Enter your email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </Form>
              )}

              <Form {...form}>
                <Stack component="form" gap="md" onSubmit={form.handleSubmit(onFormSubmit)}>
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
              </Form>
            </fieldset>
          ))}
      </DialogContent>
    </Dialog>
  );
};

const ROLE_ICONS: Record<RecipientRole, Icon> = {
  [RecipientRole.SIGNER]: SignatureIcon,
  [RecipientRole.APPROVER]: SealCheckIcon,
  [RecipientRole.VIEWER]: EyeIcon,
  [RecipientRole.ASSISTANT]: CheckCircleIcon,
  [RecipientRole.CC]: CheckCircleIcon,
};
