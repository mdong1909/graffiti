import type { TeamEmail } from "@graffiti/shared/records/rows.ts";
import { ZUpdateTeamEmailMutationSchema } from "@graffiti/shared/types/team/schema.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";

import classes from "../ui/dialogs.module.css";

export type TeamEmailUpdateDialogProps = {
  teamId: number;
  teamEmail: Pick<TeamEmail, "email" | "name">;
  trigger?: React.ReactNode;
} & Omit<DialogProps, "children">;

const ZUpdateTeamEmailFormSchema = ZUpdateTeamEmailMutationSchema.pick({
  data: true,
}).shape.data;

type TUpdateTeamEmailFormSchema = z.infer<typeof ZUpdateTeamEmailFormSchema>;

export const TeamEmailUpdateDialog = ({
  teamId,
  teamEmail,
  trigger,
  ...props
}: TeamEmailUpdateDialogProps) => {
  const [open, setOpen] = useState(false);

  const router = useRouter();

  const form = useForm<TUpdateTeamEmailFormSchema>({
    resolver: zodResolver(ZUpdateTeamEmailFormSchema),
    defaultValues: {
      name: teamEmail.name,
    },
    mode: "onSubmit",
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name }: TUpdateTeamEmailFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.update({
          input: {
            teamId,
            data: {
              name,
            },
          },
          view: TeamIdView,
        }),
      );

      await router.refresh();

      setOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting update the team email. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}
    >
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="outline">Update team email</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Update team email</DialogTitle>

          <DialogDescription className={classes.spaced}>
            To change the email you must remove and add a new email address.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="eg. Legal" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormItem>
                <FormLabel required>Email</FormLabel>
                <FormControl>
                  <Input value={teamEmail.email} disabled={true} />
                </FormControl>
              </FormItem>

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  Update
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
