import { Button, Group, Stack, Textarea } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";

type CountedTextareaProps = {
  name?: string;
  label: string;
  /** Shown in place of the field's own check of the length. */
  error?: string;
  value: string;
  onChange: (value: string) => void;
  /** The most characters it takes. */
  max: number;
  minRows?: number;
  /** Sentences people often add, each under a short name. */
  phrases?: ReadonlyArray<{ label: string; text: string }>;
};

/** A longer answer with a limit, which counts down as it's typed. */
export const CountedTextarea = ({
  name,
  label,
  error = "",
  value,
  onChange,
  max,
  minRows = 3,
  phrases = [],
}: CountedTextareaProps) => {
  const left = max - value.length;

  return (
    <Stack gap={8}>
      <Textarea
        name={name}
        label={label}
        autosize
        minRows={minRows}
        error={error || (left < 0 && `${count(-left)} too long`)}
        description={left >= 0 && `${count(left)} left`}
        inputWrapperOrder={["label", "input", "description", "error"]}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {phrases.length > 0 && (
        <Group gap={6}>
          {phrases.map((phrase) => (
            <Button
              key={phrase.label}
              size="compact-xs"
              variant="default"
              leftSection={<PlusIcon size={12} weight="bold" />}
              disabled={value.includes(phrase.text)}
              onClick={() => onChange(`${value.trimEnd()} ${phrase.text}`.trimStart())}
            >
              {phrase.label}
            </Button>
          ))}
        </Group>
      )}
    </Stack>
  );
};

const count = (characters: number) =>
  characters === 1 ? "1 character" : `${characters} characters`;
