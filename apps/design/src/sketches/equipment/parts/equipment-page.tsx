import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { ActionIcon, Button, Group, Stack, TextInput, VisuallyHidden } from "@mantine/core";
import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { IssueDesk, useIssueDesk } from "../../issues/parts/issue-desk";
import { useIssues } from "../../issues/parts/use-issues";
import { EquipmentPanel } from "./equipment-panel";
import { EquipmentTiles } from "./equipment-tiles";
import { EQUIPMENT, findEquipment, matchesWords } from "./estate-equipment";

type EquipmentPageProps = {
  /** The tile or item open at first. */
  startsAt?: string;
};

/** Everything the estate looks after, with the panel one opens in. */
export const EquipmentPage = ({ startsAt }: EquipmentPageProps) => {
  const desk = useIssues();
  const panels = useIssueDesk();
  const [words, setWords] = useState("");
  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);

  const open = findEquipment(openId);
  // The arrows go through the tiles, or through one tile's items.
  const beside = open?.item
    ? open.equipment.items
    : EQUIPMENT.filter((equipment) => matchesWords(equipment, words));
  const index = beside.findIndex(({ id }) => id === openId);
  const previous = index === -1 ? undefined : beside[index - 1];
  const next = index === -1 ? undefined : beside[index + 1];
  // An issue opens over what it's about, and closing it goes back there.
  const showsIssue = panels.openNumber !== null || panels.adding !== null;

  return (
    <>
      <TilesPage>
        <Stack gap="lg">
          <VisuallyHidden component="h1">Equipment</VisuallyHidden>
          <Group gap="xs" wrap="nowrap">
            <TextInput
              type="search"
              aria-label="Find equipment"
              placeholder="Name, place or vendor"
              leftSection={<MagnifyingGlassIcon size={16} />}
              flex={1}
              value={words}
              onChange={(event) => setWords(event.currentTarget.value)}
            />
            <AddEquipmentButton />
          </Group>
          <EquipmentTiles words={words} issues={desk.issues} onOpen={setOpenId} />
        </Stack>
      </TilesPage>

      <IssueDesk desk={desk} shown={[]} {...panels} />

      {open && !showsIssue && (
        <EquipmentPanel
          key={openId}
          found={open}
          issues={desk.issues}
          onOpen={setOpenId}
          onOpenIssue={panels.onOpenChange}
          onNewIssue={() =>
            panels.onAddingChange(
              open.item ? [open.item] : [open.equipment, ...open.equipment.items],
            )
          }
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
};

/** On a phone it is an icon, as Upload is in Files. Its form isn't sketched. */
const AddEquipmentButton = () => (
  <>
    <Button visibleFrom="xs" leftSection={<PlusIcon size={16} />}>
      Add equipment
    </Button>
    <ActionIcon
      hiddenFrom="xs"
      size="lg"
      variant="filled"
      color="var(--mantine-primary-color-filled)"
      aria-label="Add equipment"
    >
      <PlusIcon size={18} />
    </ActionIcon>
  </>
);
