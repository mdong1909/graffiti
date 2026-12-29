import { Dialog } from "@graffiti/ui/Dialog";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import {
  Box,
  Group,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { SecurityCameraIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { ClipPicture } from "./parts/camera-picture";
import { findCamera, HIGHLIGHTS, NEEDS_A_LOOK } from "./parts/cameras";
import type { Moment } from "./parts/cameras";
import { KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { MomentBadge, MomentDetails } from "./parts/moments";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "A day’s clips",
  summary:
    "Map has a second view, Noticed, with the day’s saved clips as tiles: what needs a look first, then highlights. Pressing one opens it with what the AI saw and what to do about it.",
  tradeOff: "Where something happened is only a camera’s name until the map is opened.",
  alternativesFor: "What cameras notice",
  status: "proposed",
  order: 9,
};

export const Sketch = () => {
  const [view, setView] = useState("noticed");
  const [opened, setOpened] = useState<Moment | null>(null);

  return (
    KESTREL_WITH_EQUIPMENT && (
      <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
        <SegmentedControl
          aria-label="View"
          w="fit-content"
          value={view}
          onChange={setView}
          data={[
            { value: "map", label: "Map" },
            { value: "noticed", label: "Noticed" },
          ]}
        />
        {view === "map" ? (
          <SketchedMap estate={KESTREL_WITH_EQUIPMENT} />
        ) : (
          <Sections>
            <Section title="Needs a look" count={NEEDS_A_LOOK.length}>
              <MomentTiles moments={NEEDS_A_LOOK} onOpen={setOpened} />
            </Section>
            <Section title="Highlights">
              <MomentTiles moments={HIGHLIGHTS} onOpen={setOpened} />
            </Section>
          </Sections>
        )}
        <Dialog
          opened={opened !== null}
          onClose={() => setOpened(null)}
          icon={SecurityCameraIcon}
          title={opened?.title}
        >
          {opened && (
            <Box p="md">
              <MomentDetails key={opened.id} moment={opened} />
            </Box>
          )}
        </Dialog>
      </PageColumn>
    )
  );
};

type MomentTilesProps = {
  moments: ReadonlyArray<Moment>;
  onOpen: (moment: Moment) => void;
};

const MomentTiles = ({ moments, onOpen }: MomentTilesProps) => (
  <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }}>
    {moments.map((moment) => {
      const camera = findCamera(moment.cameraId);

      return (
        camera && (
          <UnstyledButton key={moment.id} onClick={() => onOpen(moment)}>
            <Stack gap={6}>
              <ClipPicture moment={moment} camera={camera} />
              <Text size="sm" fw={500}>
                {moment.title}
              </Text>
              <Group gap="xs">
                <MomentBadge moment={moment} />
                <Text size="xs" c="dimmed">
                  {camera.name}, {moment.time}
                </Text>
              </Group>
            </Stack>
          </UnstyledButton>
        )
      );
    })}
  </SimpleGrid>
);
