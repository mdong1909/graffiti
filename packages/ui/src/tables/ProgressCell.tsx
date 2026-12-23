import { Group, Progress, Text } from "@mantine/core";

type ProgressCellProps = {
  done: number;
  total: number;
  /** What was done, "signed", for screen readers. */
  verb: string;
};

/** How many of a few things are done. The bar turns green once they all are. */
export const ProgressCell = ({ done, total, verb }: ProgressCellProps) => (
  <Group gap={8} wrap="nowrap">
    <Progress
      w={64}
      size="sm"
      value={total === 0 ? 0 : (done / total) * 100}
      color={done === total ? "positive" : "blue"}
      aria-label={`${done} of ${total} ${verb}`}
    />
    <Text size="sm">
      {done} of {total}
    </Text>
  </Group>
);
