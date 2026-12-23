import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Group, Input, TextInput } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { SignaturePadDialog } from "~/client/ui/signature-pad/signature-pad-dialog";

import { ViewerProfileView } from "./views";

import classes from "../ui/form.module.css";

const ZProfileFormSchema = z.object({
  name: ZNameSchema,
  signature: z.string().min(1, { message: "Signature Pad cannot be empty." }),
});

export type TProfileFormSchema = z.infer<typeof ZProfileFormSchema>;

export type ProfileFormProps = {
  className?: string;
};

export const ProfileForm = ({ className }: ProfileFormProps) => {
  const { user, refreshSession } = useSession();
  const fate = useFateClient();
  const saved = useFlash();

  const form = useForm<TProfileFormSchema>({
    values: {
      name: user.name ?? "",
      signature: user.signature || "",
    },
    resolver: zodResolver(ZProfileFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ name, signature }: TProfileFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.viewer.updateProfile({
          input: {
            name,
            signature,
          },
          view: ViewerProfileView,
        }),
      );

      await refreshSession();

      saved.flash();
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting update your profile. Please try again later.",
      });
    }
  };

  return (
    <form className={clsx(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
      <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextInput label="Full Name" error={fieldState.error?.message} type="text" {...field} />
          )}
        />

        <TextInput id="email" label="Email" type="email" value={user.email} disabled />

        <Controller
          control={form.control}
          name="signature"
          render={({ field: { onChange, value }, fieldState }) => (
            <Input.Wrapper
              label="Signature"
              labelElement="div"
              error={fieldState.error?.message}
              errorProps={{ mt: 6 }}
            >
              <SignaturePadDialog
                disabled={isSubmitting}
                fullName={user.name ?? ""}
                value={value}
                onChange={(v) => onChange(v ?? "")}
              />
            </Input.Wrapper>
          )}
        />
      </Fieldset>

      <Group gap="sm" justify="flex-end" wrap="nowrap">
        <ControlNote>{form.formState.errors.root?.message}</ControlNote>

        <Button type="submit" loading={isSubmitting}>
          {saved.isOn && <CheckIcon size={16} className={classes.buttonIcon} />}
          {saved.isOn ? "Saved" : "Update profile"}
        </Button>
      </Group>
    </form>
  );
};
