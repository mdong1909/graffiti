import { Button } from "@mantine/core";
import { MapTrifoldIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";

type MapButtonProps = {
  /** Where the map opens on it, or starts putting it there. */
  href: LinkProps["href"];
  isMapped: boolean;
};

/** Goes from a piece of equipment to its place on the map. */
export const MapButton = ({ href, isMapped }: MapButtonProps) => (
  <Button
    component={Link}
    href={href}
    size="xs"
    variant="default"
    leftSection={<MapTrifoldIcon size={14} />}
  >
    {isMapped ? "Show on the map" : "Put on the map"}
  </Button>
);
