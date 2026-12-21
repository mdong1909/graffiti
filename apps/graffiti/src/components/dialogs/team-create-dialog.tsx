import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZCreateTeamRequestSchema } from '@graffiti/lib/types/team/create-team.types';
import { Button } from '@graffiti/ui/primitives/button';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { useFateClient, useRefetch } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';
import { unwrapMutation } from '../../client/fate/unwrap-mutation';
import { TeamIdView } from '../../client/team/views';
import { useOrganisationTeamsRequest } from '../tables/organisation-teams-table';

export type TeamCreateDialogProps = {
  trigger?: React.ReactNode;
  onCreated?: () => Promise<void>;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZCreateTeamFormSchema = ZCreateTeamRequestSchema.pick({
  teamName: true,
  teamUrl: true,
  inheritMembers: true,
});

type TCreateTeamFormSchema = z.infer<typeof ZCreateTeamFormSchema>;

const mapTextToUrl = (text: string) => {
  return text
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/\s+/g, '-');
};

export const TeamCreateDialog = ({ trigger, onCreated, ...props }: TeamCreateDialogProps) => {
  const { toast } = useToast();
  const { refreshSession } = useSession();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const organisation = useCurrentOrganisation();

  const [open, setOpen] = useState(false);

  const actionSearchParam = searchParams?.get('action');

  const form = useForm({
    resolver: zodResolver(ZCreateTeamFormSchema),
    defaultValues: {
      teamName: '',
      teamUrl: '',
      inheritMembers: true,
    },
  });

  const fate = useFateClient();
  const refetchTeams = useRefetch(useOrganisationTeamsRequest());

  const onFormSubmit = async ({ teamName, teamUrl, inheritMembers }: TCreateTeamFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.team.create({
          input: {
            organisationId: organisation.id,
            teamName,
            teamUrl,
            inheritMembers,
          },
          view: TeamIdView,
        }),
      );

      void refetchTeams();

      setOpen(false);

      await onCreated?.();
      await refreshSession();

      toast({
        title: 'Success',
        description: 'Your team has been created.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError('teamUrl', {
          type: 'manual',
          message: 'This URL is already in use.',
        });

        return;
      }

      if (error.code === 'ADMIN_RULE_BLOCKED') {
        toast({
          title: 'Team creation blocked',
          description: 'This change is blocked. Please contact support if you believe this is a mistake.',
          variant: 'destructive',
        });

        return;
      }

      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to create a team. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (actionSearchParam === 'add-team') {
      setOpen(true);
      updateSearchParams({ action: null });
    }
  }, [actionSearchParam, open]);

  useEffect(() => {
    form.reset();
  }, [open, form]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className="flex-shrink-0" variant="secondary">
            Create team
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create team</DialogTitle>

          <DialogDescription>Create a team to collaborate with your team members.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="teamName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Team Name</FormLabel>
                    <FormControl>
                      <Input
                        className="bg-background"
                        {...field}
                        onChange={(event) => {
                          const oldGeneratedUrl = mapTextToUrl(field.value);
                          const newGeneratedUrl = mapTextToUrl(event.target.value);

                          const urlField = form.getValues('teamUrl');
                          if (urlField === oldGeneratedUrl) {
                            form.setValue('teamUrl', newGeneratedUrl);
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
                      <Input className="bg-background" {...field} />
                    </FormControl>
                    {!form.formState.errors.teamUrl && (
                      <span className="font-normal text-foreground/50 text-xs">
                        {field.value ? `${getAppUrl()}/t/${field.value}` : <>A unique URL to identify your team</>}
                      </span>
                    )}

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="inheritMembers"
                render={({ field }) => (
                  <FormItem className="flex items-center space-x-2">
                    <FormControl>
                      <div className="flex items-center">
                        <Checkbox id="inherit-members" checked={field.value} onCheckedChange={field.onChange} />

                        <label className="ml-2 text-muted-foreground text-sm" htmlFor="inherit-members">
                          Allow all organisation members to access this team
                        </label>
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" data-testid="dialog-create-team-button" loading={form.formState.isSubmitting}>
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
