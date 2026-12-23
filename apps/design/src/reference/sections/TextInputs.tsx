import { ControlNote } from "@graffiti/ui/ControlNote";
import {
  Button,
  ColorInput,
  NumberInput,
  Stack,
  Switch,
  TagsInput,
  Textarea,
  TextInput,
} from "@mantine/core";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Fields people type into, and the note under a control that says what went wrong. */
export function TextInputs() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Text inputs"
        description="Fields people type into, and the note that says what went wrong."
        entries={["TextInput", "Textarea", "NumberInput", "TagsInput", "ColorInput", "ControlNote"]}
      />

      <Entry
        name="TextInput"
        from="@mantine/core"
        purpose="One line of text with its label above it. The theme keeps its description and error at 12px or more, and draws an error with a warning mark in readable red."
        props={[
          ["label", "always, or aria-label when a heading names it"],
          ["description", "plain help under the field"],
          ["error", "what’s wrong, in a sentence"],
          ["inputWrapperOrder", "label, input, description, to put help under the field"],
        ]}
        insteadOf="an input with a label and error laid out by hand"
      >
        <Variant label="With help under it">
          <TextInput
            label="Slack channel"
            placeholder="#example-incidents"
            description="Where incidents for this service are posted."
            inputWrapperOrder={["label", "input", "description"]}
          />
        </Variant>
        <Variant label="With an error">
          <TextInput
            label="Link"
            defaultValue="example.com/page"
            error="Links must start with https://."
          />
        </Variant>
        <Variant label="Disabled">
          <TextInput label="Owner" defaultValue="Namey McFakerson" disabled />
        </Variant>
      </Entry>

      <Entry
        name="Textarea"
        from="@mantine/core"
        purpose="Several lines of text, growing as they’re written."
        props={[
          ["autosize, minRows", "to grow from a few lines"],
          ["maxRows", "where it starts to scroll"],
        ]}
      >
        <Variant label="Growing as it fills">
          <Textarea label="Comment" placeholder="Add a comment" autosize minRows={3} maxRows={8} />
        </Variant>
      </Entry>

      <Entry
        name="NumberInput"
        from="@mantine/core"
        purpose="A whole number within limits, with steppers."
        props={[
          ["min, max", "the limits"],
          ["suffix", "the unit, when the label doesn’t say it"],
        ]}
      >
        <Variant label="With limits">
          <NumberInput label="Daily uploads" defaultValue={20} min={0} max={1000} />
        </Variant>
      </Entry>

      <Entry
        name="TagsInput"
        from="@mantine/core"
        purpose="A short list of words typed one at a time, each added with Enter, like an emoji’s aliases."
        props={[
          ["maxTags", "the most it takes"],
          ["description", "how to add one, and the limit"],
        ]}
        insteadOf="a comma-separated TextInput"
      >
        <Variant label="With two added">
          <TagsInput
            label="Aliases"
            description="Up to 5. Type one and press Enter to add it."
            inputWrapperOrder={["label", "input", "description"]}
            defaultValue={["example", "sample"]}
            maxTags={5}
            placeholder="alias-name"
          />
        </Variant>
      </Entry>

      <Entry
        name="ColorInput"
        from="@mantine/core"
        purpose="Any color as a hex code, with a picker, beside a row of preset swatches."
        props={[
          ["format", "hex"],
          ["size", "xs, under swatches"],
        ]}
      >
        <Variant label="A hex code">
          <ColorInput label="Profile color" format="hex" defaultValue="#8b5cf6" />
        </Variant>
      </Entry>

      <Entry
        name="ControlNote"
        from="@graffiti/ui/ControlNote"
        purpose="A note about one control, under it: why it failed, what it’s about to do, or how it works, with an action after the words when there is one. A field’s own error looks the same; plain help stays the field’s description. It renders nothing without a message, so place it unconditionally."
        props={[
          ["tone", "error (the default), warning, or info"],
          ["action", "Try again, or a link to where it’s fixed or explained"],
        ]}
        insteadOf="red text under a button, or a Notice about one control"
      >
        <Variant label="A failed save">
          <Stack gap={8} align="flex-start">
            <Button size="xs">Save changes</Button>
            <ControlNote action={{ label: "Try again", onClick: () => undefined }}>
              Couldn’t save. You don’t have permission to edit Example Team.
            </ControlNote>
          </Stack>
        </Variant>
        <Variant label="A warning before it runs">
          <Stack gap={8} align="flex-start">
            <Button size="xs">Post announcement</Button>
            <ControlNote tone="warning">This will notify 240 people.</ControlNote>
          </Stack>
        </Variant>
        <Variant label="Info, as a switch’s description">
          <Switch
            label="Show my working hours on my profile"
            defaultChecked
            description={
              <ControlNote tone="info" action={{ label: "Time zones", href: "/help" }}>
                People in other time zones see them in their own.
              </ControlNote>
            }
          />
        </Variant>
        <Variant label="A long error, the action on its own line">
          <Stack gap={8} align="flex-start">
            <Button size="xs" variant="default">
              Sync
            </Button>
            <ControlNote action={{ label: "Try again", onClick: () => undefined }}>
              {
                "Couldn’t sync with example.com.\nexample-sync: error: token rejected (invalid_grant)\nSign in to example.com again, then try again."
              }
            </ControlNote>
          </Stack>
        </Variant>
      </Entry>
    </Stack>
  );
}
