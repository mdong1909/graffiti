import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { PageActionButton } from "@graffiti/ui/PageActionButton";
import { Group, Stack, VisuallyHidden } from "@mantine/core";
import { CircleHalfIcon, GavelIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useLinkedId } from "../../client/url/use-linked-id";
import { usePickedParam } from "../../client/url/use-picked-param";
import { NewTenderPanel } from "./new-tender-panel";
import { OPEN_TENDER_PARAM, STATUS_PARAM } from "./paths";
import { NEW_TENDER } from "./shortcuts";
import { TenderPanel } from "./tender-panel";
import { getStatusOptions, getTenderStatus } from "./tender-status";
import { TenderTile } from "./tender-tile";
import type { TenderRow, VendorChoice } from "./views";

type TenderListProps = {
  tenders: ReadonlyArray<TenderRow>;
  /** The vendors there are to invite. */
  vendorChoices: ReadonlyArray<VendorChoice>;
  /** A tender was opened, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every tender as a tile, or the ones with a picked status, with the panel one opens in. */
export const TenderList = ({ tenders, vendorChoices, onChanged }: TenderListProps) => {
  const canManage = hasPermission(useCurrentTeam().access, "tenders.manage");
  const [openId, setOpenId] = useLinkedId(OPEN_TENDER_PARAM);
  const [picked, setPicked] = usePickedParam(STATUS_PARAM);
  const [isCreating, setIsCreating] = useState(false);

  const shown =
    picked.length > 0
      ? tenders.filter((tender) => picked.includes(getTenderStatus(tender)))
      : tenders;

  const open = tenders.find(({ id }) => id === openId);
  const openIndex = shown.findIndex(({ id }) => id === openId);
  const previous = openIndex === -1 ? undefined : shown[openIndex - 1];
  const next = openIndex === -1 ? undefined : shown[openIndex + 1];

  const onCreate = () => {
    setOpenId(null);
    setIsCreating(true);
  };

  return (
    <>
      <TilesPage>
        <Stack gap="lg">
          <Group gap="xs">
            <VisuallyHidden component="h1">Tenders</VisuallyHidden>
            <FilterButtons
              filters={[
                {
                  label: "Status",
                  icon: CircleHalfIcon,
                  options: getStatusOptions(tenders),
                  value: picked,
                  onChange: (statuses) => void setPicked(statuses),
                  isMultiple: true,
                },
              ]}
            />
            {canManage && (
              <Group ml="auto">
                <PageActionButton
                  shortcut={NEW_TENDER}
                  icon={PlusIcon}
                  label="New tender"
                  size="compact-sm"
                  onClick={onCreate}
                />
              </Group>
            )}
          </Group>

          {shown.length > 0 ? (
            <FileTiles>
              {shown.map((tender) => (
                <TenderTile key={tender.id} tender={tender} onOpen={() => setOpenId(tender.id)} />
              ))}
            </FileTiles>
          ) : (
            <EmptyNote icon={GavelIcon} bordered>
              {picked.length > 0 ? "No tenders with this status" : "No tenders yet"}
            </EmptyNote>
          )}
        </Stack>
      </TilesPage>

      {open && (
        <TenderPanel
          tender={open}
          vendorChoices={vendorChoices}
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {isCreating && (
        <NewTenderPanel
          vendorChoices={vendorChoices}
          onClose={() => setIsCreating(false)}
          onCreated={async (id) => {
            await onChanged();
            setIsCreating(false);
            setOpenId(id);
          }}
        />
      )}
    </>
  );
};
