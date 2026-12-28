import { useEditInPlace } from "@graffiti/client/hooks/use-edit-in-place.ts";
import { UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import { VendorField } from "../vendors/VendorField.tsx";

import classes from "./EditableText.module.css";

type EditableVendorProps = {
  value: string;
  /** Resolves to whether it was saved. */
  onSave: (value: string) => Promise<boolean>;
  /** Draws the field with the names there are to pick from, which are only needed once it's open. */
  children: (field: (vendors: ReadonlyArray<string>) => ReactNode) => ReactNode;
};

/** A vendor's name that opens for picking another where it is. */
export const EditableVendor = ({ value, onSave, children }: EditableVendorProps) => {
  const { draft, setDraft, save, start, fieldProps } = useEditInPlace({ value, onSave });

  if (draft === null) {
    return (
      <UnstyledButton
        className={classes.words}
        aria-label={`Edit vendor: ${value}`}
        onClick={start}
      >
        {value}
      </UnstyledButton>
    );
  }

  return children((vendors) => (
    <VendorField
      {...fieldProps}
      aria-label="Vendor"
      size="xs"
      w={280}
      maw="100%"
      vendors={vendors}
      value={draft}
      onChange={setDraft}
      onOptionSubmit={(picked) => void save(picked)}
      onKeyDown={(event) => {
        // Enter takes the option it's on, and `onOptionSubmit` saves that.
        if (event.key !== "Enter" || !event.currentTarget.hasAttribute("aria-activedescendant")) {
          fieldProps.onKeyDown(event);
        }
      }}
    />
  ));
};
