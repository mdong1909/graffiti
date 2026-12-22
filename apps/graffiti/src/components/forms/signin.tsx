import { formatPath } from "@graffiti/shared/constants/app.ts";
import { ZCurrentPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Notice } from "@graffiti/ui/primitives/notice";
import { PasswordInput } from "@graffiti/ui/primitives/password-input";
import { PinInput, PinInputGroup, PinInputSlot } from "@graffiti/ui/primitives/pin-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset } from "@mantine/core";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Turnstile } from "@marsidev/react-turnstile";
import { GoogleLogoIcon, IdentificationCardIcon, KeyIcon } from "@phosphor-icons/react";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { Link, useRouter } from "@void/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { authClient } from "../../client/auth-client";
import { AuthErrorCode, getAuthErrorCode } from "../../client/auth-errors";
import { AuthDivider, AuthProviderButton } from "./auth-form-parts";

import classes from "./auth-form.module.css";
import formClasses from "./form.module.css";

const CommonErrorMessages: Record<string, string> = {
  [AuthErrorCode.UserBanned]: "This account has been disabled. Please contact support.",
};

const handleFallbackErrorMessages = (code: string) => {
  const message = CommonErrorMessages[code];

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

  const isSubmitting = form.formState.isSubmitting;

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
      }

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

  return (
    <Form {...form}>
      <form
        className={cn(formClasses.form, className)}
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
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>

                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>

                  <FormControl>
                    <PasswordInput {...field} />
                  </FormControl>

                  <FormMessage />

                  {!hideForgotPassword && (
                    <p className={classes.forgotPassword}>
                      <Link href="/forgot-password" className={classes.mutedLink}>
                        Forgot your password?
                      </Link>
                    </p>
                  )}
                </FormItem>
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

            <Button type="submit" size="lg" loading={isSubmitting}>
              {isSubmitting ? <>Signing in...</> : <>Sign In</>}
            </Button>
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
            onClick={onSignInWithPasskey}
          >
            Passkey
          </AuthProviderButton>
        </Fieldset>
      </form>

      <Dialog
        open={isTwoFactorAuthenticationDialogOpen}
        onOpenChange={onCloseTwoFactorAuthenticationDialog}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Two-Factor Authentication</DialogTitle>
          </DialogHeader>

          <form
            onSubmit={(event) => {
              void form.handleSubmit(onFormSubmit)(event);
            }}
          >
            <Fieldset variant="unstyled" disabled={isSubmitting}>
              {twoFactorAuthenticationMethod === "totp" && (
                <FormField
                  control={form.control}
                  name="totpCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Token</FormLabel>
                      <FormControl>
                        <PinInput {...field} value={field.value ?? ""} maxLength={6}>
                          {Array(6)
                            .fill(null)
                            .map((_, i) => (
                              <PinInputGroup key={i}>
                                <PinInputSlot index={i} />
                              </PinInputGroup>
                            ))}
                        </PinInput>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {twoFactorAuthenticationMethod === "backup" && (
                <FormField
                  control={form.control}
                  name="backupCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Backup Code</FormLabel>
                      <FormControl>
                        <Input type="text" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <ControlNote>
                {isTwoFactorAuthenticationDialogOpen && signInError?.description}
              </ControlNote>

              <DialogFooter className={formClasses.spaceAbove}>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onToggleTwoFactorAuthenticationMethodClick}
                >
                  {twoFactorAuthenticationMethod === "totp" ? (
                    <>Use Backup Code</>
                  ) : (
                    <>Use Authenticator</>
                  )}
                </Button>

                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? <>Signing in...</> : <>Sign In</>}
                </Button>
              </DialogFooter>
            </Fieldset>
          </form>
        </DialogContent>
      </Dialog>
    </Form>
  );
};

type SignInError = {
  title: string;
  description: string;
};
