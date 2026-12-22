import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZCreateTeamRequestSchema } from "@graffiti/shared/types/team/create-team.types.ts";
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
import { useSession } from "@graffiti/ui/providers/session";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";
import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { TeamIdView } from "../../client/team/views";

import classes from "./dialogs.module.css";

export type TeamCreateDialogProps = {
  trigger?: React.ReactNode;
  onCreated?: () => Promise<void>;
} & Omit<DialogProps, "children">;

const ZCreateTeamFormSchema = ZCreateTeamRequestSchema.pick({
  teamName: true,
  teamUrl: true,
});

type TCreateTeamFormSchema = z.infer<typeof ZCreateTeamFormSchema>;

const mapTextToUrl = (text: string) => {
  return text
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/\s+/g, "-");
};

export const TeamCreateDialog = ({ trigger, onCreated, ...props }: TeamCreateDialogProps) => {
  const { refreshSession } = useSession();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [open, setOpen] = useState(false);

  const actionSearchParam = searchParams?.get("action");

  const form = useForm({
    resolver: zodResolver(ZCreateTeamFormSchema),
    defaultValues: {
      teamName: "",
      teamUrl: "",
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ teamName, teamUrl }: TCreateTeamFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.team.create({
          input: {
            teamName,
            teamUrl,
          },
          view: TeamIdView,
        }),
      );

      setOpen(false);

      await onCreated?.();
      await refreshSession();
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError("teamUrl", {
          type: "manual",
          message: "This URL is already in use.",
        });

        return;
      }

      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to create a team. Please try again later.",
      });
    }
  };

  const isAddTeamRequested = actionSearchParam === "add-team";
  const [wasAddTeamRequested, setWasAddTeamRequested] = useState(false);

  if (isAddTeamRequested !== wasAddTeamRequested) {
    setWasAddTeamRequested(isAddTeamRequested);

    if (isAddTeamRequested) {
      setOpen(true);
    }
  }

  useEffect(() => {
    if (isAddTeamRequested) {
      updateSearchParams({ action: null });
    }
  }, [isAddTeamRequested]);

  useEffect(() => {
    form.reset();
  }, [open, form]);

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}
    >
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className={classes.noShrink} variant="secondary">
            Create team
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create team</DialogTitle>

          <DialogDescription>
            Create a team to collaborate with your team members.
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
                    <FormLabel required>Team Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(event) => {
                          const oldGeneratedUrl = mapTextToUrl(field.value);
                          const newGeneratedUrl = mapTextToUrl(event.target.value);

                          const urlField = form.getValues("teamUrl");
                          if (urlField === oldGeneratedUrl) {
                            form.setValue("teamUrl", newGeneratedUrl);
                          }

                          field.onChange(event);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="teamUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Team URL</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    {!form.formState.errors.teamUrl && (
                      <span className={classes.hint}>
                        {field.value ? (
                          `${getAppUrl()}/t/${field.value}`
                        ) : (
                          <>A unique URL to identify your team</>
                        )}
                      </span>
                    )}

                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  type="submit"
                  data-testid="dialog-create-team-button"
                  loading={form.formState.isSubmitting}
                >
                  Create Team
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
