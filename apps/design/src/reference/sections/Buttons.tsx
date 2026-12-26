import { CopyButton } from "@graffiti/ui/CopyButton";
import { Disclosure } from "@graffiti/ui/Disclosure";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { MenuFileItem } from "@graffiti/ui/MenuFileItem";
import { TerminalCommand } from "@graffiti/ui/TerminalCommand";
import {
  Accordion,
  ActionIcon,
  Box,
  Button,
  CloseButton,
  Code,
  FileButton,
  Group,
  Menu,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import {
  CaretDownIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FolderSimpleIcon,
  LinkSimpleIcon,
  PencilSimpleIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { Fragment } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** The variants a button comes in, each shown in every state. */
const BUTTON_VARIANTS = ["filled", "default", "light", "outline", "subtle"] as const;

/** The states shown side by side, as `data-graffiti-state` names them (rest and disabled need none). */
const BUTTON_STATES = [
  { label: "Rest", state: undefined },
  { label: "Hover", state: "hover" },
  { label: "Pressed", state: "press" },
  { label: "Focus", state: "focus" },
] as const;

/** Controls that do something on the page: buttons, icon buttons, menus, and toggles that open more. */
export function Buttons() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Buttons"
        description="Controls that do something on the page."
        entries={[
          "Button",
          "Button with an icon",
          "Button states",
          "ActionIcon",
          "CopyButton",
          "TerminalCommand",
          "Disclosure",
          "FileButton",
          "Menu",
          "Accordion",
        ]}
      />

      <Entry
        name="Button"
        from="@mantine/core"
        purpose="Filled for the one main action in a view, default beside it, subtle or light for quieter ones. The theme makes ink the default color."
        props={[
          ["variant", "filled, default, subtle, or light"],
          ["size", "xs, sm, or compact-sm"],
          ["color", "red, only to delete"],
          ["loading", "from usePendingAction’s pending"],
        ]}
        insteadOf="UnstyledButton or a raw button with CSS of its own"
      >
        <Variant label="Main action beside a second">
          <Group gap="xs">
            <Button>Save</Button>
            <Button variant="default">Cancel</Button>
          </Group>
        </Variant>
        <Variant label="Quiet">
          <Group gap="xs">
            <Button variant="subtle">View all</Button>
            <Button variant="light">Connect</Button>
          </Group>
        </Variant>
        <Variant label="Destructive">
          <Button color="red">Delete page</Button>
        </Variant>
        <Variant label="Compact, in a row">
          <Button size="compact-sm" variant="light">
            Connect
          </Button>
        </Variant>
        <Variant label="Pending">
          <Button loading>Save</Button>
        </Variant>
        <Variant label="Disabled">
          <Group gap="xs">
            <Button disabled>Save</Button>
            <Button variant="default" disabled>
              Cancel
            </Button>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="Button with an icon"
        from="@mantine/core"
        purpose="An icon beside the words, when it makes the action quicker to spot. It goes in leftSection, or rightSection for a caret that says more opens, and the button spaces it."
        props={[
          ["leftSection", "the icon, 16px, or 14px in a small button"],
          ["rightSection", "a caret, 14px"],
        ]}
        insteadOf="an icon among the button’s children with a margin of its own"
      >
        <Variant label="Main action">
          <Group gap="xs">
            <Button leftSection={<PencilSimpleIcon size={16} />}>Edit</Button>
            <Button leftSection={<DownloadSimpleIcon size={16} />}>Download</Button>
          </Group>
        </Variant>
        <Variant label="Beside a main action">
          <Button variant="default" leftSection={<UploadSimpleIcon size={16} />}>
            Upload
          </Button>
        </Variant>
        <Variant label="Quiet">
          <Group gap="xs">
            <Button variant="subtle" leftSection={<LinkSimpleIcon size={16} />}>
              Copy link
            </Button>
            <Button variant="light" leftSection={<FolderSimpleIcon size={16} />}>
              Move
            </Button>
          </Group>
        </Variant>
        <Variant label="Destructive">
          <Button color="red" leftSection={<TrashIcon size={16} />}>
            Delete page
          </Button>
        </Variant>
        <Variant label="Small">
          <Group gap="xs">
            <Button size="xs" leftSection={<PencilSimpleIcon size={14} />}>
              Edit
            </Button>
            <Button size="compact-sm" variant="light" leftSection={<PencilSimpleIcon size={14} />}>
              Edit
            </Button>
          </Group>
        </Variant>
        <Variant label="Opens more">
          <Button variant="default" rightSection={<CaretDownIcon size={14} />}>
            Options
          </Button>
        </Variant>
        <Variant label="Pending">
          <Button loading leftSection={<DownloadSimpleIcon size={16} />}>
            Download
          </Button>
        </Variant>
        <Variant label="Disabled">
          <Button disabled leftSection={<DownloadSimpleIcon size={16} />}>
            Download
          </Button>
        </Variant>
      </Entry>

      <Entry
        name="Button states"
        from="@mantine/core"
        purpose="Every variant at rest, hovered, pressed, focused, and disabled. Hover lays the button’s own text color over it and pressing lays on more, so both read on every base, light and dark. data-graffiti-state shows one without the pointer, as here."
        props={[["data-graffiti-state", "hover, press, or focus, only on a reference page"]]}
        insteadOf="a hover color picked per button"
        wide
      >
        <Variant label="By variant">
          <SimpleGrid cols={6} spacing="xs" verticalSpacing="xs">
            <span />
            {BUTTON_STATES.map(({ label }) => (
              <Text key={label} size="xs" c="dimmed">
                {label}
              </Text>
            ))}
            <Text size="xs" c="dimmed">
              Disabled
            </Text>
            {BUTTON_VARIANTS.map((variant) => (
              <Fragment key={variant}>
                <Text size="xs" c="dimmed">
                  {variant}
                </Text>
                {BUTTON_STATES.map(({ label, state }) => (
                  <Button key={label} variant={variant} data-graffiti-state={state}>
                    Save
                  </Button>
                ))}
                <Button variant={variant} disabled>
                  Save
                </Button>
              </Fragment>
            ))}
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="ActionIcon"
        from="@mantine/core"
        purpose="An icon-only button. Always give it an aria-label, which its tooltip repeats. The theme makes it subtle and gray unless you say otherwise."
        props={[
          ["variant", "subtle, default, or light"],
          ["aria-label", "always"],
        ]}
        insteadOf="a Button with only an icon in it"
      >
        <Variant label="More actions, on a row">
          <ActionIcon aria-label="More actions">
            <DotsThreeIcon size={18} />
          </ActionIcon>
        </Variant>
        <Variant label="Beside a field">
          <ActionIcon variant="default" aria-label="Edit">
            <PencilSimpleIcon size={16} />
          </ActionIcon>
        </Variant>
        <Variant label="Close">
          <CloseButton aria-label="Close" />
        </Variant>
      </Entry>

      <Entry
        name="CopyButton"
        from="@graffiti/ui/CopyButton"
        purpose="Copies a value and says Copied, or why the browser refused."
        props={[
          ["label", "its tooltip, or its text with withText"],
          ["variant", "subtle or default"],
        ]}
        insteadOf="calling navigator.clipboard yourself, or Mantine’s CopyButton"
      >
        <Variant label="Icon">
          <CopyButton value="cfi graffiti person ~namey" label="Copy command" />
        </Variant>
        <Variant label="Icon, outlined">
          <CopyButton value="~/.config/example" label="Copy path" variant="default" />
        </Variant>
        <Variant label="With text">
          <CopyButton icon={LinkSimpleIcon} label="Copy link" value={() => window.location.href} />
          <CopyButton value=":example:" label="Copy name" withText />
        </Variant>
      </Entry>

      <Entry
        name="TerminalCommand"
        from="@graffiti/ui/TerminalCommand"
        purpose="A command to run in a terminal, copied whole. A long one scrolls."
        props={[["copies", "false for a command that doesn’t work yet"]]}
        insteadOf="a Code block with a copy button beside it"
      >
        <Variant label="One line">
          <Box w={340}>
            <TerminalCommand command="cfi graffiti search pillar --filter service:component:default/salt" />
          </Box>
        </Variant>
        <Variant label="Not ready to run">
          <Box w={240}>
            <TerminalCommand copies={false} command="cfi search rate limits" />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="Disclosure"
        from="@graffiti/ui/Disclosure"
        purpose="A quiet toggle with a caret that opens what’s under it."
        props={[["opened, onChange", "only when what opens is elsewhere, like a row’s detail"]]}
        insteadOf="an Accordion with one item, or a toggle built by hand"
      >
        <Variant label="Closed">
          <Disclosure label="3 environment variables" />
        </Variant>
        <Variant label="Open">
          <Disclosure label="3 environment variables" opened>
            <Stack gap={4} pt="xs">
              <Code>EXAMPLE_HOME=~/.example</Code>
              <Code>EXAMPLE_CACHE=~/.example/cache</Code>
            </Stack>
          </Disclosure>
        </Variant>
      </Entry>

      <Entry
        name="FileButton"
        from="@mantine/core"
        purpose="Opens the file picker from a button, for uploads that aren’t a form field."
        props={[["accept", "the types the upload takes"]]}
        insteadOf="a hidden input and a click handler"
      >
        <Variant label="Upload">
          <FileButton onChange={() => undefined} accept="image/png,image/jpeg">
            {(props) => (
              <Button {...props} variant="default" leftSection={<UploadSimpleIcon size={16} />}>
                Upload a photo
              </Button>
            )}
          </FileButton>
        </Variant>
      </Entry>

      <Entry
        name="Menu"
        from="@mantine/core"
        purpose="A list of actions behind a button. Items lead with a 14px icon and show a shortcut only when the key works there; anything destructive is red and last, after a divider. The theme drops the arrow. A ⋯ button on something a person acts on is ActionsButton instead, under Context menus."
        props={[
          ["leftSection", "a 14px Phosphor icon"],
          ["rightSection", "KeyCaps, only for a shortcut that works"],
          ["color", "red, for the last, destructive item"],
        ]}
        insteadOf="a Popover holding a list of buttons"
      >
        <Variant label="Behind a button">
          <Menu>
            <Menu.Target>
              <Button variant="default">Page actions</Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Example wiki page</Menu.Label>
              <Menu.Item
                leftSection={<LinkSimpleIcon size={14} />}
                rightSection={<KeyCaps keys={["mod", "C"]} />}
              >
                Copy link
              </Menu.Item>
              <Menu.Item leftSection={<PencilSimpleIcon size={14} />}>Rename</Menu.Item>
              <Menu.Item leftSection={<FolderSimpleIcon size={14} />}>Move…</Menu.Item>
              <Menu.Divider />
              <Menu.Item leftSection={<TrashIcon size={14} />} color="red">
                Delete…
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Variant>
      </Entry>

      <Entry
        name="MenuFileItem"
        from="@graffiti/ui/MenuFileItem"
        purpose="A menu item that opens the file picker, and hears which file was chosen though the menu has closed by then."
        props={[
          ["accept", "the types the upload takes"],
          ["onPick", "called with the file, never without one"],
          ["leftSection", "a 14px Phosphor icon"],
        ]}
        insteadOf="a FileButton in a menu, which closes before it hears of the file"
      >
        <Variant label="In a menu">
          <Menu>
            <Menu.Target>
              <Button variant="default">Change icon</Button>
            </Menu.Target>
            <Menu.Dropdown>
              <MenuFileItem
                accept="image/png,image/jpeg"
                leftSection={<UploadSimpleIcon size={14} />}
                onPick={() => undefined}
              >
                Upload icon
              </MenuFileItem>
              <Menu.Item leftSection={<TrashIcon size={14} />}>Use initials</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Variant>
      </Entry>

      <Entry
        name="Accordion"
        from="@mantine/core"
        purpose="Groups that collapse to one line each, for a long page of grouped rows like the Alerts overview. The theme puts a caret at the end that turns down as it opens."
        props={[
          ["variant", "separated"],
          ["multiple", "so each group opens on its own"],
        ]}
        insteadOf="a stack of Disclosures, or collapsible rows built by hand"
        wide
      >
        <Variant label="One group open">
          <Accordion multiple variant="separated" defaultValue={["firing"]}>
            <Accordion.Item value="firing">
              <Accordion.Control>Firing</Accordion.Control>
              <Accordion.Panel>
                <Text size="sm">FAKE-1234 Example alert on example.com</Text>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="silenced">
              <Accordion.Control>Silenced</Accordion.Control>
              <Accordion.Panel>
                <Text size="sm">FAKE-5678 Another example alert</Text>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Variant>
      </Entry>
    </Stack>
  );
}
