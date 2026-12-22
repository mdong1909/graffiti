import { useSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { toHref } from "~/client/href";
import { TeamIdView } from "~/client/team/views";

import classes from "./dialogs.module.css";

export type TeamDeleteDialogProps = {
  teamId: number;
  teamName: string;
  redirectTo?: string;
  onDeleted?: () => void;
  trigger?: React.ReactNode;
};

export const TeamDeleteDialog = ({
  trigger,
  teamId,
  teamName,
  redirectTo,
  onDeleted,
}: TeamDeleteDialogProps) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { teams, refreshSession } = useSession();

  const deleteMessage = `delete ${teamName}`;

  const filteredTeams = teams.filter((team) => team.id !== teamId);

  const ZDeleteTeamFormSchema = z.object({
    teamName: z.literal(deleteMessage, {
      error: () => `You must enter '${deleteMessage}' to proceed`,
    }),
    transferTeamId: z.number().nullable(),
  });

  const form = useForm<z.infer<typeof ZDeleteTeamFormSchema>>({
    resolver: zodResolver(ZDeleteTeamFormSchema),
    defaultValues: {
      teamName: "",
      transferTeamId: null,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async (data: z.infer<typeof ZDeleteTeamFormSchema>) => {
    try {
      await unwrapMutation(
        fate.mutations.team.delete({
          input: {
            teamId,
            transferTeamId: data.transferTeamId ?? undefined,
          },
          view: TeamIdView,
        }),
      );

      onDeleted?.();

      await refreshSession();

      if (redirectTo) {
        await router.visit(toHref(redirectTo));
      }

      setOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to delete this team. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="destructive">Delete</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure you wish to delete this team?</DialogTitle>

          <DialogDescription className={classes.spaced}>
            Please note that you will lose access to all documents associated with this team & all
            the members will be removed and notified
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="teamName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm by typing <span className={classes.danger}>{deleteMessage}</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {filteredTeams.length > 0 && (
                <FormField
                  control={form.control}
                  name="transferTeamId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Transfer documents to a different team</FormLabel>
                      <FormControl>
                        <Select
                          {...field}
                          value={field.value === null ? "-1" : field.value.toString()}
                          onValueChange={(value) =>
                            field.onChange(value === "-1" ? null : Number(value))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="-1">
                              Don't transfer (Delete all documents)
                            </SelectItem>

                            {filteredTeams.map((team) => (
                              <SelectItem key={team.id} value={team.id.toString()}>
                                {team.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>

                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" variant="destructive" loading={form.formState.isSubmitting}>
                  Delete
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
