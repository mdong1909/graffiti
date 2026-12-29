import { ActionIcon, FileButton } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { CameraIcon } from "@phosphor-icons/react";

type TakePhotoButtonProps = {
  onTake: (photo: File) => void;
  disabled?: boolean;
};

/** Opens a phone's or tablet's camera. Elsewhere there's nothing, since a computer would only open its file picker. */
export const TakePhotoButton = ({ onTake, disabled }: TakePhotoButtonProps) =>
  useMediaQuery("(pointer: coarse)") ? (
    <FileButton
      accept="image/*"
      capture="environment"
      onChange={(photo) => photo && onTake(nameByTime(photo))}
    >
      {({ onClick }) => (
        <ActionIcon
          size={36}
          variant="subtle"
          color="gray"
          aria-label="Take a photo"
          disabled={disabled}
          onClick={onClick}
        >
          <CameraIcon size={18} />
        </ActionIcon>
      )}
    </FileButton>
  ) : null;

/** `Photo 2027-01-20 09.05.30.jpg`. An iPhone calls every photo it takes `image.jpg`. */
const nameByTime = (photo: File) => {
  const now = new Date();
  const pad = (part: number) => String(part).padStart(2, "0");
  const day = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(".");
  const [ending = ""] = /\.\w+$/.exec(photo.name) ?? [];

  return new File([photo], `Photo ${day} ${time}${ending}`, {
    type: photo.type,
    lastModified: photo.lastModified,
  });
};
