import { OrganisationMemberRole } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { ORGANISATION_MEMBER_ROLE_HIERARCHY } from '@graffiti/lib/constants/organisations';
import { EXTENDED_ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { AppError } from '@graffiti/lib/errors/app-error';
import { ZNameSchema } from '@graffiti/lib/types/name';
import type { TUpdateOrganisationGroupRequest } from '@graffiti/lib/types/organisation/update-organisation-group';
import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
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
import { Link } from '@void/react';
import { useMemo, useState } from 'react';
import { useFateClient, useRefetch, useView } from 'react-fate';
import { useForm } from 'react-hook-form';
import { usePageRequest } from 'void-fate/react';
import { z } from 'zod';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { RefreshProvider, useRefresh } from '~/client/fate/refresh-context';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import type { TOrganisationGroup } from '~/client/organisation/views';
import {
  OrganisationGroupsPageView,
  OrganisationIdView,
  organisationGroupRequest,
  toOrganisationGroup,
} from '~/client/organisation/views';
import { OrganisationGroupDeleteDialog } from '~/components/dialogs/organisation-group-delete-dialog';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { OrganisationMembersMultiSelectCombobox } from '~/components/general/organisation-members-multiselect-combobox';
import type { OrganisationMemberOption } from '~/components/general/organisation-members-multiselect-combobox';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

export default function OrganisationGroupSettingsPage({ organisationId, groupId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={groupId}>
      {() => <OrganisationGroupSettingsContent organisationId={organisationId} groupId={groupId} />}
    </AppFatePage>
  );
}

const OrganisationGroupSettingsContent = ({ organisationId, groupId }: { organisationId: string; groupId: string }) => {
  const organisation = useCurrentOrganisation();

  const request = organisationGroupRequest(organisationId, groupId);

  const { organisationGroups: groupsPageRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const groupsPage = useView(OrganisationGroupsPageView, groupsPageRef);

  const groupNode = groupsPage?.groups.items.find(({ node }) => node.id === groupId)?.node;
  const group = groupNode ? toOrganisationGroup(groupNode) : undefined;

  // Todo: Update UI, currently out of place.
  if (!group) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Organisation group not found',
            subHeading: '404 Organisation group not found',
            message:
              'The organisation group you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href={`/o/${organisation.url}/settings/groups`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  return (
    <RefreshProvider refresh={refetch}>
      <div>
        <SettingsHeader
          hideDivider
          title="Organisation Group Settings"
          subtitle="Manage your organisation group settings."
        >
          <OrganisationGroupDeleteDialog
            organisationGroupId={groupId}
            organisationGroupName={group.name || ''}
            trigger={
              <Button variant="destructive" title="Remove organisation group">
                Delete
              </Button>
            }
          />
        </SettingsHeader>

        <OrganisationGroupForm group={group} />
      </div>
    </RefreshProvider>
  );
};

const ZUpdateOrganisationGroupFormSchema = z.object({
  name: ZNameSchema,
  organisationRole: z.nativeEnum(OrganisationMemberRole),
  memberIds: z.array(z.string()),
});

type TUpdateOrganisationGroupFormSchema = z.infer<typeof ZUpdateOrganisationGroupFormSchema>;

type OrganisationGroupFormOptions = {
  group: TOrganisationGroup;
};

const OrganisationGroupForm = ({ group }: OrganisationGroupFormOptions) => {
  const { toast } = useToast();
  const organisation = useCurrentOrganisation();

  const fate = useFateClient();
  const refresh = useRefresh();

  const updateOrganisationGroup = async (input: TUpdateOrganisationGroupRequest) => {
    await unwrapMutation(
      fate.mutations.organisationGroup.update({
        input,
        view: OrganisationIdView,
      }),
    );

    await refresh();
  };

  // Track full member details (name/email) keyed by id so chip labels render
  // correctly even after the form has been mounted for a while.
  const [selectedMembers, setSelectedMembers] = useState<Array<OrganisationMemberOption>>(() =>
    group.members.map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
    })),
  );

  const form = useForm<TUpdateOrganisationGroupFormSchema>({
    resolver: zodResolver(ZUpdateOrganisationGroupFormSchema),
    defaultValues: {
      name: group.name || '',
      organisationRole: group.organisationRole,
      memberIds: group.members.map((member) => member.id),
    },
  });

  const onSubmit = async (values: TUpdateOrganisationGroupFormSchema) => {
    try {
      await updateOrganisationGroup({
        id: group.id,
        name: values.name,
        organisationRole: values.organisationRole,
        memberIds: values.memberIds,
      });

      toast({
        title: 'Success',
        description: 'Group has been updated successfully',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't update the group. Please try again.`,
        variant: 'destructive',
      });
    }
  };

  const teamGroupsColumns = useMemo(() => {
    return [
      {
        header: 'Team',
        accessorKey: 'name',
      },
      {
        header: 'Team Role',
        cell: ({ row }) => TEAM_MEMBER_ROLE_MAP[row.original.teamRole],
      },
    ] satisfies Array<DataTableColumnDef<OrganisationGroupFormOptions['group']['teams'][number]>>;
  }, []);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Group Name</FormLabel>
              <FormControl>
                <Input {...field} />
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
              <FormLabel required>Organisation Role</FormLabel>
              <FormControl>
                <Select {...field} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent position="popper">
                    {ORGANISATION_MEMBER_ROLE_HIERARCHY[organisation.currentOrganisationRole].map((role) => (
                      <SelectItem key={role} value={role}>
                        {EXTENDED_ORGANISATION_MEMBER_ROLE_MAP[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
              <FormDescription>
                The organisation role that will be applied to all members in this group.
              </FormDescription>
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
                  className="w-full"
                  dataTestId="group-members-picker"
                />
              </FormControl>
              <FormDescription>Select the members to include in this group</FormDescription>
            </FormItem>
          )}
        />

        <div>
          <FormLabel>Team Assignments</FormLabel>

          <div className="my-2">
            <DataTable columns={teamGroupsColumns} data={group.teams} />
          </div>

          <FormDescription>Teams that this organisation group is currently assigned to</FormDescription>
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </div>
      </form>
    </Form>
  );
};
