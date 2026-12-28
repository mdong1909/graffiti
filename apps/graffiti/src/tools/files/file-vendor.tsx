import { useFreshRead } from "@graffiti/client/fate/useFreshRead.ts";
import { EditableVendor } from "@graffiti/ui/editing/EditableVendor";
import { ActionIcon, Anchor, Group, Tooltip } from "@mantine/core";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { useView } from "react-fate";

import { toHref } from "../../client/url/href";
import { formatVendorPath } from "../vendors/paths";
import { VendorNamesPageView, vendorNamesRequest } from "./views";

type FileVendorProps = {
  id: string;
  name: string;
  /** Resolves to whether it was saved. Left out for someone who can't change it. */
  onSave?: ((vendor: string) => Promise<boolean>) | undefined;
};

/** Who a file is from: a link to them, or their name to change with a small link beside it. */
export const FileVendor = ({ id, name, onSave }: FileVendorProps) => {
  const href = toHref(formatVendorPath(id));

  if (!onSave) {
    return (
      <Anchor component={Link} href={href} inherit>
        {name}
      </Anchor>
    );
  }

  return (
    <Group gap={4} wrap="nowrap">
      <EditableVendor value={name} onSave={onSave}>
        {(field) => <WithVendorNames>{field}</WithVendorNames>}
      </EditableVendor>
      <Tooltip label="Open vendor">
        <ActionIcon
          component={Link}
          href={href}
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={`Open ${name}`}
        >
          <ArrowUpRightIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
};

/** Reads the names while the field is already open, so typing in it never waits. */
const WithVendorNames = ({
  children,
}: {
  children: (vendors: ReadonlyArray<string>) => ReactNode;
}) => {
  const request = useMemo(() => vendorNamesRequest(), []);
  const { cached } = useFreshRead(request);
  const page = useView(VendorNamesPageView, cached?.files ?? null);

  return children(page?.vendorNames ?? []);
};
