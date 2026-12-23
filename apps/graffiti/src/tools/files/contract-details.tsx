import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { formatDocumentPath } from "../esignature/paths";
import { formatDay } from "./format-day";
import { getMissing } from "./get-missing";
import type { FiledContract } from "./views";
import { FiledDocumentView } from "./views";

type ContractDetailsProps = {
  contract: FiledContract;
  onEdit: () => void;
  onEnd: () => void;
};

/** What's known about one contract, and what the viewer may do with it. */
export const ContractDetails = ({ contract, onEdit, onEnd }: ContractDetailsProps) => {
  const team = useCurrentTeam();
  const canTag = hasPermission(team.currentTeamRole, "files.tag");
  const canManage = hasPermission(team.currentTeamRole, "files.manage");
  const missing = getMissing(contract);

  return (
    <Stack gap="lg">
      {contract.description !== "" && <Text size="sm">{contract.description}</Text>}
      <FactGrid groups={getFacts(contract)} />
      <Stack gap="sm">
        {missing.length > 0 && (
          <Notice tone="warning">Still missing: {WORDS.format(missing)}</Notice>
        )}
        {canManage && !contract.areDatesConfirmed && !missing.includes("dates") && (
          <ConfirmDates contract={contract} />
        )}
        <Group grow gap="sm">
          {canTag && (
            <Button variant="default" onClick={onEdit}>
              Edit
            </Button>
          )}
          {canManage && contract.status === "ongoing" && (
            <Button variant="default" onClick={onEnd}>
              Mark ended
            </Button>
          )}
        </Group>
        <Anchor component={AppLink} href={formatDocumentPath(contract.sourceId)} size="sm">
          Signing history
        </Anchor>
      </Stack>
    </Stack>
  );
};

const ConfirmDates = ({ contract }: Pick<ContractDetailsProps, "contract">) => {
  const fate = useFateClient();

  const confirm = usePendingAction(async () => {
    await unwrapMutation(
      fate.mutations.filedDocument.confirmDates({
        input: {
          id: contract.id,
          dates: {
            startsOn: contract.startsOn,
            endsOn: contract.endsOn,
          },
        },
        view: FiledDocumentView,
      }),
    );
  });

  return (
    <Notice
      tone="info"
      action={
        <Button size="compact-sm" loading={confirm.pending} onClick={() => confirm.run()}>
          Confirm
        </Button>
      }
    >
      Are these dates right?
      {confirm.error && (
        <Text size="sm" c="red">
          {confirm.error}
        </Text>
      )}
    </Notice>
  );
};

const getFacts = (contract: FiledContract) => [
  [
    { label: "Starts", value: <ContractDay day={contract.startsOn} /> },
    { label: "Ends", value: <ContractDay day={contract.endsOn} /> },
    {
      label: "Dates",
      value: !getMissing(contract).includes("dates") && <DatesCheck contract={contract} />,
    },
  ],
  [
    { label: "Vendor", value: contract.vendor ?? <NoValue>Not known</NoValue> },
    { label: "Area", value: contract.area ?? <NoValue>Not known</NoValue> },
    { label: "Signed", value: formatDay(contract.signedOn) },
    {
      label: "Ended by",
      value: contract.endedOn && `${contract.endedBy ?? "Someone"}, ${formatDay(contract.endedOn)}`,
    },
  ],
];

const DatesCheck = ({ contract }: Pick<ContractDetailsProps, "contract">) =>
  contract.areDatesConfirmed ? (
    <>Confirmed by {contract.datesConfirmedBy ?? "someone"}</>
  ) : (
    <Badge tone="warning" size="xs">
      Not confirmed
    </Badge>
  );

const ContractDay = ({ day }: { day: string | null }) =>
  day === null ? <NoValue>No date</NoValue> : formatDay(day);

const WORDS = new Intl.ListFormat("en-US");
