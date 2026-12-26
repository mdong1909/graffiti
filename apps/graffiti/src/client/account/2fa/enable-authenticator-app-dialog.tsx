import { downloadFile } from "@graffiti/client/download-file.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Input, PasswordInput, Stack, Text } from "@mantine/core";
import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { renderSVG } from "uqr";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { CodeInput } from "~/client/ui/code-input";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { authClient } from "../../auth/auth-client";
import { RecoveryCodeList } from "./recovery-code-list";

import classes from "./two-factor.module.css";

const ZEnable2FAForm = z.object({
  token: z.string(),
});

const ZEnable2FAPasswordForm = z.object({
  password: z.string().min(1, { message: "Password is required" }),
});

type TEnable2FAPasswordForm = z.infer<typeof ZEnable2FAPasswordForm>;

export type TEnable2FAForm = z.infer<typeof ZEnable2FAForm>;

export type EnableAuthenticatorAppDialogProps = {
  onSuccess?: () => void;
};

export const EnableAuthenticatorAppDialog = ({ onSuccess }: EnableAuthenticatorAppDialogProps) => {
  const { refreshSession } = useSession();
  const tokenId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<Array<string> | null>(null);
  const [pendingRecoveryCodes, setPendingRecoveryCodes] = useState<Array<string>>([]);
  const [setup2FAData, setSetup2FAData] = useState<Setup2FAData | null>(null);

  const passwordForm = useForm<TEnable2FAPasswordForm>({
    defaultValues: {
      password: "",
    },
    resolver: zodResolver(ZEnable2FAPasswordForm),
  });

  const enable2FAForm = useForm<TEnable2FAForm>({
    defaultValues: {
      token: "",
    },
    resolver: zodResolver(ZEnable2FAForm),
  });

  const { isSubmitting: isEnabling2FA } = enable2FAForm.formState;
  const { isSubmitting: isSettingUp2FA } = passwordForm.formState;

  const onSetup2FAFormSubmit = async ({ password }: TEnable2FAPasswordForm) => {
    const { data, error } = await authClient.twoFactor.enable({ password });

    if (error || !data || !("totpURI" in data)) {
      passwordForm.setError("password", {
        message:
          error && "code" in error && error.code === "INVALID_PASSWORD"
            ? "Password is incorrect."
            : "Unable to set up 2FA.",
      });

      return;
    }

    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";

    setPendingRecoveryCodes(data.backupCodes);
    setSetup2FAData({ uri: data.totpURI, secret });
  };

  const onEnable2FAFormSubmit = async ({ token }: TEnable2FAForm) => {
    const { error } = await authClient.twoFactor.verifyTotp({ code: token });

    if (error) {
      enable2FAForm.setError("token", {
        message:
          "We were unable to setup two-factor authentication for your account. Please ensure that you have entered your code correctly and try again.",
      });

      return;
    }

    await refreshSession();

    setRecoveryCodes(pendingRecoveryCodes);
    onSuccess?.();
  };

  const downloadRecoveryCodes = () => {
    if (recoveryCodes) {
      const blob = new Blob([recoveryCodes.join("\n")], {
        type: "text/plain",
      });

      downloadFile({
        filename: "graffiti-2FA-recovery-codes.txt",
        data: blob,
      });
    }
  };

  const onOpen = () => {
    enable2FAForm.reset();
    passwordForm.reset();
    setRecoveryCodes(null);
    setPendingRecoveryCodes([]);
    setSetup2FAData(null);
    setIsOpen(true);
  };

  const onClose = () => setIsOpen(false);

  const step = getStep({ setup2FAData, recoveryCodes });

  return (
    <>
      <DialogTrigger onOpen={onOpen}>
        <Button variant="default" size="xs">
          Turn on
        </Button>
      </DialogTrigger>

      <Dialog
        opened={isOpen}
        onClose={onClose}
        icon={ShieldCheckIcon}
        title={step.type === "codes" ? "Backup codes" : "Enable Authenticator App"}
        description={match(step)
          .with(
            { type: "password" },
            () => "Please enter your password to start setting up two-factor authentication.",
          )
          .with(
            { type: "token" },
            () =>
              "To enable two-factor authentication, scan the following QR code using your authenticator app.",
          )
          .with(
            { type: "codes" },
            () => "Your recovery codes are listed below. Please store them in a safe place.",
          )
          .exhaustive()}
        onSubmit={match(step)
          .with({ type: "password" }, () => passwordForm.handleSubmit(onSetup2FAFormSubmit))
          .with({ type: "token" }, () => enable2FAForm.handleSubmit(onEnable2FAFormSubmit))
          .with({ type: "codes" }, () => undefined)
          .exhaustive()}
        footer={match(step)
          .with({ type: "password" }, () => (
            <>
              <Button variant="default" disabled={isSettingUp2FA} onClick={onClose}>
                Cancel
              </Button>
              <LoadingButton type="submit" loading={isSettingUp2FA} loadingLabel="Checking…">
                Continue
              </LoadingButton>
            </>
          ))
          .with({ type: "token" }, () => (
            <>
              <Button variant="default" disabled={isEnabling2FA} onClick={onClose}>
                Cancel
              </Button>
              <LoadingButton type="submit" loading={isEnabling2FA} loadingLabel="Enabling…">
                Enable 2FA
              </LoadingButton>
            </>
          ))
          .with({ type: "codes" }, () => (
            <>
              <Button variant="default" onClick={onClose}>
                Close
              </Button>
              <Button onClick={downloadRecoveryCodes}>Download</Button>
            </>
          ))
          .exhaustive()}
      >
        <FormSection key={step.type}>
          {match(step)
            .with({ type: "password" }, () => (
              <Fieldset variant="unstyled" disabled={isSettingUp2FA}>
                <Controller
                  name="password"
                  control={passwordForm.control}
                  render={({ field, fieldState }) => (
                    <PasswordInput
                      label="Password"
                      error={fieldState.error?.message}
                      autoComplete="current-password"
                      {...field}
                    />
                  )}
                />
              </Fieldset>
            ))
            .with({ type: "token" }, ({ uri, secret }) => (
              <Fieldset variant="unstyled" disabled={isEnabling2FA}>
                <Stack gap="md">
                  <div
                    className={classes.qrCode}
                    dangerouslySetInnerHTML={{
                      __html: renderSVG(uri),
                    }}
                  />

                  <Text size="sm" c="dimmed">
                    If your authenticator app does not support QR codes, you can use the following
                    code instead:
                  </Text>

                  <p className={classes.secret}>{secret}</p>

                  <Text size="sm" c="dimmed">
                    Once you have scanned the QR code or entered the code manually, enter the code
                    provided by your authenticator app below.
                  </Text>

                  <Controller
                    name="token"
                    control={enable2FAForm.control}
                    render={({ field, fieldState }) => (
                      <Input.Wrapper
                        id={tokenId}
                        label="Token"
                        error={fieldState.error?.message}
                        errorProps={{ mt: 6 }}
                      >
                        <CodeInput
                          {...field}
                          id={tokenId}
                          aria-invalid={fieldState.invalid}
                          aria-describedby={fieldState.error ? `${tokenId}-error` : undefined}
                          value={field.value ?? ""}
                          length={6}
                        />
                      </Input.Wrapper>
                    )}
                  />
                </Stack>
              </Fieldset>
            ))
            .with({ type: "codes" }, ({ codes }) => <RecoveryCodeList recoveryCodes={codes} />)
            .exhaustive()}
        </FormSection>
      </Dialog>
    </>
  );
};

type Setup2FAData = { uri: string; secret: string };

type Step =
  | { type: "password" }
  | ({ type: "token" } & Setup2FAData)
  | { type: "codes"; codes: Array<string> };

const getStep = ({
  setup2FAData,
  recoveryCodes,
}: {
  setup2FAData: Setup2FAData | null;
  recoveryCodes: Array<string> | null;
}): Step => {
  if (!setup2FAData) {
    return { type: "password" };
  }

  if (recoveryCodes) {
    return { type: "codes", codes: recoveryCodes };
  }

  return { type: "token", ...setup2FAData };
};
