import { useEffect, useRef } from "react";

import { isPictureKept, keepPicture } from "./kept-pictures";

type KeptPictureProps = {
  path: string;
  isPhoto: boolean;
  /** It's what the page is opened for, so it loads before the page is laid out, not once it comes near the screen. */
  isUrgent?: boolean;
};

/** A picture of a file that's there at once when a page shows it again. */
export const KeptPicture = ({ path, isPhoto, isUrgent = false }: KeptPictureProps) => {
  const ref = useRef<HTMLImageElement>(null);

  // One the server drew can load before React listens for it.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) {
      keepPicture(path);
    }
  }, [path]);

  return (
    <img
      ref={ref}
      src={path}
      alt=""
      loading={isUrgent ? "eager" : "lazy"}
      fetchPriority={isUrgent ? "high" : undefined}
      // Drawn with the page when it's already here. Otherwise the page would show without it for a moment.
      decoding={isPictureKept(path) ? "sync" : "async"}
      data-photo={isPhoto || undefined}
      onLoad={() => keepPicture(path)}
    />
  );
};
