import type { DraggableProvidedDragHandleProps } from "@hello-pangea/dnd";
import { Button } from "@mantine/core";
import { DotsSixVerticalIcon, TrashIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./SignerRow.module.css";

type SignerRowProps = {
  /** From `SignerList`: null shows the handle switched off, and leaving it out shows none. */
  handleProps?: DraggableProvidedDragHandleProps | null | undefined;
  email: ReactNode;
  name: ReactNode;
  role: ReactNode;
  /** The fields with an error under them, so the others stay level with their inputs. */
  invalid?: ReadonlyArray<"email" | "name" | "role">;
  removeLabel: string;
  isRemoveDisabled?: boolean;
  onRemove: () => void;
};

/** One signer being edited: a handle to move them by, then their email, name and role. A phone gives the email its own line. */
export const SignerRow = ({
  handleProps,
  email,
  name,
  role,
  invalid = [],
  removeLabel,
  isRemoveDisabled = false,
  onRemove,
}: SignerRowProps) => {
  const isAbove = (field?: "email" | "name" | "role") =>
    (invalid.length > 0 && !(field && invalid.includes(field))) || undefined;

  return (
    <div className={classes.row}>
      {handleProps !== undefined && (
        <span
          {...handleProps}
          data-testid="recipient-row-drag-handle"
          data-static={!handleProps || undefined}
          data-above-error={isAbove()}
          className={classes.dragHandle}
        >
          <DotsSixVerticalIcon className={classes.dragIcon} size={20} />
        </span>
      )}

      <div className={classes.email} data-above-error={isAbove("email")}>
        {email}
      </div>

      <div className={classes.name} data-above-error={isAbove("name")}>
        {name}
      </div>

      <div className={classes.role} data-above-error={isAbove("role")}>
        {role}
      </div>

      <Button
        variant="subtle"
        color="gray"
        className={classes.remove}
        data-testid="remove-signer-button"
        data-above-error={isAbove()}
        aria-label={removeLabel}
        disabled={isRemoveDisabled}
        onClick={onRemove}
      >
        <TrashIcon size={16} />
      </Button>
    </div>
  );
};
