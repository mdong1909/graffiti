import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  EMAIL_CHANGE_MINUTES,
  ZEmailChangeSchema,
  ZConfirmEmailChangeSchema,
} from "@graffiti/shared/types/auth/email-change.ts";
import type { EmailChangeProof } from "@graffiti/shared/types/auth/email-change.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, Text, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type Props = { currentEmail: string } & (
  | { onRequest: (email: string) => Promise<void>; onConfirm?: never }
  | { onConfirm: (proof: EmailChangeProof) => Promise<void>; onRequest?: never }
);

export const EmailChangeDialog = ({ currentEmail, onRequest, onConfirm }: Props) => {
  const [opened, setOpened] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const form = useForm<EmailChangeProof>({
    defaultValues: { email: "", currentCode: "", newCode: "" },
    resolver: onConfirm ? zodResolver(ZConfirmEmailChangeSchema) : undefined,
  });
  const pending = form.formState.isSubmitting;
  const close = () => {
    if (!pending) {
      setOpened(false);
    }
  };
  const submit = form.handleSubmit(async (input) => {
    const address = ZEmailChangeSchema.safeParse(input);
    if (!address.success || address.data.email === currentEmail.toLowerCase()) {
      form.setError("email", { message: "Enter a different, valid email address." });
      return;
    }
    try {
      if (onRequest) {
        await onRequest(address.data.email);
        setSentTo(address.data.email);
      } else {
        await onConfirm(input);
        setOpened(false);
      }
    } catch (cause) {
      const error = AppError.parseError(cause);
      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError("email", { message: "This address is unavailable. Try another email." });
        return;
      }
      form.setError("root", {
        message:
          error.code === AppErrorCode.TOO_MANY_REQUESTS
            ? "Too many attempts. Try again later."
            : onRequest
              ? "Couldn’t send the codes. Check the address and try again."
              : "Check the address and both codes. If they expired, ask an admin for new codes.",
      });
    }
  });
  const title = onRequest ? "Change email" : "Confirm email change";
  return (
    <>
      <Button
        variant="default"
        fullWidth={!!onRequest}
        size={onRequest ? "sm" : "xs"}
        onClick={() => {
          form.reset();
          setSentTo("");
          setOpened(true);
        }}
      >
        {onRequest ? title : "Confirm change"}
      </Button>
      <Dialog
        opened={opened}
        onClose={close}
        icon={EnvelopeSimpleIcon}
        title={sentTo ? "Codes sent" : title}
        error={form.formState.errors.root?.message}
        onSubmit={sentTo ? undefined : submit}
        footer={
          sentTo ? (
            <Button onClick={close}>Done</Button>
          ) : (
            <>
              <Button variant="default" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                loading={pending}
                loadingLabel={onRequest ? "Sending…" : "Confirming…"}
              >
                {onRequest ? "Send codes" : "Change email"}
              </LoadingButton>
            </>
          )
        }
      >
        {sentTo ? (
          <Text size="sm">
            We sent codes to {currentEmail} and {sentTo}. The member has {EMAIL_CHANGE_MINUTES}{" "}
            minutes to enter both in Settings → Profile → Confirm change.
          </Text>
        ) : (
          <FormSection>
            <Fieldset variant="unstyled" disabled={pending}>
              <Stack gap="sm">
                <Text size="sm">
                  {onRequest
                    ? `We’ll send one code to ${currentEmail} and one to the new address. Only the member can confirm the change. New codes replace any previous ones.`
                    : `Enter both codes within ${EMAIL_CHANGE_MINUTES} minutes. Your new email will be used for sign-in and password resets. Other devices will be signed out.`}
                </Text>
                <Controller
                  control={form.control}
                  name="email"
                  render={({ field, fieldState }) => (
                    <TextInput
                      {...field}
                      type="email"
                      label="New email"
                      autoComplete="off"
                      data-autofocus
                      error={fieldState.error?.message}
                    />
                  )}
                />
                {onConfirm &&
                  (["currentCode", "newCode"] as const).map((name) => (
                    <Controller
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field, fieldState }) => (
                        <TextInput
                          {...field}
                          label={
                            name === "currentCode"
                              ? `Code sent to ${currentEmail}`
                              : "Code sent to new email"
                          }
                          inputMode="numeric"
                          autoComplete="off"
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  ))}
              </Stack>
            </Fieldset>
          </FormSection>
        )}
      </Dialog>
    </>
  );
};
