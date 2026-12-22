import { toSafeHref } from "@graffiti/shared/utils/is-http-url.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Popover, PopoverContent, PopoverTrigger } from "@graffiti/ui/primitives/popover";
import { Box, Group, Stack, Text } from "@mantine/core";
import { ArrowSquareOutIcon, PaperclipIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { fetchAttachmentsByToken } from "~/client/signing/sign-routes";

import classes from "./document-signing.module.css";

export type DocumentSigningAttachmentsPopoverProps = {
  envelopeId: string;
  token: string;
  trigger?: React.ReactNode;
};

export const DocumentSigningAttachmentsPopover = ({
  envelopeId,
  token,
  trigger,
}: DocumentSigningAttachmentsPopoverProps) => {
  const attachments = useAttachmentsByToken(envelopeId, token);

  if (attachments.length === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <Group gap="xs" wrap="nowrap">
              <PaperclipIcon size={24} className={classes.icon} />
              <span>Attachments ({attachments.length})</span>
            </Group>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent className={classes.attachmentsContent} align="start">
        <Stack gap="md">
          <div>
            <Text component="h4" fw={500}>
              Attachments
            </Text>
            <Text c="dimmed" size="sm" mt={4}>
              Documents and resources related to this envelope.
            </Text>
          </div>

          <Stack gap="xs">
            {attachments.map((attachment) => (
              <a
                key={attachment.id}
                href={toSafeHref(attachment.data)}
                title={attachment.data}
                target="_blank"
                rel="noopener noreferrer"
                className={classes.attachment}
              >
                <Group gap={10} flex={1} wrap="nowrap" miw={0}>
                  <Box className={classes.attachmentIcon}>
                    <PaperclipIcon size={24} className={classes.icon} />
                  </Box>

                  <span className={classes.attachmentLabel}>{attachment.label}</span>
                </Group>

                <ArrowSquareOutIcon size={24} className={classes.attachmentOpen} />
              </a>
            ))}
          </Stack>
        </Stack>
      </PopoverContent>
    </Popover>
  );
};

const useAttachmentsByToken = (envelopeId: string, token: string) => {
  const [attachments, setAttachments] = useState<
    Awaited<ReturnType<typeof fetchAttachmentsByToken>>
  >([]);

  useEffect(() => {
    let isCurrent = true;

    fetchAttachmentsByToken(token, envelopeId)
      .then((data) => {
        if (isCurrent) {
          setAttachments(data);
        }
      })
      .catch(() => {
        // The popover stays hidden when the attachments cannot be read, as it did when the query failed.
      });

    return () => {
      isCurrent = false;
    };
  }, [envelopeId, token]);

  return attachments;
};
