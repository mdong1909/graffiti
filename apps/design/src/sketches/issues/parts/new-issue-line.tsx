import { Button, TextInput } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { DEFAULT_OWNER } from "./estate-issues";

/** A new issue from its title alone, ready for the next one after. */
export const NewIssueLine = ({ onCreate }: { onCreate: (title: string) => void }) => {
  const [title, setTitle] = useState("");
  const canAdd = title.trim() !== "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (canAdd) {
          onCreate(title.trim());
          setTitle("");
        }
      }}
    >
      <TextInput
        aria-label="New issue"
        placeholder="New issue, like “Replace lift 2’s door sensor”"
        description={canAdd && `Goes to ${DEFAULT_OWNER}`}
        inputWrapperOrder={["input", "description"]}
        maxLength={255}
        leftSection={<PlusIcon size={16} />}
        rightSectionWidth={64}
        rightSection={
          canAdd && (
            <Button type="submit" size="compact-sm">
              Add
            </Button>
          )
        }
        value={title}
        onChange={(event) => setTitle(event.currentTarget.value)}
      />
    </form>
  );
};
