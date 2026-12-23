import { Group } from "@mantine/core";
import {
  BrowserIcon,
  CameraIcon,
  ChartBarIcon,
  CodeIcon,
  EyeIcon,
  FilmStripIcon,
  FileTextIcon,
  GitDiffIcon,
  TerminalIcon,
  TestTubeIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { Badge } from "./Badge.tsx";

export type EvidenceKind =
  | "writeup"
  | "screenshot"
  | "video"
  | "embed"
  | "chart"
  | "benchmark"
  | "tests"
  | "check"
  | "diff"
  | "code";

/** Each kind of evidence a decision can carry, with its mark and name. */
export const EVIDENCE_KINDS: Readonly<Record<EvidenceKind, { icon: Icon; label: string }>> = {
  writeup: { icon: FileTextIcon, label: "Write-up" },
  screenshot: { icon: CameraIcon, label: "Screenshot" },
  video: { icon: FilmStripIcon, label: "Recording" },
  embed: { icon: BrowserIcon, label: "Embed" },
  chart: { icon: ChartBarIcon, label: "Chart" },
  benchmark: { icon: ChartBarIcon, label: "Benchmark" },
  tests: { icon: TestTubeIcon, label: "Tests" },
  check: { icon: TerminalIcon, label: "Check" },
  diff: { icon: GitDiffIcon, label: "Diff" },
  code: { icon: CodeIcon, label: "Code" },
};

/**
 * One piece of evidence attached to a decision: what it is, its label, whether the app saw it
 * itself (`seen`) or the agent only attached it, and whether it's out of date (`stale`).
 */
export interface DecisionEvidence {
  readonly kind: EvidenceKind;
  readonly label: string;
  readonly seen?: boolean | undefined;
  readonly stale?: boolean | undefined;
}

/**
 * A decision's piece of evidence as a chip: green with an eye when the app saw it, amber when
 * it's stale, and neutral when the agent only attached it.
 *
 * ```tsx
 * <EvidenceChip evidence={{ kind: "tests", label: "212 passed", seen: true }} />
 * ```
 */
export function EvidenceChip({ evidence }: { evidence: DecisionEvidence }): ReactElement {
  const { icon: KindIcon } = EVIDENCE_KINDS[evidence.kind];
  return (
    <Badge
      size="sm"
      variant="outline"
      tone={evidence.stale === true ? "warning" : evidence.seen === true ? "positive" : "neutral"}
      icon={<KindIcon size={12} />}
    >
      {evidence.seen === true ? (
        // Badge has only a leading icon slot, so the label and the trailing eye share one row,
        // spaced and centered, rather than the eye sitting on the label's baseline.
        <Group component="span" gap={4} wrap="nowrap" display="inline-flex" align="center">
          {evidence.label}
          <EyeIcon size={11} style={{ flexShrink: 0 }} aria-label="Seen" />
        </Group>
      ) : (
        evidence.label
      )}
    </Badge>
  );
}
