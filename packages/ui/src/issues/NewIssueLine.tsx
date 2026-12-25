import { Button, TextInput } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

type NewIssueLineProps = {
  /** Who gets it. */
  ownerName: string | undefined;
  /** Of a title. */
  maxLength: number;
  /** Resolves to whether it worked. */
  onCreate: (title: string) => Promise<boolean> | boolean;
};

/** A new issue from its title alone, ready for the next one after. */
export const NewIssueLine = ({ ownerName, maxLength, onCreate }: NewIssueLineProps) => {
  const [title, setTitle] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const canAdd = title.trim() !== "";

  const add = async () => {
    setIsAdding(true);

    if (await onCreate(title.trim())) {
      setTitle("");
    }

    setIsAdding(false);
    input.current?.focus();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (canAdd && !isAdding) {
          void add();
        }
      }}
    >
      <TextInput
        ref={input}
        aria-label="New issue"
        placeholder="New issue, like “Replace lift 2’s door sensor”"
        description={canAdd && ownerName && `Goes to ${ownerName}`}
        inputWrapperOrder={["input", "description"]}
        maxLength={maxLength}
        readOnly={isAdding}
        leftSection={<PlusIcon size={16} />}
        rightSectionWidth={64}
        rightSection={
          canAdd && (
            <Button type="submit" size="compact-sm" loading={isAdding}>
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
