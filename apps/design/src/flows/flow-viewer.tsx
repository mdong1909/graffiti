import { Dialog } from "@graffiti/ui/Dialog";
import { ActionIcon, Tooltip } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import {
  CaretLeftIcon,
  CaretRightIcon,
  DesktopIcon,
  DeviceMobileIcon,
  ImagesIcon,
} from "@phosphor-icons/react";

import { getFlowPictureSrc } from "./user-flow";
import type { FlowDevice, NumberedScreen } from "./user-flow";

import classes from "./flow-viewer.module.css";

export type OpenPicture = {
  file: string;
  device: FlowDevice;
};

type FlowViewerProps = {
  slug: string;
  screens: ReadonlyArray<NumberedScreen>;
  opened: boolean;
  /** The picture it shows, kept after closing so it stays drawn while the dialog fades out. */
  picture: OpenPicture | null;
  onChange: (picture: OpenPicture) => void;
  onClose: () => void;
};

/** One picture over the page. The arrow keys move through the flow at the same size. */
export const FlowViewer = ({
  slug,
  screens,
  opened,
  picture,
  onChange,
  onClose,
}: FlowViewerProps) => {
  const index = screens.findIndex(({ file }) => file === picture?.file);
  const screen = screens[index];
  const previous = screen && screens[index - 1];
  const next = screen && screens[index + 1];
  const isPhone = picture?.device === "phone";

  const open = (target: NumberedScreen | undefined) => {
    if (opened && picture && target) {
      onChange({ file: target.file, device: picture.device });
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
      title={screen && `${screen.id} ${screen.label}`}
      description={`${index + 1} of ${screens.length}`}
      size="full"
      actions={
        <>
          <Tooltip label={isPhone ? "Show desktop" : "Show phone"}>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={isPhone ? "Show desktop" : "Show phone"}
              onClick={() => {
                if (picture) {
                  onChange({ file: picture.file, device: isPhone ? "desktop" : "phone" });
                }
              }}
            >
              {isPhone ? <DesktopIcon size={18} /> : <DeviceMobileIcon size={18} />}
            </ActionIcon>
          </Tooltip>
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
      {screen && picture && (
        <div className={classes.stage}>
          <img
            className={classes.image}
            src={getFlowPictureSrc(slug, screen.file, picture.device)}
            alt={`${screen.label}, ${picture.device}`}
          />
        </div>
      )}
    </Dialog>
  );
};
