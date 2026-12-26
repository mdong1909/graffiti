import { formatPath } from "@graffiti/shared/constants/app.ts";
import { ZCurrentPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Input, PasswordInput, Stack, TextInput } from "@mantine/core";
import { Turnstile } from "@marsidev/react-turnstile";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import {
  GoogleLogoIcon,
  IdentificationCardIcon,
  KeyIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { Link, useRouter } from "@void/react";
import { clsx } from "clsx";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { CodeInput } from "~/client/ui/code-input";

import { authClient } from "./auth-client";
import { AuthErrorCode, SIGN_IN_ERROR_MESSAGES, getAuthErrorCode } from "./auth-errors";
import { AuthDivider, AuthProviderButton } from "./auth-form-parts";

import formClasses from "../ui/form.module.css";
import classes from "./auth-form.module.css";

const handleFallbackErrorMessages = (code: string) => {
  const message = SIGN_IN_ERROR_MESSAGES[code];

  if (!message) {
    return "An unknown error occurred";
  }

  return message;
};

const LOGIN_REDIRECT_PATH = formatPath("/");

/** Added to `/signin` after a password reset, so the form can say the new password is set. */
export const PASSWORD_UPDATED_PARAM = "passwordUpdated";

const ZSignInFormSchema = z.object({
  email: zEmail().min(1),
  password: ZCurrentPasswordSchema,
  totpCode: z.string().trim().optional(),
  backupCode: z.string().trim().optional(),
});

export type TSignInFormSchema = z.infer<typeof ZSignInFormSchema>;

export type SignInFormProps = {
  className?: string;
  initialEmail?: string;
  isGoogleSSOEnabled?: boolean;
  isMicrosoftSSOEnabled?: boolean;
  isOIDCSSOEnabled?: boolean;
  oidcProviderLabel?: string;
  returnTo?: string;

  hideForgotPassword?: boolean;

  /** Called instead of navigating to `/unverified-account`. */
  onUnverifiedEmail?: () => void;
};

export const SignInForm = ({
  className,
  initialEmail,
  isGoogleSSOEnabled,
  isMicrosoftSSOEnabled,
  isOIDCSSOEnabled,
  oidcProviderLabel,
  returnTo,
  hideForgotPassword = false,
  onUnverifiedEmail,
}: SignInFormProps) => {
  const router = useRouter();
  const totpCodeId = useId();

  const [isTwoFactorAuthenticationDialogOpen, setIsTwoFactorAuthenticationDialogOpen] =
    useState(false);

  const [twoFactorAuthenticationMethod, setTwoFactorAuthenticationMethod] = useState<
    "totp" | "backup"
  >("totp");

  const hasSocialAuthEnabled = isGoogleSSOEnabled || isMicrosoftSSOEnabled || isOIDCSSOEnabled;

  const turnstileSiteKey = getConfig().VITE_TURNSTILE_SITE_KEY;
  const turnstileRef = useRef<TurnstileInstance>(null);

  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);

  const [signInError, setSignInError] = useState<SignInError | null>(null);

  const isPasswordUpdated = router.query.get(PASSWORD_UPDATED_PARAM) === "1";

  const redirectPath = useMemo(() => {
    // Handle SSR
    if (typeof window === "undefined") {
      return LOGIN_REDIRECT_PATH;
    }

    let url = new URL(returnTo || LOGIN_REDIRECT_PATH, window.location.origin);

    // Don't allow different origins
    if (url.origin !== window.location.origin) {
      url = new URL(LOGIN_REDIRECT_PATH, window.location.origin);
    }

    return `${url.pathname}${url.search}${url.hash}`;
  }, [returnTo]);

  const form = useForm<TSignInFormSchema>({
    values: {
      email: initialEmail ?? "",
      password: "",
      totpCode: "",
      backupCode: "",
    },
    resolver: zodResolver(ZSignInFormSchema),
  });

  // The form has answered before the browser has left for the next page, so it stays busy until then.
  const [isLeaving, setIsLeaving] = useState(false);

  const isSubmitting = form.formState.isSubmitting || isLeaving;

  const onCloseTwoFactorAuthenticationDialog = () => {
    form.setValue("totpCode", "");
    form.setValue("backupCode", "");

    setSignInError(null);
    setIsTwoFactorAuthenticationDialogOpen(false);
  };

  const onToggleTwoFactorAuthenticationMethodClick = () => {
    const method = twoFactorAuthenticationMethod === "totp" ? "backup" : "totp";

    if (method === "totp") {
      form.setValue("backupCode", "");
    }

    if (method === "backup") {
      form.setValue("totpCode", "");
    }

    setTwoFactorAuthenticationMethod(method);
  };

  const onSignInWithPasskey = async () => {
    setSignInError(null);

    if (!browserSupportsWebAuthn()) {
      setSignInError({
        title: "Not supported",
        description: "Passkeys are not supported on this browser",
      });

      return;
    }

    setIsPasskeyLoading(true);

    const { error } = await authClient.signIn.passkey();

    if (!error) {
      window.location.assign(redirectPath);

      return;
    }

    setIsPasskeyLoading(false);

    // The person closed the browser's passkey prompt.
    if (getAuthErrorCode(error) === "AUTH_CANCELLED") {
      return;
    }

    setSignInError({
      title: "Something went wrong",
      description: handleFallbackErrorMessages(getAuthErrorCode(error)),
    });
  };

  const verifyTwoFactorCode = async ({ totpCode, backupCode }: TSignInFormSchema) => {
    const { error } =
      twoFactorAuthenticationMethod === "totp"
        ? await authClient.twoFactor.verifyTotp({ code: totpCode ?? "" })
        : await authClient.twoFactor.verifyBackupCode({ code: backupCode ?? "" });

    if (!error) {
      setIsLeaving(true);
      window.location.assign(redirectPath);

      return;
    }

    const code = getAuthErrorCode(error);

    const errorMessage = match(code)
      .with(
        AuthErrorCode.InvalidTwoFactorCode,
        AuthErrorCode.InvalidBackupCode,
        () => "The two-factor authentication code provided is incorrect.",
      )
      .otherwise(() => handleFallbackErrorMessages(code));

    setSignInError({
      title: "Unable to sign in",
      description: errorMessage,
    });
  };

  const onFormSubmit = async (values: TSignInFormSchema) => {
    setSignInError(null);

    if (isTwoFactorAuthenticationDialogOpen) {
      await verifyTwoFactorCode(values);

      return;
    }

    const $turnstile = turnstileRef.current;

    let token: string | undefined;

    if (turnstileSiteKey) {
      token = await $turnstile?.getResponsePromise(3000).catch((error: unknown) => undefined);

      if (!token) {
        setSignInError({
          title: "Human verification required",
          description: "Please complete the CAPTCHA challenge before signing in.",
        });

        return;
      }
    }

    const { data, error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
      callbackURL: redirectPath,
      fetchOptions: token
        ? {
            headers: {
              "x-captcha-response": token,
            },
          }
        : undefined,
    });

    if (!error) {
      if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
        setIsTwoFactorAuthenticationDialogOpen(true);

        return;
      }

      setIsLeaving(true);

      return;
    }

    const code = getAuthErrorCode(error);

    if (code === AuthErrorCode.UnverifiedEmail) {
      if (onUnverifiedEmail) {
        onUnverifiedEmail();

        return;
      }

      await router.visit("/unverified-account");

      return;
    }

    const errorMessage = match(code)
      .with(AuthErrorCode.InvalidCredentials, () => "The email or password provided is incorrect.")
      .with(
        AuthErrorCode.MissingCaptcha,
        AuthErrorCode.CaptchaFailed,
        () => `We were unable to verify that you're human. Please try again.`,
      )
      .otherwise(() => handleFallbackErrorMessages(code));

    setSignInError({
      title: "Unable to sign in",
      description: errorMessage,
    });

    $turnstile?.reset();
  };

  const onSocialSignInError = () => {
    setSignInError({
      title: "An unknown error occurred",
      description:
        "We encountered an unknown error while attempting to sign you In. Please try again later.",
    });
  };

  const onSignInWithGoogleClick = async () => {
    setSignInError(null);

    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: redirectPath,
      errorCallbackURL: "/signin",
    });

    if (error) {
      onSocialSignInError();
    }
  };

  const onSignInWithMicrosoftClick = async () => {
    setSignInError(null);

    const { error } = await authClient.signIn.social({
      provider: "microsoft",
      callbackURL: redirectPath,
      errorCallbackURL: "/signin",
    });

    if (error) {
      onSocialSignInError();
    }
  };

  const onSignInWithOIDCClick = async () => {
    setSignInError(null);

    const { error } = await authClient.signIn.social({
      provider: "oidc",
      callbackURL: redirectPath,
      errorCallbackURL: "/signin",
    });

    if (error) {
      onSocialSignInError();
    }
  };

  useEffect(() => {
    const hash = window.location.hash.slice(1);

    const params = new URLSearchParams(hash);

    const email = params.get("email");

    if (email) {
      form.setValue("email", email);
    }
  }, [form]);

  // The browser's Back can bring this page back as it was left, still busy.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsLeaving(false);
        setIsPasskeyLoading(false);
      }
    };

    window.addEventListener("pageshow", onPageShow);

    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return (
    <>
      <form
        method="post"
        className={clsx(formClasses.form, className)}
        onSubmit={(event) => {
          void form.handleSubmit(onFormSubmit)(event);
        }}
      >
        <Fieldset
          variant="unstyled"
          className={formClasses.stack}
          disabled={isSubmitting || isPasskeyLoading}
        >
          {signInError && !isTwoFactorAuthenticationDialogOpen && (
            <Notice tone="danger" title={signInError.title}>
              {signInError.description}
            </Notice>
          )}

          {isPasswordUpdated && !signInError && (
            <Notice tone="positive" title="Password updated">
              Your password has been updated successfully.
            </Notice>
          )}

          <>
            <Controller
              control={form.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Email"
                  error={fieldState.error?.message}
                  type="email"
                  {...field}
                />
              )}
            />

            <Controller
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <div>
                  <PasswordInput label="Password" error={fieldState.error?.message} {...field} />

                  {!hideForgotPassword && (
                    <p className={classes.forgotPassword}>
                      <Link href="/forgot-password" className={classes.mutedLink}>
                        Forgot your password?
                      </Link>
                    </p>
                  )}
                </div>
              )}
            />

            {turnstileSiteKey && !isTwoFactorAuthenticationDialogOpen && (
              <Turnstile
                ref={turnstileRef}
                siteKey={turnstileSiteKey}
                options={{
                  size: "flexible",
                  appearance: "always",
                }}
              />
            )}

            <LoadingButton
              type="submit"
              size="md"
              loading={isSubmitting}
              loadingLabel="Signing in…"
            >
              Sign In
            </LoadingButton>
          </>

          {hasSocialAuthEnabled && <AuthDivider label="Or continue with" />}

          {isGoogleSSOEnabled && (
            <AuthProviderButton
              icon={<GoogleLogoIcon size={16} className={classes.providerIcon} />}
              disabled={isSubmitting}
              onClick={onSignInWithGoogleClick}
            >
              Google
            </AuthProviderButton>
          )}

          {isMicrosoftSSOEnabled && (
            <AuthProviderButton
              icon={
                <img
                  className={classes.providerImage}
                  alt="Microsoft Logo"
                  src="/static/microsoft.svg"
                />
              }
              disabled={isSubmitting}
              onClick={onSignInWithMicrosoftClick}
            >
              Microsoft
            </AuthProviderButton>
          )}

          {isOIDCSSOEnabled && (
            <AuthProviderButton
              icon={<IdentificationCardIcon size={16} className={classes.providerIcon} />}
              disabled={isSubmitting}
              onClick={onSignInWithOIDCClick}
            >
              {oidcProviderLabel || "OIDC"}
            </AuthProviderButton>
          )}

          <AuthProviderButton
            icon={<KeyIcon size={24} className={classes.providerIcon} />}
            disabled={isSubmitting}
            loading={isPasskeyLoading}
            loadingLabel="Signing in…"
            onClick={onSignInWithPasskey}
          >
            Passkey
          </AuthProviderButton>
        </Fieldset>
      </form>

      <Dialog
        opened={isTwoFactorAuthenticationDialogOpen}
        onClose={onCloseTwoFactorAuthenticationDialog}
        icon={ShieldCheckIcon}
        title="Two-Factor Authentication"
        onSubmit={(event) => {
          void form.handleSubmit(onFormSubmit)(event);
        }}
        error={isTwoFactorAuthenticationDialogOpen && signInError?.description}
        footer={
          <>
            <Button
              type="button"
              variant="default"
              onClick={onToggleTwoFactorAuthenticationMethodClick}
            >
              {twoFactorAuthenticationMethod === "totp" ? (
                <>Use Backup Code</>
              ) : (
                <>Use Authenticator</>
              )}
            </Button>
            <LoadingButton type="submit" loading={isSubmitting} loadingLabel="Signing in…">
              Sign In
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={isSubmitting}>
            <Stack gap="md">
              {twoFactorAuthenticationMethod === "totp" && (
                <Controller
                  control={form.control}
                  name="totpCode"
                  render={({ field, fieldState }) => (
                    <Input.Wrapper
                      id={totpCodeId}
                      label="Token"
                      error={fieldState.error?.message}
                      errorProps={{ mt: 6 }}
                    >
                      <CodeInput
                        {...field}
                        id={totpCodeId}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={fieldState.error ? `${totpCodeId}-error` : undefined}
                        value={field.value ?? ""}
                        length={6}
                      />
                    </Input.Wrapper>
                  )}
                />
              )}
              {twoFactorAuthenticationMethod === "backup" && (
                <Controller
                  control={form.control}
                  name="backupCode"
                  render={({ field, fieldState }) => (
                    <TextInput
                      label="Backup Code"
                      error={fieldState.error?.message}
                      type="text"
                      {...field}
                    />
                  )}
                />
              )}
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};

type SignInError = {
  title: string;
  description: string;
};
