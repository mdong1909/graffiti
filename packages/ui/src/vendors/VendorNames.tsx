import { shortenVendorName } from "@graffiti/shared/vendors/shorten-vendor-name.ts";
import { ActionIcon, Anchor, Stack, Text, UnstyledButton } from "@mantine/core";
import { XIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { AppLink } from "../AppLink.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { Popover } from "../Popover.tsx";

import classes from "./VendorNames.module.css";

export type NamedVendor = {
  id: string;
  /** In full. */
  name: string;
  /** Said under it in the list of all of them, such as why it can't be taken off. */
  note?: string | undefined;
  /** It has no button to take it off. */
  isKept?: boolean | undefined;
};

type VendorNamesProps = {
  /** Nothing is drawn without any. */
  vendors: ReadonlyArray<NamedVendor>;
  /** Where each opens, for whoever can open one. */
  getHref?: (vendorId: string) => string;
  /** Takes one off, from the list of all of them. */
  onRemove?: (vendorId: string) => void;
  /** What that does, before the vendor's name: "Remove", "Stop sharing with". */
  removeLabel?: string;
};

/**
 * Vendors in little room, however many there are and however long their names: one by its short name, more as their marks
 * and "4 vendors". Pressing it lists each by its whole name. It sits in a line of text and takes the text's size.
 */
export const VendorNames = ({
  vendors,
  getHref,
  onRemove,
  removeLabel = "Remove",
}: VendorNamesProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [first] = vendors;

  if (!first) {
    return null;
  }

  const isAlone = vendors.length === 1;
  const names = LIST.format(vendors.map(({ name }) => name));

  return (
    <Popover
      label={isAlone ? "Vendor" : "Vendors"}
      position="bottom-start"
      shadow="md"
      width={300}
      opened={isOpen}
      onChange={setIsOpen}
    >
      <Popover.Target>
        <UnstyledButton
          className={classes.names}
          aria-label={isAlone ? names : `${vendors.length} vendors: ${names}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isAlone ? (
            <AccountAvatar name={first.name} size={18} />
          ) : (
            <OverlapStack
              aria-hidden
              size={20}
              max={3}
              items={vendors.map(({ id, name }) => ({
                key: id,
                name,
                mark: <AccountAvatar name={name} size={20} />,
              }))}
            />
          )}
          <span className={classes.name}>
            {isAlone ? shortenVendorName(first.name) : `${vendors.length} vendors`}
          </span>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          {vendors.map(({ id, name, note, isKept }) => (
            <div key={id} className={classes.row}>
              <AccountAvatar name={name} size={24} />
              <div className={classes.whole}>
                {getHref ? (
                  <Anchor component={AppLink} href={getHref(id)} size="sm">
                    {name}
                  </Anchor>
                ) : (
                  <Text size="sm">{name}</Text>
                )}
                {note && (
                  <Text size="xs" c="dimmed">
                    {note}
                  </Text>
                )}
              </div>
              {onRemove && !isKept && (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={`${removeLabel} ${name}`}
                  onClick={() => {
                    setIsOpen(false);
                    onRemove(id);
                  }}
                >
                  <XIcon size={16} />
                </ActionIcon>
              )}
            </div>
          ))}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

/** The company someone writes for, beside their name. */
export const VendorByline = ({ name }: { name: string }) => (
  <span className={classes.byline} title={name}>
    <AccountAvatar name={name} size={16} />
    <span className={classes.name}>{shortenVendorName(name)}</span>
  </span>
);

const LIST = new Intl.ListFormat("en-US");
