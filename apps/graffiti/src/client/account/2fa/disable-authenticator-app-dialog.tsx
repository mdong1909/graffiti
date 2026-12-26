import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, PasswordInput, Stack } from "@mantine/core";
import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { authClient } from "../../auth/auth-client";

const ZDisable2FAForm = z.object({
  password: z.string().min(1, { message: "Password is required" }),
});

export type TDisable2FAForm = z.infer<typeof ZDisable2FAForm>;

export const DisableAuthenticatorAppDialog = () => {
  const { refreshSession } = useSession();

  const [isOpen, setIsOpen] = useState(false);

  const disable2FAForm = useForm<TDisable2FAForm>({
    defaultValues: {
      password: "",
    },
    resolver: zodResolver(ZDisable2FAForm),
  });

  const onCloseTwoFactorDisableDialog = () => {
    disable2FAForm.reset();

    setIsOpen(!isOpen);
  };

  const { isSubmitting: isDisable2FASubmitting } = disable2FAForm.formState;

  const onDisable2FAFormSubmit = async ({ password }: TDisable2FAForm) => {
    const { error } = await authClient.twoFactor.disable({ password });

    if (error) {
      disable2FAForm.setError("password", {
        message:
          error.code === "INVALID_PASSWORD" ? "Password is incorrect." : "Unable to disable 2FA.",
      });

      return;
    }

    flushSync(() => {
      onCloseTwoFactorDisableDialog();
    });

    await refreshSession();
  };

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>
        <Button variant="default" size="xs">
          Turn off
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={onCloseTwoFactorDisableDialog}
        icon={ShieldCheckIcon}
        title="Disable 2FA"
        description="Please enter your password to disable two-factor authentication."
        onSubmit={disable2FAForm.handleSubmit(onDisable2FAFormSubmit)}
        footer={
          <>
            <Button type="button" variant="default" onClick={onCloseTwoFactorDisableDialog}>
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              color="red"
              loading={isDisable2FASubmitting}
              loadingLabel="Disabling…"
            >
              Disable 2FA
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={isDisable2FASubmitting}>
            <Stack gap="md">
              <Controller
                name="password"
                control={disable2FAForm.control}
                render={({ field, fieldState }) => (
                  <PasswordInput
                    label="Password"
                    error={fieldState.error?.message}
                    autoComplete="current-password"
                    {...field}
                  />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
