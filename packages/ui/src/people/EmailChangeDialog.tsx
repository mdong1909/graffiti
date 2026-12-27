import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  EMAIL_CHANGE_MINUTES,
  ZEmailChangeSchema,
  ZConfirmEmailChangeSchema,
} from "@graffiti/shared/types/auth/email-change.ts";
import { Button, Fieldset, Stack, Text, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type Props = { currentEmail: string } & (
  | { onRequest: (email: string) => Promise<void>; onConfirm?: never; newEmail?: never }
  | {
      onConfirm: (currentCode: string) => Promise<void>;
      newEmail: string;
      onRequest?: never;
      defaultOpened?: boolean;
    }
);

export const EmailChangeDialog = (props: Props) => {
  const { currentEmail, onRequest, onConfirm, newEmail } = props;
  const [opened, setOpened] = useState((props.onConfirm && props.defaultOpened) || false);
  const [sentTo, setSentTo] = useState("");
  const form = useForm({ defaultValues: { value: "" } });
  const pending = form.formState.isSubmitting;
  const close = () => {
    if (!pending) {
      setOpened(false);
    }
  };
  const submit = form.handleSubmit(async (input) => {
    const schema = onRequest
      ? ZEmailChangeSchema.shape.email
      : ZConfirmEmailChangeSchema.shape.currentCode;
    const parsed = schema.safeParse(input.value);
    if (!parsed.success) {
      form.setError("value", { message: parsed.error.issues[0].message });
      return;
    }
    try {
      if (onRequest) {
        if (parsed.data === currentEmail.toLowerCase()) {
          form.setError("value", { message: "Enter a different email address." });
          return;
        }
        await onRequest(parsed.data);
        setSentTo(parsed.data);
      } else {
        await onConfirm(parsed.data);
        setOpened(false);
      }
    } catch (cause) {
      const error = AppError.parseError(cause);
      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError("root", {
          message: "This address is unavailable. Ask for a different address.",
        });
        return;
      }
      form.setError("root", {
        message:
          error.code === AppErrorCode.TOO_MANY_REQUESTS
            ? "Too many attempts. Try again later."
            : onRequest
              ? "Couldn’t send the request. Check the address and try again."
              : "Check the code. If the link expired, ask an admin for a new one.",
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
        title={sentTo ? "Request sent" : title}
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
                {onRequest ? "Send request" : "Change email"}
              </LoadingButton>
            </>
          )
        }
      >
        {sentTo ? (
          <Text size="sm">
            We sent a link to {sentTo} and a code to {currentEmail}. The member has{" "}
            {EMAIL_CHANGE_MINUTES} minutes to confirm the change.
          </Text>
        ) : (
          <FormSection>
            <Fieldset variant="unstyled" disabled={pending}>
              <Stack gap="sm">
                <Text size="sm">
                  {onRequest ? (
                    `We’ll send a link to the new address and a code to ${currentEmail}. Only the member can confirm. Sending another request replaces the previous one.`
                  ) : (
                    <>
                      Change your sign-in and recovery email to <strong>{newEmail}</strong>? Enter
                      the code from your current inbox. Other devices will be signed out.
                    </>
                  )}
                </Text>
                <Controller
                  control={form.control}
                  name="value"
                  render={({ field, fieldState }) => (
                    <TextInput
                      {...field}
                      type={onRequest ? "email" : "text"}
                      label={onRequest ? "New email" : `Code sent to ${currentEmail}`}
                      inputMode={onRequest ? "email" : "numeric"}
                      autoComplete="off"
                      data-autofocus
                      error={fieldState.error?.message}
                    />
                  )}
                />
              </Stack>
            </Fieldset>
          </FormSection>
        )}
      </Dialog>
    </>
  );
};
