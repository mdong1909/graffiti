import { useSession } from "@graffiti/lib/client-only/providers/session";
import { ZNameSchema } from "@graffiti/lib/types/name";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Label } from "@graffiti/ui/primitives/label";
import { SignaturePadDialog } from "@graffiti/ui/primitives/signature-pad/signature-pad-dialog";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Stack } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { ViewerProfileView } from "~/client/viewer/views";

import classes from "./form.module.css";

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
    <Form {...form}>
      <form className={cn(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input type="text" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Stack gap="xs">
            <Label htmlFor="email" className={classes.dimmed}>
              Email
            </Label>
            <Input id="email" type="email" value={user.email} disabled />
          </Stack>

          <FormField
            control={form.control}
            name="signature"
            render={({ field: { onChange, value } }) => (
              <FormItem>
                <FormLabel>Signature</FormLabel>
                <FormControl>
                  <SignaturePadDialog
                    disabled={isSubmitting}
                    fullName={user.name ?? ""}
                    value={value}
                    onChange={(v) => onChange(v ?? "")}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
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
    </Form>
  );
};
