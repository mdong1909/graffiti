import { Group, Stack, Text } from "@mantine/core";
import { CheckCircleIcon, CircleDashedIcon, FilesIcon, WarningIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

/** What a kind of decision needs as evidence: met, stale, or missing with the agent's reason. */
export interface EvidenceRequirement {
  readonly label: string;
  readonly state: "met" | "stale" | "missing";
  readonly reason?: string | undefined;
}

function RequirementIcon({ state }: { state: EvidenceRequirement["state"] }): ReactElement {
  return state === "met" ? (
    <CheckCircleIcon size={14} weight="fill" color="var(--mantine-color-teal-6)" />
  ) : state === "stale" ? (
    <WarningIcon size={14} color="var(--mantine-color-yellow-6)" />
  ) : (
    <CircleDashedIcon size={14} color="var(--mantine-color-dimmed)" />
  );
}

/**
 * The evidence a decision needs and how much of it is in ("Evidence 2 of 3"), each requirement
 * marked met, stale or missing. `compact` lays them out on one wrapping line, without reasons.
 *
 * ```tsx
 * <EvidenceRequirements items={[{ label: "Tests pass", state: "met" }]} />
 * ```
 */
export function EvidenceRequirements({
  items,
  compact = false,
}: {
  items: ReadonlyArray<EvidenceRequirement>;
  compact?: boolean | undefined;
}): ReactElement {
  const met = items.filter((item) => item.state === "met").length;
  const head = (
    <Group gap={6} wrap="nowrap">
      <FilesIcon size={14} color="var(--mantine-color-blue-6)" />
      <Text size="xs" fw={600}>
        Evidence {met} of {items.length}
      </Text>
    </Group>
  );
  if (compact) {
    return (
      <Group gap={10}>
        {head}
        {items.map((item) => (
          <Group key={item.label} gap={4} wrap="nowrap">
            <RequirementIcon state={item.state} />
            <Text size="xs" c={item.state === "met" ? "var(--mantine-color-text)" : "dimmed"}>
              {item.label}
            </Text>
          </Group>
        ))}
      </Group>
    );
  }
  return (
    <Stack gap={6}>
      {head}
      {items.map((item) => (
        <Group key={item.label} gap={8} wrap="nowrap" align="flex-start">
          <RequirementIcon state={item.state} />
          <Stack gap={0}>
            <Text size="sm">{item.label}</Text>
            {item.reason === undefined ? null : (
              <Text size="xs" c="dimmed">
                {item.reason}
              </Text>
            )}
          </Stack>
        </Group>
      ))}
    </Stack>
  );
}
