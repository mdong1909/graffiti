import { RecipientRole } from '@graffiti/db/enums';
import type { TDefaultRecipient } from '@graffiti/lib/types/default-recipients';
import { isRecipientEmailValidForSending } from '@graffiti/lib/utils/recipients';
import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Suspense } from 'react';
import { useListView, useRequest, useView, useViews } from 'react-fate';

import { useOrganisationMembers } from '~/client/organisation/use-organisation-pages';
import { TeamMemberListView, TeamMemberView, TeamMembersPageView, teamMembersRequest } from '~/client/team/views';

type DefaultRecipientsMultiSelectComboboxProps = {
  listValues: Array<TDefaultRecipient>;
  onChange: (_values: Array<TDefaultRecipient>) => void;
  teamId?: number;
  organisationId?: string;
};

export const DefaultRecipientsMultiSelectCombobox = ({
  listValues,
  onChange,
  teamId,
  organisationId,
}: DefaultRecipientsMultiSelectComboboxProps) => {
  if (!organisationId && teamId) {
    return (
      <Suspense fallback={<DefaultRecipientsMultiSelect listValues={listValues} onChange={onChange} isLoading />}>
        <TeamDefaultRecipientsMultiSelect listValues={listValues} onChange={onChange} teamId={teamId} />
      </Suspense>
    );
  }

  return (
    <OrganisationDefaultRecipientsMultiSelect
      listValues={listValues}
      onChange={onChange}
      organisationId={organisationId}
    />
  );
};

const OrganisationDefaultRecipientsMultiSelect = ({
  listValues,
  onChange,
  organisationId,
}: Omit<DefaultRecipientsMultiSelectComboboxProps, 'teamId'>) => {
  const { data, isLoading } = useOrganisationMembers(
    organisationId
      ? {
          organisationId,
          query: '',
          page: 1,
          perPage: 100,
        }
      : null,
  );

  return (
    <DefaultRecipientsMultiSelect
      listValues={listValues}
      onChange={onChange}
      members={data?.members.items.map(({ node }) => node)}
      isLoading={!!organisationId && isLoading}
    />
  );
};

const TeamDefaultRecipientsMultiSelect = ({
  listValues,
  onChange,
  teamId,
}: Omit<DefaultRecipientsMultiSelectComboboxProps, 'organisationId'> & { teamId: number }) => {
  const { teamMembers: pageRef } = useRequest(
    teamMembersRequest({
      teamId,
      query: '',
      page: 1,
      perPage: 100,
    }),
  );

  const membersPage = useView(TeamMembersPageView, pageRef);
  const [items = []] = useListView(TeamMemberListView, membersPage?.members);
  const members = useViews(
    TeamMemberView,
    items.map(({ node }) => node),
  );

  return (
    <DefaultRecipientsMultiSelect listValues={listValues} onChange={onChange} members={members} isLoading={false} />
  );
};

type DefaultRecipientsMultiSelectProps = {
  listValues: Array<TDefaultRecipient>;
  onChange: (_values: Array<TDefaultRecipient>) => void;
  members?: ReadonlyArray<{
    email: string;
    name: string | null;
  }>;
  isLoading: boolean;
};

const DefaultRecipientsMultiSelect = ({
  listValues,
  onChange,
  members,
  isLoading,
}: DefaultRecipientsMultiSelectProps) => {
  const { toast } = useToast();

  const options = members?.map((member) => ({
    value: member.email,
    label: member.name ? `${member.name} (${member.email})` : member.email,
  }));

  const value = listValues.map((recipient) => ({
    value: recipient.email,
    label: recipient.name ? `${recipient.name} (${recipient.email})` : recipient.email,
  }));

  const onSelectionChange = (selected: Array<Option>) => {
    const invalidEmails = selected.filter((option) => !isRecipientEmailValidForSending({ email: option.value }));

    if (invalidEmails.length > 0) {
      toast({
        title: 'Invalid email',
        description: `"${invalidEmails[0].value}" is not a valid email address.`,
        variant: 'destructive',
      });
    }

    const updatedRecipients = selected.flatMap((option) => {
      if (invalidEmails.includes(option)) {
        return [];
      }

      const existingRecipient = listValues.find((r) => r.email === option.value);
      const member = members?.find((m) => m.email === option.value);

      return [
        {
          email: option.value,
          name: member?.name || option.value,
          role: existingRecipient?.role ?? RecipientRole.CC,
        },
      ];
    });

    onChange(updatedRecipients);
  };

  return (
    <MultiSelect
      commandProps={{ label: 'Select or add recipients' }}
      options={options}
      value={value}
      onChange={onSelectionChange}
      placeholder="Select or enter email address"
      hideClearAllButton
      hidePlaceholderWhenSelected
      creatable
      loadingIndicator={isLoading ? <p className="text-center text-sm">Loading...</p> : undefined}
      emptyIndicator={<p className="text-center text-sm">Type an email address to add a recipient</p>}
    />
  );
};
