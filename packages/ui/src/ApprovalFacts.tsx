import { tintText } from "@graffiti/shared/theme/color.ts";
import { Group, Stack, Text, Tooltip } from "@mantine/core";
import { CheckCircleIcon, CircleDashedIcon, XCircleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import type { BadgeTone } from "./Badge.tsx";

export type ApprovalFactTone = Extract<BadgeTone, "positive" | "warning" | "danger" | "neutral">;

/**
 * One fact an approval card shows about what it would do: its mark, label and value in a tone,
 * and the evidence under it. `gap` marks a fact the source can't give, drawn dashed, with why in
 * `detail`.
 */
export interface ApprovalFact {
  readonly icon: Icon;
  readonly label: string;
  readonly tone: ApprovalFactTone;
  readonly value: string;
  readonly detail: string;
  readonly gap?: boolean | undefined;
}

/** One gate or check an approval passed or failed, with why it failed. */
export interface ApprovalGate {
  readonly gate: string;
  readonly pass: boolean;
  readonly why?: string | undefined;
}

const TONE_COLOR: Readonly<Record<ApprovalFactTone, string>> = {
  danger: tintText("red"),
  warning: tintText("yellow"),
  positive: tintText("positive"),
  neutral: "var(--mantine-color-dimmed)",
};

function FactRow({ fact }: { fact: ApprovalFact }): ReactElement {
  const gap = fact.gap === true;
  const Glyph = gap ? CircleDashedIcon : fact.icon;
  const color = gap ? TONE_COLOR.neutral : TONE_COLOR[fact.tone];
  return (
    <Group gap={10} wrap="nowrap" align="flex-start">
      <Glyph size={16} weight="bold" color={color} style={{ flexShrink: 0, marginTop: 2 }} />
      <Stack gap={0} style={{ minWidth: 0 }}>
        <Text size="sm">
          <Text span fw={650} c={color}>
            {fact.label}
          </Text>
          {fact.value === "" ? null : (
            <Text span fw={500} ml={6} c={gap ? "dimmed" : "var(--mantine-color-text)"}>
              {fact.value}
            </Text>
          )}
        </Text>
        {fact.detail === "" ? null : (
          <Text size="xs" c="dimmed">
            {fact.detail}
          </Text>
        )}
      </Stack>
    </Group>
  );
}

// Everything that passed, folded into one line of checks; each keeps its evidence on hover.
function PassedLine({
  items,
}: {
  items: ReadonlyArray<{
    readonly label: string;
    readonly value?: string | undefined;
    readonly detail?: string | undefined;
  }>;
}): ReactElement | null {
  if (items.length === 0) {
    return null;
  }
  return (
    <Group gap={14} style={{ rowGap: 4 }}>
      {items.map((item) => (
        <Tooltip key={item.label} label={item.detail} disabled={item.detail === undefined}>
          <Group gap={5} wrap="nowrap">
            <CheckCircleIcon size={14} weight="fill" color={TONE_COLOR.positive} />
            {item.value === undefined ? (
              <Text size="xs">{item.label}</Text>
            ) : (
              <Text size="xs" c="dimmed">
                {item.label}{" "}
                <Text span size="xs" c="var(--mantine-color-text)" fw={500}>
                  {item.value}
                </Text>
              </Text>
            )}
          </Group>
        </Tooltip>
      ))}
    </Group>
  );
}

/**
 * An approval card's facts in the order they matter: what failed, then what needs a look, then
 * what couldn't be checked, each on its own line with its evidence; everything that passed is one
 * line of checks.
 */
export function ApprovalFacts({ facts }: { facts: ReadonlyArray<ApprovalFact> }): ReactElement {
  const risks = (["danger", "warning"] as const).flatMap((tone) =>
    facts.filter((fact) => fact.tone === tone && fact.gap !== true),
  );
  const gaps = facts.filter((fact) => fact.gap === true);
  const passed = facts.filter(
    (fact) => fact.gap !== true && (fact.tone === "positive" || fact.tone === "neutral"),
  );
  return (
    <Stack gap={8}>
      {[...risks, ...gaps].map((fact) => (
        <FactRow key={fact.label} fact={fact} />
      ))}
      <PassedLine
        items={passed.map((fact) => ({
          label: fact.label,
          value: fact.value,
          detail: fact.detail,
        }))}
      />
    </Stack>
  );
}

/**
 * A titled list of gates or checks, read the same way as `ApprovalFacts`: each failure on its own
 * line with why, the passes as one line.
 */
export function ApprovalChecks({
  title,
  gates,
}: {
  title: string;
  gates: ReadonlyArray<ApprovalGate>;
}): ReactElement {
  return (
    <Stack gap={8}>
      <Text size="xs" fw={600}>
        {title}
      </Text>
      {gates
        .filter((gate) => !gate.pass)
        .map((gate) => (
          <FactRow
            key={gate.gate}
            fact={{
              icon: XCircleIcon,
              label: gate.gate,
              tone: "danger",
              value: "",
              detail: gate.why ?? "",
            }}
          />
        ))}
      <PassedLine items={gates.filter((gate) => gate.pass).map((gate) => ({ label: gate.gate }))} />
    </Stack>
  );
}
