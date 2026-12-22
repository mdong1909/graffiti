import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TRecipientAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Form, FormField, FormItem } from "@graffiti/ui/primitives/form/form";
import { Notice } from "@graffiti/ui/primitives/notice";
import { PinInput, PinInputGroup, PinInputSlot } from "@graffiti/ui/primitives/pin-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack, Text } from "@mantine/core";
import { ArrowLeftIcon, DeviceMobileIcon, EnvelopeIcon, KeyIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import {
  requestAccessAuth2FAEmail,
  requestAccessAuthExternal2FACode,
} from "~/client/signing/sign-routes";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";

import classes from "./access-auth-2fa-form.module.css";

type FormStep = "method-selection" | "code-input";
type TwoFactorMethod = "email" | "authenticator" | "external";
type ExternalCodeError = "not-sent" | "too-many-requests";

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
  const { user, derivedRecipientAccessAuth } = useRequiredDocumentSigningAuthContext();

  const allowsTwoFactorAuth = derivedRecipientAccessAuth.includes("TWO_FACTOR_AUTH");
  const allowsExternal2FA = derivedRecipientAccessAuth.includes("EXTERNAL_TWO_FACTOR_AUTH");
  const hasAuthenticatorEnabled = user?.twoFactorEnabled === true;

  // Email always comes with TWO_FACTOR_AUTH, so a choice exists only when a second method does.
  const hasMethodChoice = allowsTwoFactorAuth && (hasAuthenticatorEnabled || allowsExternal2FA);
  const onlyMethod: TwoFactorMethod = allowsTwoFactorAuth ? "email" : "external";

  const [step, setStep] = useState<FormStep>(hasMethodChoice ? "method-selection" : "code-input");
  const [selectedMethod, setSelectedMethod] = useState<TwoFactorMethod | null>(
    hasMethodChoice ? null : onlyMethod,
  );

  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [millisecondsRemaining, setMillisecondsRemaining] = useState<number | null>(null);
  const [externalCodeError, setExternalCodeError] = useState<ExternalCodeError | null>(null);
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

  const requestExternal2FACode = async () =>
    await whileRequestingCode(async () => await requestAccessAuthExternal2FACode(token));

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

    // A failed send still shows the code input, where the recipient can ask for the code again.
    if (method === "external") {
      void requestExternalCode();
    }

    setStep("code-input");
  };

  const onFormSubmit = (data: TAccessAuth2FAFormSchema) => {
    if (!selectedMethod) {
      return;
    }

    // Prepare the auth options for the completion attempt
    const accessAuthOptions: TRecipientAccessAuth =
      selectedMethod === "external"
        ? { type: "EXTERNAL_TWO_FACTOR_AUTH", token: data.token }
        : { type: "TWO_FACTOR_AUTH", token: data.token, method: selectedMethod };

    onSubmit(accessAuthOptions);
  };

  const onGoBack = () => {
    setStep("method-selection");
    setSelectedMethod(null);
    setExpiresAt(null);
    setMillisecondsRemaining(null);
    setExternalCodeError(null);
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

  const requestExternalCode = async () => {
    setExternalCodeError(null);

    try {
      const result = await requestExternal2FACode();

      setExpiresAt(result.expiresAt);
      setMillisecondsRemaining(result.expiresAt.valueOf() - Date.now());
    } catch (error_) {
      const error = AppError.parseError(error_);

      setExternalCodeError(
        error.code === AppErrorCode.TOO_MANY_REQUESTS ? "too-many-requests" : "not-sent",
      );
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

    // A refused code mounts this form again with an error. The last code from the sender is still
    // valid and every send costs them a message, so wait for the recipient to ask for another one.
    if (onlyMethod === "external" && error) {
      return;
    }

    const timeout = setTimeout(
      () => void (onlyMethod === "email" ? requestEmailCode() : requestExternalCode()),
      0,
    );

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

            {allowsExternal2FA && (
              <Button
                type="button"
                variant="outline"
                className={classes.methodButton}
                onClick={async () => onMethodSelect("external")}
                disabled={isRequestingCode}
              >
                <DeviceMobileIcon size={24} className={classes.methodIcon} />
                <div className={classes.methodText}>
                  <Text fw={500} size="sm">
                    Code from the sender
                  </Text>
                  <Text c="dimmed" size="sm">
                    The sender of this document will send you a 6-digit code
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
              .with("external", () => (
                <>
                  The sender of this document has sent you a 6-digit verification code. Please enter
                  it below to complete the document.
                </>
              ))
              .otherwise(() => (
                <>
                  Please open your authenticator app and enter the 6-digit code for this document.
                </>
              ))}
          </Text>

          {externalCodeError && (
            <Notice tone="danger" className={classes.alert}>
              {match(externalCodeError)
                .with("not-sent", () => (
                  <>
                    We could not send your code. Try again, or contact the sender of this document.
                  </>
                ))
                .with("too-many-requests", () => (
                  <>
                    You have requested too many codes. Enter the most recent code, or wait 15
                    minutes and try again.
                  </>
                ))
                .exhaustive()}
            </Notice>
          )}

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

                  {(selectedMethod === "email" || selectedMethod === "external") && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={classes.fullWidth}
                      onClick={selectedMethod === "email" ? requestEmailCode : requestExternalCode}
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
