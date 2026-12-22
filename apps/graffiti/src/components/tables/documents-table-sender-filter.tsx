import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import { UserIcon } from "@phosphor-icons/react";
import { Suspense } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import {
  TeamMemberListView,
  TeamMemberView,
  TeamWithMembersView,
  teamWithMembersRequest,
} from "~/client/team/views";
import { FilterPill } from "~/components/general/filter-pill";
import { useDocumentsSearchParams } from "~/utils/documents-search-params";

type DocumentsTableSenderFilterProps = {
  teamUrl: string;
};

export const DocumentsTableSenderFilter = ({ teamUrl }: DocumentsTableSenderFilterProps) => {
  return (
    <Suspense fallback={<SenderFilterPill options={[]} isLoading />}>
      <DocumentsTableSenderFilterContent teamUrl={teamUrl} />
    </Suspense>
  );
};

const DocumentsTableSenderFilterContent = ({ teamUrl }: DocumentsTableSenderFilterProps) => {
  const isMounted = useIsMounted();

  const { team: teamRef } = useRequest(teamWithMembersRequest(teamUrl));
  const team = useView(TeamWithMembersView, teamRef);
  const [items = []] = useListView(TeamMemberListView, team?.members);
  const members = useViews(
    TeamMemberView,
    items.map(({ node }) => node),
  );

  const options = members.map((member) => ({
    label: member.name ?? member.email,
    value: member.userId.toString(),
  }));

  return <SenderFilterPill options={options} isLoading={!isMounted} />;
};

type SenderFilterPillProps = {
  options: Array<{
    label: string;
    value: string;
  }>;
  isLoading: boolean;
};

const SenderFilterPill = ({ options, isLoading }: SenderFilterPillProps) => {
  const [{ senderIds }, setSearchParams] = useDocumentsSearchParams();

  const selectedSenderIds = (senderIds ?? []).map((senderId) => senderId.toString());

  const onChange = (newSenderIds: Array<string>) => {
    void setSearchParams({
      senderIds: newSenderIds.length > 0 ? newSenderIds.map(Number) : null,
      page: null,
    });
  };

  return (
    <FilterPill
      multiple
      icon={UserIcon}
      label="Sender"
      value={selectedSenderIds}
      onChange={onChange}
      options={options}
      enableSearch
      searchPlaceholder="Search members..."
      loading={isLoading}
      testId="documents-table-sender-filter"
    />
  );
};
