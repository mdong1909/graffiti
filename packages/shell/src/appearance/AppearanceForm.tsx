import {
  DEFAULT_APPEARANCE,
  CODE_FONTS,
  CODE_FONT_SIZES,
} from "@graffiti/shared/theme/appearance.ts";
import type {
  AccessAppearance,
  Appearance,
  AppearanceChange,
  CodeHighlightId,
  RegionFormats,
} from "@graffiti/shared/theme/appearance.ts";
import { higherContrast } from "@graffiti/shared/theme/baseColors.ts";
import type { ThemeBase } from "@graffiti/shared/theme/bases.ts";
import { ChoiceSegments } from "@graffiti/ui/ChoiceSegments";
import { ChoiceSelect } from "@graffiti/ui/ChoiceSelect";
import { ChoiceTiles } from "@graffiti/ui/ChoiceTiles";
import { OverlaySection } from "@graffiti/ui/OverlaySection";
import { OverlaySections } from "@graffiti/ui/OverlaySections";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { SideColumnLayout } from "@graffiti/ui/SideColumnLayout";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { Box, Group, Stack, Text } from "@mantine/core";
import {
  BuildingsIcon,
  CodeIcon,
  EyedropperIcon,
  GlobeIcon,
  PersonArmsSpreadIcon,
  SwatchesIcon,
} from "@phosphor-icons/react";

import { pageAccentFill, pageNeutrals, useAppearanceBases } from "./appearanceBases.ts";
import {
  CONTRAST_OPTIONS,
  DATE_OPTIONS,
  DENSITY_OPTIONS,
  HIGHLIGHT_OPTIONS,
  MOTION_OPTIONS,
  NUMBER_OPTIONS,
  STATUS_COLOR_OPTIONS,
  STATUS_SAMPLES,
  TEXT_OPTIONS,
  TEXT_STEP,
  TIME_OPTIONS,
  WEEK_OPTIONS,
} from "./appearanceOptions.ts";
import { AppearancePreviewCard } from "./AppearancePreviewCard.tsx";
import { CodeSample } from "./CodeSample.tsx";
import { ColorModeTiles } from "./ColorModeTiles.tsx";
import { CustomColorEditor } from "./CustomColorEditor.tsx";
import { highlightSample } from "./highlightSamples.ts";

const DEFAULTS = DEFAULT_APPEARANCE;

/**
 * Appearance's form: colors, code, region, and accessibility, each setting marking a change from
 * its default and offering to reset it. In the floating panel and on a phone (`panel`), sections that
 * open one at a time, starting on Colors; on a settings page (`page`), every section, beside a
 * preview. Every change applies and saves as it's made.
 */
export function AppearanceForm({
  appearance,
  onChange,
  layout,
}: {
  appearance: Appearance;
  onChange: (change: AppearanceChange) => void;
  layout: "panel" | "page";
}) {
  const bases = useAppearanceBases(appearance.custom);
  const base = bases.find((each) => each.id === appearance.base) ?? bases[0];
  const setRegion = (region: Partial<RegionFormats>) => onChange({ region });
  const setAccess = (access: Partial<AccessAppearance>) => onChange({ access });
  const font = CODE_FONTS.find((each) => each.id === appearance.code.font);
  const sample = <CodeSample code={appearance.code} />;

  const colors = (
    <>
      <ColorModeTiles
        appearance={appearance}
        onChange={onChange}
        maw={layout === "page" ? 420 : undefined}
      />
      <ChoiceTiles
        label="Base"
        value={appearance.base}
        onChange={(next) => onChange({ base: next })}
        resetTo={DEFAULTS.base}
        columns={layout === "page" ? { base: 4, sm: 8 } : 4}
        options={bases.map((each) => ({
          value: each.id,
          label: each.name,
          preview: <BasePreview base={each} />,
          ...(each.id === "custom" && {
            detail: (
              <CustomColorEditor
                custom={appearance.custom}
                onChange={(custom) => onChange({ base: "custom", custom })}
              />
            ),
          }),
        }))}
      />
    </>
  );

  const code = (
    <>
      <Group gap={8} wrap="nowrap" align="start">
        <Box style={{ flex: 1, minWidth: 0 }}>
          <ChoiceSelect
            label="Font"
            value={appearance.code.font}
            onChange={(next) => onChange({ code: { font: next } })}
            resetTo={DEFAULTS.code.font}
            options={CODE_FONTS.map((each) => ({ value: each.id, label: each.name }))}
            preview={(option) => (
              <Text
                fz="sm"
                style={{ fontFamily: CODE_FONTS.find((each) => each.id === option.value)?.stack }}
              >
                {option.label}
              </Text>
            )}
            inputStyle={{ fontFamily: font?.stack }}
          />
        </Box>
        <Box w={128}>
          <ChoiceSelect
            label="Size"
            value={String(appearance.code.size)}
            onChange={(next) => {
              const size = CODE_FONT_SIZES.find((each) => String(each) === next);
              if (size) {
                onChange({ code: { size } });
              }
            }}
            resetTo={String(DEFAULTS.code.size)}
            options={CODE_FONT_SIZES.map((size) => ({ value: String(size), label: `${size}px` }))}
            preview={(option) => (
              <Group gap={12} justify="space-between" wrap="nowrap" style={{ width: "100%" }}>
                <span
                  style={{
                    fontFamily: font?.stack,
                    fontSize: Number(option.value),
                    lineHeight: 1.4,
                    whiteSpace: "nowrap",
                  }}
                >
                  {font?.name}
                </span>
                <Text span fz="xs" c="dimmed">
                  {option.value}
                </Text>
              </Group>
            )}
            listWidth={220}
          />
        </Box>
      </Group>
      <ChoiceSelect<CodeHighlightId>
        label="Highlighting"
        value={appearance.code.highlight}
        onChange={(highlight) => onChange({ code: { highlight } })}
        resetTo={DEFAULTS.code.highlight}
        options={HIGHLIGHT_OPTIONS}
        preview={(option) => (
          <Group gap={8} wrap="nowrap">
            <HighlightDots highlight={option.value} />
            <Text fz="sm">{option.label}</Text>
          </Group>
        )}
        leftSection={<HighlightDots highlight={appearance.code.highlight} />}
      />
      {layout === "panel" && sample}
    </>
  );

  const region = (
    <>
      <ChoiceSegments
        label="Time"
        value={appearance.region.time}
        onChange={(time) => setRegion({ time })}
        resetTo={DEFAULTS.region.time}
        options={TIME_OPTIONS}
      />
      <ChoiceSegments
        label="Date"
        value={appearance.region.date}
        onChange={(date) => setRegion({ date })}
        resetTo={DEFAULTS.region.date}
        options={DATE_OPTIONS}
      />
      <ChoiceSegments
        label="Numbers"
        value={appearance.region.numbers}
        onChange={(numbers) => setRegion({ numbers })}
        resetTo={DEFAULTS.region.numbers}
        options={NUMBER_OPTIONS.map((option) => ({
          ...option,
          labelStyle: { fontVariantNumeric: "tabular-nums" },
        }))}
      />
      <ChoiceSegments
        label="Week"
        value={appearance.region.week}
        onChange={(week) => setRegion({ week })}
        resetTo={DEFAULTS.region.week}
        options={WEEK_OPTIONS}
      />
    </>
  );

  const access = (
    <>
      <ChoiceSegments
        label="Text size"
        value={appearance.access.text}
        onChange={(text) => setAccess({ text })}
        resetTo={DEFAULTS.access.text}
        options={TEXT_OPTIONS.map((option) => ({
          ...option,
          labelStyle: { fontSize: 12 + TEXT_STEP[option.value] * 2, lineHeight: "18px" },
        }))}
      />
      <ChoiceSegments
        label="Density"
        value={appearance.access.density}
        onChange={(density) => setAccess({ density })}
        resetTo={DEFAULTS.access.density}
        options={DENSITY_OPTIONS.map((option) => ({
          ...option,
          sample: <DensityGlyph density={option.value} />,
        }))}
      />
      <ChoiceSegments
        label="Motion"
        value={appearance.access.motion}
        onChange={(motion) => setAccess({ motion })}
        resetTo={DEFAULTS.access.motion}
        options={MOTION_OPTIONS}
      />
      <ChoiceSegments
        label="Contrast"
        value={appearance.access.contrast}
        onChange={(contrast) => setAccess({ contrast })}
        resetTo={DEFAULTS.access.contrast}
        stacked
        options={CONTRAST_OPTIONS.map((option) => ({
          ...option,
          sample: base && <ContrastSample base={base} higher={option.value === "higher"} />,
        }))}
      />
      <ChoiceSegments
        label="Status colors"
        value={appearance.access.status}
        onChange={(status) => setAccess({ status })}
        resetTo={DEFAULTS.access.status}
        options={STATUS_COLOR_OPTIONS.map((option) => ({
          ...option,
          sample: (
            <Group gap={3} wrap="nowrap" aria-hidden>
              {STATUS_SAMPLES.map((each) => (
                <StatusDot
                  key={each.state}
                  state={each.state}
                  color={option.value === "safe" ? each.safe : undefined}
                />
              ))}
            </Group>
          ),
        }))}
      />
    </>
  );

  if (layout === "panel") {
    return (
      <OverlaySections>
        <OverlaySection title="Colors" icon={SwatchesIcon}>
          {colors}
        </OverlaySection>
        <OverlaySection title="Code" icon={CodeIcon}>
          {code}
        </OverlaySection>
        <OverlaySection title="Region" icon={GlobeIcon}>
          {region}
        </OverlaySection>
        <OverlaySection title="Accessibility" icon={PersonArmsSpreadIcon}>
          {access}
        </OverlaySection>
      </OverlaySections>
    );
  }
  return (
    <Sections>
      <Section title="Colors" icon={SwatchesIcon}>
        {colors}
      </Section>
      <SideColumnLayout
        placement="end"
        sideWidth={360}
        gap={32}
        sideHeading={
          <Text fz="xs" fw={600} c="dimmed">
            Preview
          </Text>
        }
        side={
          <Stack gap={10}>
            <AppearancePreviewCard appearance={appearance} />
            {sample}
          </Stack>
        }
      >
        <Sections>
          <Section title="Code" icon={CodeIcon}>
            {code}
          </Section>
          <Section title="Region" icon={GlobeIcon}>
            {region}
          </Section>
          <Section title="Accessibility" icon={PersonArmsSpreadIcon}>
            {access}
          </Section>
        </Sections>
      </SideColumnLayout>
    </Sections>
  );
}

/** A base drawn as a small page in its colors, with its accent as a dot. */
function BasePreview({ base }: { base: ThemeBase }) {
  const n = pageNeutrals(base);
  const BaseIcon =
    base.id === "custom" ? EyedropperIcon : base.id === "company" ? BuildingsIcon : null;
  return (
    <div
      aria-hidden
      style={{
        position: "relative",
        height: 40,
        borderRadius: "calc(var(--mantine-radius-md) - 2px)",
        overflow: "hidden",
        background: n.page,
        boxShadow: `inset 0 0 0 1px ${n.line}`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: "10px 0 0 14px",
          background: n.panel,
          borderTopLeftRadius: "calc(var(--mantine-radius-sm) + 1px)",
          boxShadow: `inset 0 0 0 1px ${n.line}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 22,
          top: 18,
          width: "40%",
          height: 4,
          borderRadius: 999,
          cornerShape: "round",
          background: n.faint,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 6,
          bottom: 6,
          width: 10,
          height: 10,
          borderRadius: 999,
          cornerShape: "round",
          background: pageAccentFill(base),
        }}
      />
      {BaseIcon && (
        <BaseIcon size={11} color={n.muted} style={{ position: "absolute", left: 3, top: 3 }} />
      )}
    </div>
  );
}

/** Three of a highlighting's colors: keyword, string, and function. */
function HighlightDots({ highlight }: { highlight: CodeHighlightId }) {
  const colors = highlightSample(highlight);
  return (
    <Group gap={3} wrap="nowrap" aria-hidden>
      {(["keyword", "string", "fn"] as const).map((token) => (
        <span
          key={token}
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            cornerShape: "round",
            background: colors[token],
          }}
        />
      ))}
    </Group>
  );
}

/** Three rows at a density's spacing. */
function DensityGlyph({ density }: { density: AccessAppearance["density"] }) {
  return (
    <Stack gap={density === "compact" ? 1.5 : 3.5} aria-hidden style={{ width: 12 }}>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          style={{ height: 2, borderRadius: 999, cornerShape: "round", background: "currentColor" }}
        />
      ))}
    </Stack>
  );
}

/** Muted text and a button on a panel, in the base at a contrast: what Contrast changes. */
function ContrastSample({ base, higher }: { base: ThemeBase; higher: boolean }) {
  const n = pageNeutrals(
    higher
      ? { light: higherContrast(base.light, "light"), dark: higherContrast(base.dark, "dark") }
      : base,
  );
  return (
    <span
      aria-hidden
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 4px 4px 7px",
        borderRadius: "calc(var(--mantine-radius-sm) + 1px)",
        background: n.panel,
        boxShadow: `inset 0 0 0 1px ${n.line}`,
        fontSize: 11,
        lineHeight: "14px",
      }}
    >
      <span style={{ color: n.muted }}>Edited today</span>
      <span
        style={{
          padding: "1px 6px",
          borderRadius: "calc(var(--mantine-radius-xs) + 2px)",
          color: n.text,
          fontWeight: 500,
          boxShadow: `inset 0 0 0 1px ${n.lineStrong}`,
        }}
      >
        Edit
      </span>
    </span>
  );
}
