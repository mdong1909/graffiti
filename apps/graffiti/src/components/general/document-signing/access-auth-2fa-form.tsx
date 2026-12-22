import type { TRecipientAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Form, FormField, FormItem } from "@graffiti/ui/primitives/form/form";
import { Notice } from "@graffiti/ui/primitives/notice";
import { PinInput, PinInputGroup, PinInputSlot } from "@graffiti/ui/primitives/pin-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack, Text } from "@mantine/core";
import { ArrowLeftIcon, EnvelopeIcon, KeyIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { requestAccessAuth2FAEmail } from "~/client/signing/sign-routes";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "./access-auth-2fa-form.module.css";

type FormStep = "method-selection" | "code-input";
type TwoFactorMethod = "email" | "authenticator";

const ZAccessAuth2FAFormSchema = z.object({
  token: z.string().length(6, { message: "Token must be 6 characters long" }),
});

type TAccessAuth2FAFormSchema = z.infer<typeof ZAccessAuth2FAFormSchema>;

export type AccessAuth2FAFormProps = {
  onSubmit: (accessAuthOptions: TRecipientAccessAuth) => void;
  token: string;
  error?: string | null;
};

export const AccessAuth2FAForm = ({ onSubmit, token, error }: AccessAuth2FAFormProps) => {
  const { user } = useRequiredDocumentSigningAuthContext();

  const hasAuthenticatorEnabled = user?.twoFactorEnabled === true;

  // Email always works, so a choice exists only when the recipient also has an authenticator app.
  const hasMethodChoice = hasAuthenticatorEnabled;

  const [step, setStep] = useState<FormStep>(hasMethodChoice ? "method-selection" : "code-input");
  const [selectedMethod, setSelectedMethod] = useState<TwoFactorMethod | null>(
    hasMethodChoice ? null : "email",
  );

  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [millisecondsRemaining, setMillisecondsRemaining] = useState<number | null>(null);
  const [emailCodeError, setEmailCodeError] = useState<string | null>(null);

  const [isRequestingCode, setIsRequestingCode] = useState(false);

  const whileRequestingCode = async <T,>(request: () => Promise<T>) => {
    setIsRequestingCode(true);

    try {
      return await request();
    } finally {
      setIsRequestingCode(false);
    }
  };

  const request2FAEmail = async () =>
    await whileRequestingCode(async () => await requestAccessAuth2FAEmail(token));

  const form = useForm({
    resolver: zodResolver(ZAccessAuth2FAFormSchema),
    defaultValues: {
      token: "",
    },
  });

  const onMethodSelect = async (method: TwoFactorMethod) => {
    setSelectedMethod(method);

    if (method === "email") {
      setEmailCodeError(null);

      try {
        const result = await request2FAEmail();

        setExpiresAt(result.expiresAt);
        setMillisecondsRemaining(result.expiresAt.valueOf() - Date.now());

        setStep("code-input");
      } catch {
        setEmailCodeError(EMAIL_CODE_ERROR);

        return;
      }
    }

    setStep("code-input");
  };

  const onFormSubmit = (data: TAccessAuth2FAFormSchema) => {
    if (!selectedMethod) {
      return;
    }

    // Prepare the auth options for the completion attempt
    const accessAuthOptions: TRecipientAccessAuth = {
      type: "TWO_FACTOR_AUTH",
      token: data.token,
      method: selectedMethod,
    };

    onSubmit(accessAuthOptions);
  };

  const onGoBack = () => {
    setStep("method-selection");
    setSelectedMethod(null);
    setExpiresAt(null);
    setMillisecondsRemaining(null);
    setEmailCodeError(null);
  };

  const requestEmailCode = async () => {
    if (selectedMethod !== "email") {
      return;
    }

    setEmailCodeError(null);

    try {
      const result = await request2FAEmail();

      setExpiresAt(result.expiresAt);
      setMillisecondsRemaining(result.expiresAt.valueOf() - Date.now());
    } catch {
      setEmailCodeError(EMAIL_CODE_ERROR);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (expiresAt) {
        setMillisecondsRemaining(expiresAt.valueOf() - Date.now());
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  // Deferred so StrictMode's dev-only effect re-run cancels the first call. Calling it
  // directly sends two codes, and a ref guard leaves isPending stuck on true.
  useEffect(() => {
    if (hasMethodChoice) {
      return;
    }

    const timeout = setTimeout(() => void requestEmailCode(), 0);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <Stack gap="md" className={classes.root}>
      {error && (
        <Notice tone="danger" className={classes.alert}>
          {error}
        </Notice>
      )}

      {step === "method-selection" && (
        <Stack gap="md">
          <div>
            <Text component="h3" fw={600} size="lg">
              Choose verification method
            </Text>
            <Text c="dimmed" size="sm">
              Please select how you'd like to receive your verification code.
            </Text>
          </div>

          <Stack gap="sm">
            <Button
              type="button"
              variant="outline"
              className={classes.methodButton}
              onClick={async () => onMethodSelect("email")}
              disabled={isRequestingCode}
            >
              <EnvelopeIcon size={24} className={classes.methodIcon} />
              <div className={classes.methodText}>
                <Text fw={500} size="sm">
                  Email verification
                </Text>
                <Text c="dimmed" size="sm">
                  We'll send a 6-digit code to your email
                </Text>
              </div>
            </Button>

            {hasAuthenticatorEnabled && (
              <Button
                type="button"
                variant="outline"
                className={classes.methodButton}
                onClick={async () => onMethodSelect("authenticator")}
                disabled={isRequestingCode}
              >
                <KeyIcon size={24} className={classes.methodIcon} />
                <div className={classes.methodText}>
                  <Text fw={500} size="sm">
                    Authenticator app
                  </Text>
                  <Text c="dimmed" size="sm">
                    Use your authenticator app to generate a code
                  </Text>
                </div>
              </Button>
            )}

            <ControlNote>{emailCodeError}</ControlNote>
          </Stack>
        </Stack>
      )}

      {step === "code-input" && (
        <Stack gap="md">
          <Group gap="xs">
            {hasMethodChoice && (
              <Button type="button" variant="ghost" size="sm" onClick={onGoBack}>
                <ArrowLeftIcon size={24} className={classes.icon} />
              </Button>
            )}

            <Text component="h3" fw={600} size="lg">
              Enter verification code
            </Text>
          </Group>

          <Text component="div" c="dimmed" size="sm">
            {match(selectedMethod)
              .with("email", () => (
                <>
                  We've sent a 6-digit verification code to your email. Please enter it below to
                  complete the document.
                </>
              ))
              .otherwise(() => (
                <>
                  Please open your authenticator app and enter the 6-digit code for this document.
                </>
              ))}
          </Text>

          <Form {...form}>
            <form id="access-auth-2fa-form" onSubmit={form.handleSubmit(onFormSubmit)}>
              <fieldset disabled={isRequestingCode || form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="token"
                  render={({ field }) => (
                    <FormItem className={classes.pinField}>
                      <PinInput
                        {...field}
                        maxLength={6}
                        autoFocus
                        inputMode="numeric"
                        pattern="^\d+$"
                        aria-label="2FA code"
                        containerClassName={classes.pinContainer}
                      >
                        <PinInputGroup className={classes.pinGroup}>
                          <PinInputSlot className={classes.pinSlot} index={0} />
                          <PinInputSlot className={classes.pinSlot} index={1} />
                          <PinInputSlot className={classes.pinSlot} index={2} />
                          <PinInputSlot className={classes.pinSlot} index={3} />
                          <PinInputSlot className={classes.pinSlot} index={4} />
                          <PinInputSlot className={classes.pinSlot} index={5} />
                        </PinInputGroup>
                      </PinInput>

                      {expiresAt && millisecondsRemaining !== null && (
                        <div
                          className={cn(
                            classes.expiry,
                            millisecondsRemaining <= 0 && classes.expired,
                          )}
                        >
                          Expires in{" "}
                          {DateTime.fromMillis(Math.max(millisecondsRemaining, 0)).toFormat(
                            "mm:ss",
                          )}
                        </div>
                      )}
                    </FormItem>
                  )}
                />

                <Stack gap="xs" mt="md">
                  <Button
                    type="submit"
                    form="access-auth-2fa-form"
                    className={classes.fullWidth}
                    disabled={!form.formState.isValid}
                    loading={isRequestingCode || form.formState.isSubmitting}
                  >
                    Verify & Complete
                  </Button>

                  {selectedMethod === "email" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={classes.fullWidth}
                      onClick={requestEmailCode}
                      loading={isRequestingCode}
                    >
                      Resend code
                    </Button>
                  )}

                  <ControlNote>{emailCodeError}</ControlNote>
                </Stack>
              </fieldset>
            </form>
          </Form>
        </Stack>
      )}
    </Stack>
  );
};

const EMAIL_CODE_ERROR =
  "We encountered an unknown error while attempting to request the two-factor authentication code. Please try again later.";
