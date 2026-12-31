import { COPY_REFUSED, copyText } from "@graffiti/shared/copy.ts";
import { Button, Group, Stack, Text } from "@mantine/core";
import { CheckCircleIcon, CopyIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { Popover } from "../Popover.tsx";

import classes from "./UploadByEmailButton.module.css";

type UploadByEmailButtonProps = {
  /** Where an email is forwarded for its attachments to be added. */
  address: string;
  /** How long its box stays, unless it's pointed at. */
  closesAfterMs?: number;
};

/**
 * Copies the address to forward emails to, and says what to do with it in a box that closes by itself. The box stays when
 * the browser refuses the copy, because the address then has to be copied from it by hand.
 */
export const UploadByEmailButton = ({
  address,
  closesAfterMs = 6000,
}: UploadByEmailButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [copies, setCopies] = useState(0);
  const isClosing = isOpen && !isHovered && !isRefused;

  useEffect(() => {
    if (!isClosing) {
      return;
    }

    const timer = setTimeout(() => setIsOpen(false), closesAfterMs);

    return () => clearTimeout(timer);
    // Another copy starts the wait again.
  }, [isClosing, copies, closesAfterMs]);

  const copy = async () => {
    const isCopied = await copyText(address);

    setIsRefused(!isCopied);
    setCopies((count) => count + 1);
    setIsOpen(true);
  };

  return (
    <Popover
      label="Add files by email"
      opened={isOpen}
      onChange={setIsOpen}
      onClose={() => setIsHovered(false)}
      position="bottom-end"
      width={300}
      shadow="md"
      withinPortal
    >
      <Popover.Target>
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          leftSection={<CopyIcon size={14} />}
          title="Copy the address to forward files to"
          onClick={() => void copy()}
        >
          Upload via Email
        </Button>
      </Popover.Target>
      <Popover.Dropdown
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <Stack gap="xs" role="status">
          {isRefused ? (
            <Text size="sm" fw={600} c="red">
              {COPY_REFUSED}
            </Text>
          ) : (
            <Group gap={6}>
              <CheckCircleIcon size={16} weight="fill" color="var(--mantine-color-green-text)" />
              <Text size="sm" fw={600}>
                Address copied
              </Text>
            </Group>
          )}
          <Text size="sm" className={classes.address}>
            {address}
          </Text>
          <Text size="sm" c="dimmed">
            Forward an email to it from the address you sign in with. Its PDFs and photos are added
            here.
          </Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};
