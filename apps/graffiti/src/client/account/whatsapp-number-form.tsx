import { formatPhone, readPhone } from "@graffiti/shared/phone.ts";
import { ZPhoneNumberSchema } from "@graffiti/shared/types/phone-number.ts";
import { PhoneInput } from "@graffiti/ui/forms/PhoneInput";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Button, Divider, Fieldset, Text, Title } from "@mantine/core";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { signOut } from "~/client/auth/sign-out";

import { useUpdateProfile } from "./use-update-profile";

import authClasses from "../auth/auth-page.module.css";
import formClasses from "../ui/form.module.css";

/** Asks someone who joined through a provider for the number the join form would have asked for. */
export const WhatsappNumberForm = ({ returnTo }: { returnTo: string }) => {
  const updateProfile = useUpdateProfile();

  const form = useForm<TWhatsappNumberForm>({
    defaultValues: {
      whatsappNumber: "",
    },
    resolver: zodResolver(ZWhatsappNumberFormSchema),
  });

  const { errors, isSubmitting } = form.formState;

  const onFormSubmit = async (values: TWhatsappNumberForm) => {
    try {
      await updateProfile(values);

      window.location.assign(returnTo);
    } catch {
      form.setError("root", {
        message: "We couldn’t save your number. Please try again.",
      });
    }
  };

  return (
    <Box w="100%" maw="32rem">
      <div className={authClasses.card}>
        <Title order={1} size="h2">
          What’s your WhatsApp number?
        </Title>

        <Text c="dimmed" size="sm" mt="xs">
          One last thing before you start.
        </Text>

        <Divider className={authClasses.cardDivider} />

        <form className={formClasses.form} onSubmit={form.handleSubmit(onFormSubmit)}>
          <Fieldset variant="unstyled" className={formClasses.stack} disabled={isSubmitting}>
            {errors.root && <Notice tone="danger">{errors.root.message}</Notice>}

            <Controller
              control={form.control}
              name="whatsappNumber"
              render={({ field, fieldState }) => (
                <PhoneInput
                  name={field.name}
                  label="WhatsApp number"
                  description="For the estate’s admins to reach you."
                  error={fieldState.error?.message}
                  value={readPhone(field.value)}
                  onChange={(phone) => field.onChange(formatPhone(phone))}
                />
              )}
            />

            <LoadingButton type="submit" size="md" loading={isSubmitting} loadingLabel="Saving…">
              Continue
            </LoadingButton>

            <Button variant="subtle" color="gray" onClick={signOut}>
              Sign out
            </Button>
          </Fieldset>
        </form>
      </div>
    </Box>
  );
};

const ZWhatsappNumberFormSchema = z.object({
  whatsappNumber: ZPhoneNumberSchema,
});

type TWhatsappNumberForm = z.infer<typeof ZWhatsappNumberFormSchema>;
