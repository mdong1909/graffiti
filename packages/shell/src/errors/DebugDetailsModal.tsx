import { CopyButton } from "@graffiti/ui/CopyButton";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { CodeBlock } from "@graffiti/ui/markdown/CodeBlock";
import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowClockwiseIcon, BugIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { debugDetailsText, fetchPrettyJson } from "./debugDetails.ts";
import type { DebugDetailsSources } from "./debugDetails.ts";

/**
 * What the browser, the server and Cloudflare Access each know about the current user, as JSON,
 * read again each time it opens and on Refresh. `DebugDetailsButton` loads it on first open.
 */
export function DebugDetailsModal({
  opened,
  onClose,
  sources,
  footer,
}: {
  opened: boolean;
  onClose: () => void;
  sources: DebugDetailsSources;
  footer?: ReactNode | undefined;
}) {
  const [responses, setResponses] = useState<Array<string> | null>(null);
  const [reloads, setReloads] = useState(0);
  const { urls } = sources;

  useEffect(() => {
    if (!opened) {
      return;
    }
    let canceled = false;
    void Promise.all(urls.map(fetchPrettyJson)).then((results) => {
      if (!canceled) {
        setResponses(results);
      }
    });
    return () => {
      canceled = true;
    };
  }, [opened, reloads, urls]);

  const text = debugDetailsText(sources, responses);

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      icon={BugIcon}
      title="Debug details"
      size="lg"
      actions={
        <>
          <Tooltip label="Refresh" openDelay={400}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label="Refresh"
              onClick={() => setReloads((count) => count + 1)}
            >
              <ArrowClockwiseIcon size={16} />
            </ActionIcon>
          </Tooltip>
          <CopyButton value={text} label="Copy" variant="subtle" size="sm" />
        </>
      }
      footer={footer}
    >
      <FormSection>
        <CodeBlock lang="jsonc" block="user" contents={text} wrap />
      </FormSection>
    </Dialog>
  );
}
