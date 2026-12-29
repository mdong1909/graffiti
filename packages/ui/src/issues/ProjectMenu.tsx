import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, CheckIcon, FolderIcon, PlusIcon } from "@phosphor-icons/react";

export type ProjectChoice = {
  id: string;
  name: string;
  isClosed: boolean;
};

type ProjectMenuProps = {
  /** Reads before the picked one, for screen readers: "Project". */
  label: string;
  projects: ReadonlyArray<ProjectChoice>;
  /** Null for none. */
  pickedId: string | null;
  /** What none is called: "All issues". */
  noneLabel: string;
  onPick: (id: string | null) => void;
  /** Adds "New project…". */
  onNew?: (() => void) | undefined;
};

/** The picked project, to press and pick another. Closed ones come last. */
export const ProjectMenu = ({
  label,
  projects,
  pickedId,
  noneLabel,
  onPick,
  onNew,
}: ProjectMenuProps) => {
  const picked = projects.find(({ id }) => id === pickedId);
  const closed = projects.filter(({ isClosed }) => isClosed);

  const drawChoice = (id: string | null, name: string) => (
    <Menu.Item
      key={id}
      rightSection={id === pickedId && <CheckIcon size={14} />}
      aria-current={id === pickedId || undefined}
      onClick={() => {
        if (id !== pickedId) {
          onPick(id);
        }
      }}
    >
      {name}
    </Menu.Item>
  );

  return (
    <Menu position="bottom-start">
      <Menu.Target>
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          maw="100%"
          aria-label={`${label}: ${picked?.name ?? noneLabel}`}
          leftSection={<FolderIcon size={16} />}
          rightSection={<CaretDownIcon size={12} />}
        >
          {picked?.name ?? noneLabel}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {drawChoice(null, noneLabel)}
        {projects.map(({ id, name, isClosed }) => !isClosed && drawChoice(id, name))}
        {closed.length > 0 && <Menu.Label>Closed</Menu.Label>}
        {closed.map(({ id, name }) => drawChoice(id, name))}
        {onNew && (
          <>
            <Menu.Divider />
            <Menu.Item leftSection={<PlusIcon size={14} />} onClick={onNew}>
              New project…
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );
};
