import { Dialog } from "@graffiti/ui/Dialog";
import type { ScreenshotDevice } from "@graffiti/ui/ScreenshotTile";
import { ActionIcon, Tooltip, useComputedColorScheme } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { CaretLeftIcon, CaretRightIcon, ImagesIcon } from "@phosphor-icons/react";

import { getGravityShotSrc, GRAVITY_SCREENS } from "./screens";

import classes from "./screenshot-viewer.module.css";

export type OpenShot = {
  slug: string;
  device: ScreenshotDevice;
};

type ScreenshotViewerProps = {
  opened: boolean;
  /** The picture it shows, kept after closing so it stays drawn while the dialog fades out. */
  shot: OpenShot | null;
  onChange: (shot: OpenShot) => void;
  onClose: () => void;
};

/** One screenshot over the page. The arrow keys move to the next screen's at the same size. */
export const ScreenshotViewer = ({ opened, shot, onChange, onClose }: ScreenshotViewerProps) => {
  const scheme = useComputedColorScheme("light");

  const index = GRAVITY_SCREENS.findIndex(({ slug }) => slug === shot?.slug);
  const screen = GRAVITY_SCREENS[index];
  const previous = screen && GRAVITY_SCREENS[index - 1];
  const next = screen && GRAVITY_SCREENS[index + 1];

  const open = (target: typeof screen) => {
    if (opened && shot && target) {
      onChange({ slug: target.slug, device: shot.device });
    }
  };

  useHotkeys([
    ["ArrowLeft", () => open(previous)],
    ["ArrowRight", () => open(next)],
  ]);

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      icon={ImagesIcon}
      title={screen?.title}
      description={`${index + 1} of ${GRAVITY_SCREENS.length}`}
      size="full"
      actions={
        <>
          <Tooltip label="Previous (←)">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Previous screen"
              disabled={!previous}
              onClick={() => open(previous)}
            >
              <CaretLeftIcon size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Next (→)">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Next screen"
              disabled={!next}
              onClick={() => open(next)}
            >
              <CaretRightIcon size={18} />
            </ActionIcon>
          </Tooltip>
        </>
      }
    >
      {shot && screen && (
        <div className={classes.stage}>
          <img
            className={classes.image}
            src={getGravityShotSrc(shot.slug, shot.device, scheme)}
            alt={`${screen.title} on a ${shot.device}, ${scheme}`}
          />
        </div>
      )}
    </Dialog>
  );
};
