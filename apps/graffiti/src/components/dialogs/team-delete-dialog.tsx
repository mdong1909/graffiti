import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from '@void/react';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { toHref } from '~/client/href';
import { TeamIdView } from '~/client/team/views';

export type TeamDeleteDialogProps = {
  teamId: number;
  teamName: string;
  redirectTo?: string;
  onDeleted?: () => void;
  trigger?: React.ReactNode;
};

export const TeamDeleteDialog = ({ trigger, teamId, teamName, redirectTo, onDeleted }: TeamDeleteDialogProps) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const { refreshSession } = useSession();

  const currentOrganisation = useCurrentOrganisation();

  const deleteMessage = `delete ${teamName}`;

  const filteredTeams = currentOrganisation.teams.filter((team) => team.id !== teamId);

  const ZDeleteTeamFormSchema = z.object({
    teamName: z.literal(deleteMessage, {
      error: () => `You must enter '${deleteMessage}' to proceed`,
    }),
    transferTeamId: z.number().nullable(),
  });

  const form = useForm<z.infer<typeof ZDeleteTeamFormSchema>>({
    resolver: zodResolver(ZDeleteTeamFormSchema),
    defaultValues: {
      teamName: '',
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

      toast({
        title: 'Success',
        description: 'Your team has been successfully deleted.',
        duration: 5000,
      });

      if (redirectTo) {
        await router.visit(toHref(redirectTo));
      }

      setOpen(false);
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to delete this team. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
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
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Delete</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure you wish to delete this team?</DialogTitle>

          <DialogDescription className="mt-4">
            Please note that you will lose access to all documents associated with this team & all the members will be
            removed and notified
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="teamName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm by typing <span className="text-destructive">{deleteMessage}</span>
                    </FormLabel>
                    <FormControl>
                      <Input className="bg-background" {...field} />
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
                          value={field.value === null ? '-1' : field.value.toString()}
                          onValueChange={(value) => field.onChange(value === '-1' ? null : Number(value))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="-1">Don't transfer (Delete all documents)</SelectItem>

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
