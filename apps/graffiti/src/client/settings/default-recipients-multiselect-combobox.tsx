import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { TDefaultRecipient } from "@graffiti/shared/types/default-recipients.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { MultiSelect } from "@graffiti/ui/primitives/multiselect";
import type { Option } from "@graffiti/ui/primitives/multiselect";
import { Stack, Text } from "@mantine/core";
import { Suspense, useState } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import {
  TeamMemberListView,
  TeamMemberView,
  TeamMembersPageView,
  teamMembersRequest,
} from "~/client/team/views";

type DefaultRecipientsMultiSelectComboboxProps = {
  listValues: Array<TDefaultRecipient>;
  onChange: (_values: Array<TDefaultRecipient>) => void;
  teamId: number;
};

export const DefaultRecipientsMultiSelectCombobox = ({
  listValues,
  onChange,
  teamId,
}: DefaultRecipientsMultiSelectComboboxProps) => (
  <Suspense
    fallback={
      <DefaultRecipientsMultiSelect listValues={listValues} onChange={onChange} isLoading />
    }
  >
    <TeamDefaultRecipientsMultiSelect listValues={listValues} onChange={onChange} teamId={teamId} />
  </Suspense>
);

const TeamDefaultRecipientsMultiSelect = ({
  listValues,
  onChange,
  teamId,
}: DefaultRecipientsMultiSelectComboboxProps) => {
  const { teamMembers: pageRef } = useRequest(
    teamMembersRequest({
      teamId,
      query: "",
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
    <DefaultRecipientsMultiSelect
      listValues={listValues}
      onChange={onChange}
      members={members}
      isLoading={false}
    />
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
  const [invalidEmailError, setInvalidEmailError] = useState<string | null>(null);

  const options = members?.map((member) => ({
    value: member.email,
    label: member.name ? `${member.name} (${member.email})` : member.email,
  }));

  const value = listValues.map((recipient) => ({
    value: recipient.email,
    label: recipient.name ? `${recipient.name} (${recipient.email})` : recipient.email,
  }));

  const onSelectionChange = (selected: Array<Option>) => {
    const invalidEmails = selected.filter(
      (option) => !isRecipientEmailValidForSending({ email: option.value }),
    );

    setInvalidEmailError(
      invalidEmails.length > 0 ? `"${invalidEmails[0].value}" is not a valid email address.` : null,
    );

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
    <Stack gap={6}>
      <MultiSelect
        label="Select or add recipients"
        options={options}
        value={value}
        onChange={onSelectionChange}
        placeholder="Select or enter email address"
        hideClearAllButton
        hidePlaceholderWhenSelected
        creatable
        loadingIndicator={
          isLoading ? (
            <Text ta="center" size="sm">
              Loading...
            </Text>
          ) : undefined
        }
        emptyIndicator={
          <Text ta="center" size="sm">
            Type an email address to add a recipient
          </Text>
        }
      />

      <ControlNote>{invalidEmailError}</ControlNote>
    </Stack>
  );
};
