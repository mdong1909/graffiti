import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type { VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Button } from "@mantine/core";
import { FolderIcon, FolderMinusIcon, FolderPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ActionsButton } from "../ActionsButton.tsx";
import { Badge } from "../Badge.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { VENDOR_PROJECTS_ANCHOR } from "./anchors.ts";
import { formatIssueCount } from "./issue-count.ts";
import { VendorProjectDialog } from "./VendorProjectDialog.tsx";

type VendorProjectsProps = {
  vendorName: string;
  /** The ones it's on, each with a link to its issues. */
  projects: ReadonlyArray<VendorProject & { href: string }>;
  /** The open ones it isn't on. */
  choices: ReadonlyArray<VendorProject>;
  /** False while nobody from the vendor has access. */
  canAdd: boolean;
  maxName: number;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onAdd: (projectId: string) => Promise<PendingActionOutcome>;
  onCreate: (name: string) => Promise<PendingActionOutcome>;
  onTakeOff: (projectId: string) => Promise<PendingActionOutcome>;
};

/** The projects whose issues a vendor's people see, to put it on another or remove it. */
export const VendorProjects = ({
  vendorName,
  projects,
  choices,
  canAdd,
  maxName,
  onAdd,
  onCreate,
  onTakeOff,
}: VendorProjectsProps) => {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <Section
      id={VENDOR_PROJECTS_ANCHOR}
      title="Projects"
      action={
        canAdd && (
          <Button
            size="compact-sm"
            variant="subtle"
            color="gray"
            leftSection={<FolderPlusIcon size={14} />}
            onClick={() => setIsAdding(true)}
          >
            Add to project…
          </Button>
        )
      }
    >
      {projects.length > 0 ? (
        <RowList divided={false}>
          {projects.map((project) => (
            <ListRow
              key={project.id}
              href={project.href}
              mark={<Mark color="indigo" icon={FolderIcon} />}
              title={project.name}
              summary={formatIssueCount(project.issueCount)}
              status={project.isClosed ? <Badge size="xs">Closed</Badge> : undefined}
              end={
                <ActionsButton
                  size="sm"
                  label={`More for ${project.name}`}
                  actions={() => [
                    {
                      label: "Remove from project",
                      icon: FolderMinusIcon,
                      group: "destructive",
                      confirm: {
                        title: `Remove ${vendorName} from ${project.name}?`,
                        body: "They stop seeing its issues, except ones they opened or that are shared with them. Any they own go to whoever gets new issues.",
                        action: "Remove",
                        loadingLabel: "Removing…",
                        onConfirm: async () => await onTakeOff(project.id),
                      },
                    },
                  ]}
                />
              }
            />
          ))}
        </RowList>
      ) : (
        <EmptyNote icon={FolderIcon}>{vendorName} isn’t on a project</EmptyNote>
      )}

      {isAdding && (
        <VendorProjectDialog
          vendorName={vendorName}
          choices={choices}
          maxName={maxName}
          onAdd={onAdd}
          onCreate={onCreate}
          onClose={() => setIsAdding(false)}
        />
      )}
    </Section>
  );
};
