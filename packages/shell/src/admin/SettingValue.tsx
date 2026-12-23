import type { SettingUnit } from "@graffiti/shared/admin/define.ts";
import { amountText } from "@graffiti/shared/admin/scopes.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { Badge } from "@graffiti/ui/Badge";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text } from "@mantine/core";

import { useSettingsPanel } from "./context.ts";
import { editorKind, showValue } from "./edit.ts";
import type { EditorKind } from "./edit.ts";
import type { JsonValue } from "./types.ts";

/**
 * A setting's value, to be read at a glance: the app's own drawing when it has an editor with
 * one, else a number large, on or off with a dot, a list as chips, a structured value by its
 * names, and anything else as text. `isDefault` draws the default where resetting offers it,
 * with the editor's `Default` when it has one.
 */
export function SettingValue({
  settingKey,
  value,
  isDefault = false,
}: {
  settingKey: string;
  value: JsonValue;
  isDefault?: boolean | undefined;
}) {
  const { definitions, editors } = useSettingsPanel();
  const custom = editors?.[settingKey];
  const Custom = (isDefault ? custom?.Default : undefined) ?? custom?.Value;
  if (Custom) {
    return <Custom value={value} />;
  }
  const definition = definitions[settingKey];
  return (
    <PlainValue
      value={value}
      kind={definition ? editorKind(definition.schema) : "json"}
      unit={definition?.unit}
    />
  );
}

function PlainValue({
  value,
  kind,
  unit,
}: {
  value: JsonValue;
  kind: EditorKind;
  unit: SettingUnit | undefined;
}) {
  const { region } = useTimeClock();
  if (kind === "number" && typeof value === "number") {
    return (
      <Text span fz={26} fw={600} lh={1.1} style={{ fontVariantNumeric: "tabular-nums" }}>
        {amountText(numberFormats(region), unit, value)}
      </Text>
    );
  }
  if (kind === "boolean" && typeof value === "boolean") {
    return (
      <Group gap={8} wrap="nowrap">
        <StatusDot color={value ? "positive" : "gray"} size={9} />
        <Text span fz="lg" fw={600} lh={1.2}>
          {value ? "On" : "Off"}
        </Text>
      </Group>
    );
  }
  const items =
    kind === "list" && Array.isArray(value)
      ? value.filter((item) => typeof item === "string")
      : null;
  if (items && items.length > 0) {
    return (
      <Group gap={6}>
        {items.map((item) => (
          <Badge key={item} variant="outline">
            {item}
          </Badge>
        ))}
      </Group>
    );
  }
  if (kind === "json") {
    return <StructuredValue value={value} />;
  }
  return (
    <Text span fz="md" fw={600}>
      {showValue(value)}
    </Text>
  );
}

function isStringList(value: JsonValue): value is Array<string> {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * A structured value read rather than parsed: an object of lists as a labeled row of chips
 * each (a homepage layout's regions), an object of objects by its names (presets), and
 * anything else as clamped JSON.
 */
function StructuredValue({ value }: { value: JsonValue }) {
  const entries =
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value)
      : null;
  if (entries && entries.length > 0 && entries.every(([, item]) => isStringList(item))) {
    return (
      <Stack gap={6}>
        {entries.map(([name, items]) => (
          <Group key={name} gap={6} wrap="nowrap" align="start">
            <Text span size="xs" c="dimmed" fw={500} w={56} pt={2} style={{ flex: "none" }}>
              {name}
            </Text>
            <Group gap={4}>
              {isStringList(items) &&
                items.map((item) => (
                  <Badge key={item} variant="outline">
                    {item}
                  </Badge>
                ))}
            </Group>
          </Group>
        ))}
      </Stack>
    );
  }
  if (
    entries &&
    entries.length > 0 &&
    entries.every(([, item]) => item !== null && typeof item === "object" && !Array.isArray(item))
  ) {
    return (
      <Group gap={6}>
        {entries.map(([name]) => (
          <Badge key={name} variant="outline">
            {name}
          </Badge>
        ))}
      </Group>
    );
  }
  return (
    <Text span size="xs" ff="monospace" fw={400} lineClamp={3}>
      {showValue(value)}
    </Text>
  );
}
