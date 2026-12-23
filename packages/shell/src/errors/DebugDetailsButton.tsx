import { ControlNote } from "@graffiti/ui/ControlNote";
import { Button } from "@mantine/core";
import { BugIcon } from "@phosphor-icons/react";
import { lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";

import type { DebugDetailsSources } from "./debugDetails.ts";
import { QuietErrorBoundary } from "./QuietErrorBoundary.tsx";

// The modal draws the details with the code viewer, so it loads once someone asks for it.
const DebugDetailsModal = lazy(() =>
  import("./DebugDetailsModal.tsx").then((module) => ({ default: module.DebugDetailsModal })),
);

/**
 * Debug details, for Help's foot: a quiet button that opens `DebugDetailsModal` over whatever is
 * open, which stays behind it. `footer` adds the app's own actions to the modal, like a
 * development-only reset.
 */
export function DebugDetailsButton({
  sources,
  footer,
}: {
  sources: DebugDetailsSources;
  footer?: ReactNode | undefined;
}) {
  const [opened, setOpened] = useState(false);
  // Mounted from the first open on, so closing it still animates.
  const [asked, setAsked] = useState(false);
  return (
    <>
      <Button
        size="compact-sm"
        variant="subtle"
        color="gray"
        leftSection={<BugIcon size={14} />}
        onClick={() => {
          setAsked(true);
          setOpened(true);
        }}
      >
        Debug details
      </Button>
      {asked && (
        // Nothing shows until the modal opens with it.
        <QuietErrorBoundary
          name="Debug details"
          fallback={<ControlNote size="xs">Couldn’t load the debug details.</ControlNote>}
        >
          <Suspense fallback={null}>
            <DebugDetailsModal
              opened={opened}
              onClose={() => setOpened(false)}
              sources={sources}
              footer={footer}
            />
          </Suspense>
        </QuietErrorBoundary>
      )}
    </>
  );
}
