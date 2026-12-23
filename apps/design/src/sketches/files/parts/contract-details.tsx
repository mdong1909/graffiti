import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";

import { formatDay, getContractStatus, TODAY } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";

type ContractDetailsProps = {
  contract: FiledContract;
  onEdit: () => void;
  onEnd: () => void;
  onChange: (changes: Partial<FiledContract>) => void;
};

/** What's known about one contract, as an agent sees it. A council member has no Confirm or Mark ended. */
export const ContractDetails = ({ contract, onEdit, onEnd, onChange }: ContractDetailsProps) => (
  <Stack gap="lg">
    <Text size="sm">{contract.description}</Text>
    <FactGrid groups={getFacts(contract)} />
    <Stack gap="sm">
      <ToCheck contract={contract} onChange={onChange} />
      <Group grow gap="sm">
        <Button variant="default" onClick={onEdit}>
          Edit
        </Button>
        {getContractStatus(contract, TODAY) === "ongoing" && (
          <Button variant="default" onClick={onEnd}>
            Mark ended
          </Button>
        )}
      </Group>
      <Anchor component={AppLink} href="/tools/esignature" size="sm">
        Signing history
      </Anchor>
    </Stack>
  </Stack>
);

type ToCheckProps = Pick<ContractDetailsProps, "contract" | "onChange">;

const ToCheck = ({ contract, onChange }: ToCheckProps) => {
  const { suggestion, toCheck, confirmedBy } = contract;

  if (suggestion) {
    return (
      <Notice tone="warning" title={`New ${suggestion.field}: ${suggestion.name}?`}>
        {toCheck && <Text size="sm">{toCheck.reason}.</Text>}
        <Group gap="xs" mt="xs">
          <Button
            size="compact-sm"
            onClick={() =>
              onChange({
                [suggestion.field]: suggestion.name,
                suggestion: undefined,
                toCheck: null,
              })
            }
          >
            Add it
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => onChange({ suggestion: undefined, toCheck: null })}
          >
            Keep {contract[suggestion.field]}
          </Button>
        </Group>
      </Notice>
    );
  }

  return (
    <>
      {toCheck && <Notice tone="warning">{toCheck.reason}</Notice>}
      {confirmedBy === null && (
        <Notice
          tone="info"
          action={
            <Button
              size="compact-sm"
              onClick={() =>
                onChange({
                  confirmedBy: "You",
                  toCheck: toCheck?.about === "dates" ? null : toCheck,
                })
              }
            >
              Confirm
            </Button>
          }
        >
          Are these dates right?
        </Notice>
      )}
    </>
  );
};

const getFacts = (contract: FiledContract) => [
  [
    { label: "Starts", value: <ContractDay day={contract.startsOn} /> },
    { label: "Ends", value: <ContractDay day={contract.endsOn} /> },
    {
      label: "Dates",
      value:
        contract.confirmedBy === null ? (
          <Badge tone="warning" size="xs">
            Not confirmed
          </Badge>
        ) : (
          `Confirmed by ${contract.confirmedBy}`
        ),
    },
  ],
  [
    { label: "Vendor", value: contract.vendor ?? <NoValue>Not known</NoValue> },
    { label: "Area", value: contract.area },
    { label: "Signed", value: formatDay(contract.signedOn) },
    { label: "Ended by", value: contract.endedBy },
  ].filter(({ value }) => value !== null),
];

const ContractDay = ({ day }: { day: string }) =>
  day === "" ? <NoValue>No date</NoValue> : formatDay(day);
