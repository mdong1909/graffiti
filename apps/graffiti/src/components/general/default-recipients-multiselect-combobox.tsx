import { RecipientRole } from '@graffiti/db/enums';
import type { TDefaultRecipient } from '@graffiti/lib/types/default-recipients';
import { isRecipientEmailValidForSending } from '@graffiti/lib/utils/recipients';
import { trpc } from '@graffiti/trpc/react';
import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useOrganisationMembers } from '~/client/organisation/use-organisation-pages';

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
  const { toast } = useToast();

  const { data: organisationData, isLoading: isLoadingOrganisation } = useOrganisationMembers(
    organisationId
      ? {
          organisationId,
          query: '',
          page: 1,
          perPage: 100,
        }
      : null,
  );

  const { data: teamData, isLoading: isLoadingTeam } = trpc.team.member.find.useQuery(
    {
      // The query is disabled until teamId is set.
      teamId: teamId ?? 0,
      query: '',
      page: 1,
      perPage: 100,
    },
    {
      enabled: !!teamId,
    },
  );

  const members = organisationId ? organisationData?.members.items.map(({ node }) => node) : teamData?.data;
  const isLoading = organisationId ? isLoadingOrganisation : isLoadingTeam;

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
