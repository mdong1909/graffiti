import { OrganisationMemberRole } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { ORGANISATION_MEMBER_ROLE_HIERARCHY } from '@graffiti/lib/constants/organisations';
import { EXTENDED_ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { AppError } from '@graffiti/lib/errors/app-error';
import { ZCreateOrganisationGroupRequestSchema } from '@graffiti/lib/types/organisation/create-organisation-group';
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { logger } from '@graffiti/lib/utils/logger';
import { useFateClient } from 'react-fate';
import { useRefresh } from '~/client/fate/refresh-context';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { OrganisationIdView } from '~/client/organisation/views';
import { OrganisationMembersMultiSelectCombobox } from '~/components/general/organisation-members-multiselect-combobox';
import type { OrganisationMemberOption } from '~/components/general/organisation-members-multiselect-combobox';

export type OrganisationGroupCreateDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZCreateOrganisationGroupFormSchema = ZCreateOrganisationGroupRequestSchema.pick({
  name: true,
  memberIds: true,
  organisationRole: true,
});

type TCreateOrganisationGroupFormSchema = z.infer<typeof ZCreateOrganisationGroupFormSchema>;

export const OrganisationGroupCreateDialog = ({ trigger, ...props }: OrganisationGroupCreateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<Array<OrganisationMemberOption>>([]);
  const organisation = useCurrentOrganisation();

  const form = useForm({
    resolver: zodResolver(ZCreateOrganisationGroupFormSchema),
    defaultValues: {
      name: '',
      organisationRole: OrganisationMemberRole.MEMBER,
      memberIds: [],
    },
  });

  const fate = useFateClient();
  const refresh = useRefresh();

  const createOrganisationGroup = async (input: z.infer<typeof ZCreateOrganisationGroupRequestSchema>) => {
    await unwrapMutation(
      fate.mutations.organisationGroup.create({
        input,
        view: OrganisationIdView,
      }),
    );

    await refresh();
  };

  const onFormSubmit = async ({ name, organisationRole, memberIds }: TCreateOrganisationGroupFormSchema) => {
    try {
      await createOrganisationGroup({
        organisationId: organisation.id,
        name,
        organisationRole,
        memberIds,
      });

      setOpen(false);

      toast({
        title: 'Success',
        description: 'Group has been created.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to create a group. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    form.reset();
    setSelectedMembers([]);
  }, [open, form]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className="flex-shrink-0" variant="secondary">
            Create group
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create group</DialogTitle>

          <DialogDescription>Organise your members into groups which can be assigned to teams</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Group Name</FormLabel>
                    <FormControl>
                      <Input className="bg-background" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="organisationRole"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Organisation role</FormLabel>
                    <FormControl>
                      <Select {...field} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full text-muted-foreground">
                          <SelectValue />
                        </SelectTrigger>

                        <SelectContent position="popper">
                          {ORGANISATION_MEMBER_ROLE_HIERARCHY[organisation.currentOrganisationRole].map((role) => (
                            <SelectItem key={role} value={role}>
                              {EXTENDED_ORGANISATION_MEMBER_ROLE_MAP[role] ?? role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="memberIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Members</FormLabel>

                    <FormControl>
                      <OrganisationMembersMultiSelectCombobox
                        organisationId={organisation.id}
                        selectedMembers={selectedMembers}
                        onChange={(members) => {
                          setSelectedMembers(members);
                          field.onChange(members.map((member) => member.id));
                        }}
                        className="w-full bg-background"
                        dataTestId="group-members-picker"
                      />
                    </FormControl>

                    <FormDescription>Select the members to add to this group</FormDescription>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  type="submit"
                  data-testid="dialog-create-organisation-button"
                  loading={form.formState.isSubmitting}
                >
                  Create
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
