import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Group, Stack, Text } from "@mantine/core";
import { ArrowLeftIcon, EnvelopeIcon, KeyIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { DateTime } from "luxon";
import { useEffect, useEffectEvent, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { useOptionalSession } from "~/client/auth/session";
import { CodeInput } from "~/client/ui/code-input";

import { requestAccessAuth2FAEmail } from "../sign-routes";

import classes from "./access-auth-2fa-form.module.css";

type FormStep = "method-selection" | "code-input";
type TwoFactorMethod = "email" | "authenticator";

const ZAccessAuth2FAFormSchema = z.object({
  token: z.string().length(6, { message: "Token must be 6 characters long" }),
});

type TAccessAuth2FAFormSchema = z.infer<typeof ZAccessAuth2FAFormSchema>;

export type AccessAuth2FAFormProps = {
  onSubmit: (accessAuthOptions: TDocumentAccessAuth) => void;
  token: string;
  error?: string | null;
};

export const AccessAuth2FAForm = ({ onSubmit, token, error }: AccessAuth2FAFormProps) => {
  const { sessionData } = useOptionalSession();

  const hasAuthenticatorEnabled = sessionData?.user.twoFactorEnabled === true;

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
    const accessAuthOptions: TDocumentAccessAuth = {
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

  const requestFirstCode = useEffectEvent(() => {
    if (!hasMethodChoice) {
      void requestEmailCode();
    }
  });

  // Deferred so StrictMode's dev-only effect re-run cancels the first call. Calling it
  // directly sends two codes, and a ref guard leaves isPending stuck on true.
  useEffect(() => {
    const timeout = setTimeout(() => requestFirstCode(), 0);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <Stack gap="md">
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
              variant="default"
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
                variant="default"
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
              <Button type="button" variant="subtle" color="gray" size="xs" onClick={onGoBack}>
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

          <form id="access-auth-2fa-form" onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset disabled={isRequestingCode || form.formState.isSubmitting}>
              <Controller
                control={form.control}
                name="token"
                render={({ field }) => (
                  <div className={classes.pinField}>
                    <CodeInput
                      {...field}
                      length={6}
                      joined
                      autoFocus
                      inputMode="numeric"
                      pattern="^\d+$"
                      aria-label="2FA code"
                      slotClassName={classes.pinSlot}
                    />

                    {expiresAt && millisecondsRemaining !== null && (
                      <div
                        className={clsx(
                          classes.expiry,
                          millisecondsRemaining <= 0 && classes.expired,
                        )}
                      >
                        Expires in{" "}
                        {DateTime.fromMillis(Math.max(millisecondsRemaining, 0)).toFormat("mm:ss")}
                      </div>
                    )}
                  </div>
                )}
              />

              <Stack gap="xs" mt="md">
                <LoadingButton
                  type="submit"
                  form="access-auth-2fa-form"
                  className={classes.fullWidth}
                  disabled={!form.formState.isValid}
                  loading={isRequestingCode || form.formState.isSubmitting}
                  loadingLabel={isRequestingCode ? "Sending code…" : "Verifying…"}
                >
                  Verify & Complete
                </LoadingButton>

                {selectedMethod === "email" && (
                  <LoadingButton
                    type="button"
                    variant="subtle"
                    color="gray"
                    size="xs"
                    className={classes.fullWidth}
                    onClick={requestEmailCode}
                    loading={isRequestingCode}
                    loadingLabel="Sending…"
                  >
                    Resend code
                  </LoadingButton>
                )}

                <ControlNote>{emailCodeError}</ControlNote>
              </Stack>
            </fieldset>
          </form>
        </Stack>
      )}
    </Stack>
  );
};

const EMAIL_CODE_ERROR =
  "We encountered an unknown error while attempting to request the two-factor authentication code. Please try again later.";
