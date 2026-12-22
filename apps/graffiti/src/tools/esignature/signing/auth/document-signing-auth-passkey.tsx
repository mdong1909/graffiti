import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientActionAuth } from "@graffiti/shared/types/document-auth.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { DialogFooter } from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Notice } from "@graffiti/ui/primitives/notice";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { SkeletonBlock, SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack } from "@mantine/core";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { postAccountRoute } from "~/client/account/account-route";
import { PasskeyCreateDialog } from "~/client/account/passkey-create-dialog";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "../document-signing.module.css";

export type DocumentSigningAuthPasskeyProps = {
  actionTarget?: "FIELD" | "DOCUMENT";
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onReauthFormSubmit: (values?: TRecipientActionAuth) => Promise<void> | void;
};

const ZPasskeyAuthFormSchema = z.object({
  passkeyId: z.string(),
});

type TPasskeyAuthFormSchema = z.infer<typeof ZPasskeyAuthFormSchema>;

type PasskeyRequestOptions = Parameters<typeof startAuthentication>[0]["optionsJSON"];

const ZPasskeyStepUpResponseSchema = z.object({
  tokenReference: z.string(),
  options: z.custom<PasskeyRequestOptions>((value) => typeof value === "object" && value !== null),
});

export const DocumentSigningAuthPasskey = ({
  actionTarget = "FIELD",
  onReauthFormSubmit,
  open,
  onOpenChange,
}: DocumentSigningAuthPasskeyProps) => {
  const {
    recipient,
    passkeyData,
    preferredPasskeyId,
    setPreferredPasskeyId,
    isCurrentlyAuthenticating,
    setIsCurrentlyAuthenticating,
    refetchPasskeys,
  } = useRequiredDocumentSigningAuthContext();

  const form = useForm<TPasskeyAuthFormSchema>({
    resolver: zodResolver(ZPasskeyAuthFormSchema),
    defaultValues: {
      passkeyId: preferredPasskeyId ? String(preferredPasskeyId) : "",
    },
  });

  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);

  const onFormSubmit = async ({ passkeyId }: TPasskeyAuthFormSchema) => {
    try {
      setPreferredPasskeyId(Number(passkeyId));
      setIsCurrentlyAuthenticating(true);

      const { options, tokenReference } = await postAccountRoute(
        "/api/account/passkey-step-up",
        {
          preferredPasskeyId: Number(passkeyId),
        },
        ZPasskeyStepUpResponseSchema,
      );

      const authenticationResponse = await startAuthentication({ optionsJSON: options });

      await onReauthFormSubmit({
        type: DocumentAuth.PASSKEY,
        authenticationResponse,
        tokenReference,
      });

      setIsCurrentlyAuthenticating(false);

      onOpenChange(false);
    } catch (error_) {
      setIsCurrentlyAuthenticating(false);

      if (error_ instanceof Error && error_.name === "NotAllowedError") {
        return;
      }

      const error = AppError.parseError(error_);
      setFormErrorCode(error.code);

      // Todo: Alert.
    }
  };

  const [previousResetTrigger, setPreviousResetTrigger] = useState({
    open,
    preferredPasskeyId,
  });

  if (
    open !== previousResetTrigger.open ||
    preferredPasskeyId !== previousResetTrigger.preferredPasskeyId
  ) {
    setPreviousResetTrigger({
      open,
      preferredPasskeyId,
    });
    setFormErrorCode(null);
  }

  useEffect(() => {
    form.reset({
      passkeyId: preferredPasskeyId ? String(preferredPasskeyId) : "",
    });
  }, [open, form, preferredPasskeyId]);

  if (!browserSupportsWebAuthn()) {
    return (
      <Stack gap="md">
        <Notice tone="warning">
          {match({ role: recipient.role, actionTarget })
            .with({ role: RecipientRole.SIGNER, actionTarget: "FIELD" }, () => (
              <>Your browser does not support passkeys, which is required to sign this field.</>
            ))
            .with({ role: RecipientRole.SIGNER, actionTarget: "DOCUMENT" }, () => (
              <>Your browser does not support passkeys, which is required to sign this document.</>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "FIELD" }, () => (
              <>Your browser does not support passkeys, which is required to approve this field.</>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "DOCUMENT" }, () => (
              <>
                Your browser does not support passkeys, which is required to approve this document.
              </>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "FIELD" }, () => (
              <>Your browser does not support passkeys, which is required to view this field.</>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "DOCUMENT" }, () => (
              <>
                Your browser does not support passkeys, which is required to mark this document as
                viewed.
              </>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "FIELD" }, () => (
              <>Your browser does not support passkeys, which is required to view this field.</>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "DOCUMENT" }, () => (
              <>Your browser does not support passkeys, which is required to view this document.</>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "FIELD" }, () => (
              <>
                Your browser does not support passkeys, which is required to assist with this field.
              </>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "DOCUMENT" }, () => (
              <>
                Your browser does not support passkeys, which is required to assist with this
                document.
              </>
            ))
            .exhaustive()}
        </Notice>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </Stack>
    );
  }

  if (passkeyData.isInitialLoading || (passkeyData.isError && passkeyData.passkeys.length === 0)) {
    return <PasskeyFormSkeleton />;
  }

  if (passkeyData.isError) {
    return (
      <Stack gap="md" h={112}>
        <Notice tone="danger">Something went wrong while loading your passkeys.</Notice>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>

          <Button type="button" onClick={() => void refetchPasskeys()}>
            Retry
          </Button>
        </DialogFooter>
      </Stack>
    );
  }

  if (passkeyData.passkeys.length === 0) {
    return (
      <Stack gap="md">
        <Notice tone="warning">
          {match({ role: recipient.role, actionTarget })
            .with({ role: RecipientRole.SIGNER, actionTarget: "FIELD" }, () => (
              <>You need to setup a passkey to sign this field.</>
            ))
            .with({ role: RecipientRole.SIGNER, actionTarget: "DOCUMENT" }, () => (
              <>You need to setup a passkey to sign this document.</>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "FIELD" }, () => (
              <>You need to setup a passkey to approve this field.</>
            ))
            .with({ role: RecipientRole.APPROVER, actionTarget: "DOCUMENT" }, () => (
              <>You need to setup a passkey to approve this document.</>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "FIELD" }, () => (
              <>You need to setup a passkey to view this field.</>
            ))
            .with({ role: RecipientRole.VIEWER, actionTarget: "DOCUMENT" }, () => (
              <>You need to setup a passkey to mark this document as viewed.</>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "FIELD" }, () => (
              <>You need to setup a passkey to view this field.</>
            ))
            .with({ role: RecipientRole.CC, actionTarget: "DOCUMENT" }, () => (
              <>You need to setup a passkey to view this document.</>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "FIELD" }, () => (
              <>You need to setup a passkey to assist with this field.</>
            ))
            .with({ role: RecipientRole.ASSISTANT, actionTarget: "DOCUMENT" }, () => (
              <>You need to setup a passkey to assist with this document.</>
            ))
            .exhaustive()}
        </Notice>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>

          <PasskeyCreateDialog
            onSuccess={async () => refetchPasskeys()}
            trigger={<Button>Setup</Button>}
          />
        </DialogFooter>
      </Stack>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset disabled={isCurrentlyAuthenticating}>
          <Stack gap="md">
            <FormField
              control={form.control}
              name="passkeyId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Passkey</FormLabel>

                  <FormControl>
                    <Select {...field} onValueChange={field.onChange}>
                      <SelectTrigger className={classes.selectMuted}>
                        <SelectValue
                          data-testid="documentAccessSelectValue"
                          placeholder="Select passkey"
                        />
                      </SelectTrigger>

                      <SelectContent position="popper">
                        {passkeyData.passkeys.map((passkey) => (
                          <SelectItem key={passkey.id} value={String(passkey.id)}>
                            {passkey.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />

            {formErrorCode && (
              <Notice tone="danger" title="Unauthorized">
                We were unable to verify your details. Please try again or contact support
              </Notice>
            )}

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>

              <Button type="submit" loading={isCurrentlyAuthenticating}>
                Sign
              </Button>
            </DialogFooter>
          </Stack>
        </fieldset>
      </form>
    </Form>
  );
};

const PasskeyFormSkeleton = () => (
  <Stack gap="md" aria-busy>
    <Stack gap="xs">
      <SkeletonLine width={80} />
      <SkeletonBlock height={36} />
    </Stack>

    <Group justify="flex-end" gap="sm">
      <SkeletonLine width={80} height={36} />
      <SkeletonLine width={80} height={36} />
    </Group>
  </Stack>
);
