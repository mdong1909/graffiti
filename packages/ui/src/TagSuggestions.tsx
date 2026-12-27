import { suggestTags } from "@graffiti/shared/tags/vocabulary.ts";
import type { TagTerm } from "@graffiti/shared/tags/vocabulary.ts";
import { Button, Group, Text } from "@mantine/core";

type Props = {
  tags: ReadonlyArray<TagTerm & { id: string }>;
  fields: ReadonlyArray<string>;
  picked: Array<string>;
  onChange: (ids: Array<string>) => void;
};

export const TagSuggestions = ({ tags, fields, picked, onChange }: Props) => {
  const suggestions = suggestTags(tags, fields, picked);
  if (!suggestions.length) {
    return null;
  }
  return (
    <Group gap={4}>
      <Text size="xs" c="dimmed">
        Suggested
      </Text>
      {suggestions.map(({ id, name }) => (
        <Button
          key={id}
          variant="light"
          size="compact-xs"
          aria-label={`Add tag ${name}`}
          onClick={() => onChange([...picked, id])}
        >
          + {name}
        </Button>
      ))}
    </Group>
  );
};
