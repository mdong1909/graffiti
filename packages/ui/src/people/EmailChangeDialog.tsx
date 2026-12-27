import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  EMAIL_CHANGE_MINUTES,
  ZEmailChangeSchema,
} from "@graffiti/shared/types/auth/email-change.ts";
import { Button, Fieldset, Stack, Text, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type Props =
  | { onRequest: (email: string) => Promise<void>; onConfirm?: never; newEmail?: never }
  | {
      onConfirm: () => Promise<void>;
      newEmail: string;
      onRequest?: never;
      defaultOpened?: boolean;
    };

export const EmailChangeDialog = (props: Props) => {
  const { onRequest, onConfirm, newEmail } = props;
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
    try {
      if (onRequest) {
        const parsed = ZEmailChangeSchema.shape.email.safeParse(input.value);
        if (!parsed.success) {
          form.setError("value", { message: parsed.error.issues[0].message });
          return;
        }
        await onRequest(parsed.data);
        setSentTo(parsed.data);
      } else {
        await onConfirm();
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
              : "This link may have expired. Ask an admin for a new one.",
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
            We sent a link to {sentTo}. The member has {EMAIL_CHANGE_MINUTES} minutes to confirm the
            change.
          </Text>
        ) : (
          <FormSection>
            <Fieldset variant="unstyled" disabled={pending}>
              <Stack gap="sm">
                <Text size="sm">
                  {onRequest ? (
                    `We’ll send a link only to the new address. The current email stays active until the member confirms. Sending another request replaces the previous link.`
                  ) : (
                    <>
                      Change your sign-in and recovery email to <strong>{newEmail}</strong>? Other
                      devices will be signed out.
                    </>
                  )}
                </Text>
                {onRequest && (
                  <Controller
                    control={form.control}
                    name="value"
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
                )}
              </Stack>
            </Fieldset>
          </FormSection>
        )}
      </Dialog>
    </>
  );
};
