import { TAG_COLORS } from "@graffiti/shared/tags/colors.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EditableDescription } from "@graffiti/ui/editing/EditableDescription";
import { EditableVendor } from "@graffiti/ui/editing/EditableVendor";
import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { CategoryDialog } from "@graffiti/ui/files/CategoryDialog";
import { FileDetailsWaiting } from "@graffiti/ui/files/FileDetailsWaiting";
import { FileProjectLine } from "@graffiti/ui/files/FileProjectLine";
import { FileTagRow } from "@graffiti/ui/files/FileTagRow";
import { FileTile, FileTileImage, FileTiles } from "@graffiti/ui/files/FileTile";
import { MoreTags, SuggestedTag, TagChip } from "@graffiti/ui/files/TagChip";
import type { NamedTag } from "@graffiti/ui/files/TagChip";
import { TakePhotoButton } from "@graffiti/ui/files/TakePhotoButton";
import { TileTags } from "@graffiti/ui/files/TileTags";
import { TurnableSheet, turnClockwise } from "@graffiti/ui/files/TurnableSheet";
import type { QuarterTurn } from "@graffiti/ui/files/TurnableSheet";
import { UploadByEmailButton } from "@graffiti/ui/files/UploadByEmailButton";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import {
  SidePanel,
  SidePanelContent,
  SidePanelForm,
  SidePanelReader,
  SidePanelSubmit,
  SidePanelTop,
} from "@graffiti/ui/SidePanel";
import { ActionIcon, Avatar, Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { CheckIcon, DotsThreeVerticalIcon, LockSimpleIcon, UsersIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { FILES_EMAIL } from "../../estate/settings/files-email";
import {
  addCategory,
  changeCategory,
  ESTATE_CATEGORIES,
} from "../../sketches/files/parts/estate-categories";
import { getPdfPath } from "../../sketches/files/parts/filed-contracts";
import { PdfPage } from "../../sketches/files/parts/pdf-page";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

export function Files() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Files"
        description="A file as its first page, wherever files are picked out by eye."
      />
      <Entry
        name="UploadFilesButton"
        from="@graffiti/ui/files/UploadFilesButton"
        purpose="Picks PDFs and photos to upload, by a click or with C, which its tip shows. On a phone it’s an icon."
      >
        <UploadFilesButton onUpload={() => {}} />
      </Entry>
      <Entry
        name="UploadByEmailButton"
        from="@graffiti/ui/files/UploadByEmailButton"
        purpose="Copies the address to forward files to, and says what to do with it in a box that closes by itself. The box waits while it’s pointed at, and stays when the browser refuses the copy."
      >
        <UploadByEmailButton address={FILES_EMAIL} />
      </Entry>
      <Entry
        name="TakePhotoButton"
        from="@graffiti/ui/files/TakePhotoButton"
        purpose="Opens the camera on a phone or tablet, and names the photo by when it was taken. A computer shows nothing."
      >
        <TakePhotoButton onTake={() => {}} />
      </Entry>

      <Entry
        name="FileTile"
        from="@graffiti/ui/files/FileTile"
        purpose="A file as its name, its first page and one thing about it, with how its signatures stand on the corner of the page. On a phone, `isRowOnPhone` puts one in a row, its page beside its name. All of it opens the file, and its menu shows when it’s pointed at. It can also say its tag. Rest the pointer on one or press it, and it says so, for what it opens to start loading. Lay them out in FileTiles, which draws a long list as it’s scrolled to: a tile further down is only its name until then."
      >
        <Stack gap="lg">
          <Variant label="For a page of files, with their tags">
            <TilesDemo />
          </Variant>
          <Variant label="FileTileImage shows a skeleton while the photo loads">
            <FileTiles>
              <FileTile
                name="Leak at basement 2"
                picture={<FileTileImage src={PHOTO} isPhoto />}
                category="Repairs"
                about={
                  <Text size="xs" c="dimmed">
                    Added Dec 25, 2026
                  </Text>
                }
                onOpen={() => {}}
              />
            </FileTiles>
          </Variant>
          <Variant label="For something that isn’t a file, with what stands for it in the middle">
            <FileTiles>
              <FileTile
                name="Lift maintenance"
                preview={<Avatar name="Upward Lifts" color="initials" size={28} />}
                category="2 of 4 have bid"
                categoryIcon={UsersIcon}
                about={
                  <Badge tone="info" size="xs">
                    Accepting
                  </Badge>
                }
                onOpen={() => {}}
              />
            </FileTiles>
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="SidePanel"
        from="@graffiti/ui/SidePanel"
        purpose="What’s open from a page of tiles, beside them or over the whole window. A click outside or Esc closes it unless a dialog or feedback panel is open above it. `SidePanelTop` holds tabs and tags, and `SidePanelReader` a document under its bar: on a phone all of that moves up as the document is scrolled down, and comes back as it’s scrolled up. For a form it dims the page, and once something is typed a click outside no longer closes it, nor does Esc unless closesOnEscape is set, for a form that keeps what was typed: `SidePanelForm` scrolls the fields over an `OverlayFooter`. Press Ctrl+Enter or ⌘+Enter in a field to submit."
      >
        <PanelDemo />
      </Entry>
      <Entry
        name="TurnableSheet"
        from="@graffiti/ui/files/TurnableSheet"
        purpose="A page or photo being read, with a button that turns it a quarter clockwise. It keeps its width, and what’s drawn over it turns with it. The button stays in sight while any of the sheet is. Whoever shows it keeps the turn, and nothing is saved."
      >
        <TurnableSheetDemo />
      </Entry>
      <Entry
        name="FileDetailsWaiting"
        from="@graffiti/ui/files/FileDetailsWaiting"
        purpose="In place of a file’s details, on the Details tab of its panel, when they load after it opens."
      >
        <Stack gap="lg" maw={420}>
          <Variant label="While they load">
            <FileDetailsWaiting hasFailed={false} onRetry={() => {}} />
          </Variant>
          <Variant label="When they didn’t">
            <FileDetailsWaiting hasFailed onRetry={() => {}} />
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="TagChip"
        from="@graffiti/ui/files/TagChip"
        purpose="A tag in its own color, never orange or red, which say something about a file’s signatures. SuggestedTag is one the AI isn’t sure of, and MoreTags counts the ones that don’t fit. A name with no color is gray."
      >
        <Stack gap="lg">
          <Variant label="Every color a tag can have">
            <Group gap={6}>
              {TAG_COLORS.map((color) => (
                <TagChip key={color} name={color} color={color} />
              ))}
            </Group>
          </Variant>
          <Variant label="To take off, suggested, and small for a tile">
            <Group gap={6}>
              <TagChip name="Lifts" color="blue" onRemove={() => {}} />
              <SuggestedTag
                name="Insurance"
                color="teal"
                answer={{ onAccept: () => {}, onDismiss: () => {} }}
              />
              <TagChip name="Lifts" color="blue" size="xs" />
              <SuggestedTag name="Insurance" color="teal" size="xs" />
              <MoreTags names={["Finance", "Meeting"]} />
            </Group>
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="FileProjectLine"
        from="@graffiti/ui/files/FileProjectLine"
        purpose="Over an open file’s tags: the project it’s in and the issue that puts it there, each to open."
      >
        <FileProjectLine
          project={{ name: "Repairs and repainting 2027", href: "/tools/issues/project" }}
          issue={{ number: 52, title: "Weekly updates on the repainting", href: "/tools/issues" }}
        />
      </Entry>
      <Entry
        name="FileTagRow"
        from="@graffiti/ui/files/FileTagRow"
        purpose="An open file’s tags, to take off, add and undo, to create by typing a name, and to accept or dismiss what the AI suggests. Without `edit` they’re only read. FileTagRowWaiting holds its place while they load."
      >
        <TagRowDemo />
      </Entry>
      <Entry
        name="CategoryDialog"
        from="@graffiti/ui/files/CategoryDialog"
        purpose="Changes one tag: its name, color, aliases and what belongs in it."
      >
        <CategoryDemo />
      </Entry>
      <Entry
        name="EditableDescription"
        from="@graffiti/ui/editing/EditableDescription"
        purpose="Text that opens for typing where it is, with a click. Leaving it saves, and Esc puts it back. EditableVendor is the same for a vendor’s name, and is given the names to pick from once it’s open."
      >
        <EditingDemo />
      </Entry>
      <Entry
        name="CategoriesSection"
        from="@graffiti/ui/files/CategoriesSection"
        purpose="Add tags by name, and edit them and their content-based filing rules. Each tag saves separately. Rename Cleaning or Finance, and the old name stays as an alias, because the AI still suggests it."
      >
        <TagsDemo />
      </Entry>
    </Stack>
  );
}

function TilesDemo() {
  const [loading, setLoading] = useState<string | null>(null);

  return (
    <Stack gap="xs">
      <FileTiles isRowOnPhone>
        {FILES.map(({ name, sample, status, isLocked, tags, suggested }) => (
          <FileTile
            key={name}
            name={name}
            picture={sample && drawPage(sample)}
            preview={isLocked && <LockSimpleIcon size={24} color="var(--mantine-color-dimmed)" />}
            status={status}
            isStatusOnly={isLocked}
            about={<TileTags tags={tags} suggested={suggested} />}
            onAboutToOpen={() => setLoading(name)}
            onOpen={() => {}}
            menu={
              <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`More for ${name}`}>
                <DotsThreeVerticalIcon size={18} weight="bold" />
              </ActionIcon>
            }
          />
        ))}
      </FileTiles>
      <Text size="xs" c="dimmed">
        {loading === null ? "Rest the pointer on a file" : `Starts loading: ${loading}`}
      </Text>
    </Stack>
  );
}

function PanelDemo() {
  const [opened, setOpened] = useState<"beside" | "document" | "form" | null>(null);
  const onClose = () => setOpened(null);

  return (
    <Group>
      <Button variant="default" onClick={() => setOpened("beside")}>
        Beside the page
      </Button>
      <Button variant="default" onClick={() => setOpened("document")}>
        With a document
      </Button>
      <Button variant="default" onClick={() => setOpened("form")}>
        For a form
      </Button>
      {opened && (
        <SidePanel
          title={opened === "form" ? "New tender" : "Lift maintenance"}
          description={opened === "form" ? undefined : "Up Example"}
          stepsThrough={opened === "form" ? undefined : "file"}
          isModal={opened === "form"}
          onClose={onClose}
        >
          {opened === "form" ? (
            <SidePanelForm
              onSubmit={onClose}
              footer={
                <OverlayFooter>
                  <Button variant="default" onClick={onClose}>
                    Cancel
                  </Button>
                  <SidePanelSubmit>Review tender</SidePanelSubmit>
                </OverlayFooter>
              }
            >
              <FormSection>
                <TextInput label="Title" required />
              </FormSection>
            </SidePanelForm>
          ) : opened === "document" ? (
            <>
              <SidePanelTop>
                <Text mx="md" mb="sm" size="sm">
                  Tabs and tags go here
                </Text>
              </SidePanelTop>
              <SidePanelReader bar={<Text size="xs">Its controls</Text>}>
                <Stack>
                  {Array.from({ length: 3 }, (_, index) => (
                    <PdfPage key={index} path={getPdfPath({ id: "lifts" })} pageNumber={1} />
                  ))}
                </Stack>
              </SidePanelReader>
            </>
          ) : (
            <SidePanelContent>
              <Text size="sm">What it’s about goes here, and scrolls when it’s long.</Text>
            </SidePanelContent>
          )}
        </SidePanel>
      )}
    </Group>
  );
}

function TurnableSheetDemo() {
  const [turn, setTurn] = useState<QuarterTurn>(0);

  return (
    <TurnableSheet
      name="page 1"
      turn={turn}
      onTurn={() => setTurn(turnClockwise(turn))}
      ratio={595 / 842}
      width={280}
    >
      <PdfPage path={getPdfPath({ id: "lifts" })} pageNumber={1} />
    </TurnableSheet>
  );
}

function TagRowDemo() {
  const [tags, setTags] = useState(ESTATE_CATEGORIES);
  const [state, setState] = useState({ current: ["Finance"], suggested: ["Insurance"] });
  const [previous, setPrevious] = useState(state);

  const namesOf = (ids: ReadonlyArray<string>) =>
    tags.filter(({ id }) => ids.includes(id)).map(({ name }) => name);

  return (
    <Stack gap="lg">
      <Variant label="For someone who can change them">
        <FileTagRow
          categories={tags}
          current={state.current}
          suggested={state.suggested}
          edit={{
            onCreate: async (name) => setTags(addCategory(tags, name)),
            onSave: async ({ add, remove, undoToken }) => {
              const added = namesOf(add);
              const changed = [...added, ...namesOf(remove)];

              setPrevious(state);
              setState(
                undoToken
                  ? previous
                  : {
                      current: [
                        ...state.current.filter((name) => !changed.includes(name)),
                        ...added,
                      ],
                      suggested: state.suggested.filter((name) => !changed.includes(name)),
                    },
              );
            },
          }}
        />
      </Variant>
      <Variant label="To read only, and with none">
        <Stack gap="xs">
          <FileTagRow categories={tags} current={["Lifts"]} suggested={["Finance"]} />
          <FileTagRow categories={tags} current={[]} suggested={[]} />
        </Stack>
      </Variant>
    </Stack>
  );
}

function CategoryDemo() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button variant="default" onClick={() => setIsOpen(true)}>
        One tag
      </Button>
      {isOpen && (
        <CategoryDialog
          category={ESTATE_CATEGORIES[0]}
          onSave={saveNothing}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

function EditingDemo() {
  const [description, setDescription] = useState("Annual lift servicing agreement");
  const [vendor, setVendor] = useState("Upward Lifts");

  return (
    <Stack gap="xs" maw={420} align="flex-start">
      <EditableDescription
        value={description}
        maxLength={2000}
        onSave={async (next) => {
          setDescription(next);

          return true;
        }}
      />
      <EditableVendor
        value={vendor}
        onSave={async (next) => {
          setVendor(next);

          return true;
        }}
      >
        {(field) => field(["Upward Lifts", "Drippy Demo Painters"])}
      </EditableVendor>
    </Stack>
  );
}

const saveNothing = async () => {};

const drawPage = (sample: string) => (
  <PdfPage path={getPdfPath({ id: sample })} pageNumber={1} pixelsPerPoint={1} />
);

type DemoFile = {
  name: string;
  sample: string | null;
  status?: ReactNode;
  isLocked?: boolean;
  tags: ReadonlyArray<NamedTag>;
  suggested?: ReadonlyArray<NamedTag>;
};

const FILES: ReadonlyArray<DemoFile> = [
  {
    name: "Lift maintenance",
    sample: "lifts",
    status: (
      <Badge tone="positive" size="xs" icon={<CheckIcon size={12} weight="bold" />}>
        Signed
      </Badge>
    ),
    tags: [{ name: "Lifts", color: "plum" }],
  },
  {
    name: "Repainting, Blocks A and B",
    sample: "roof",
    status: (
      <Badge tone="info" size="xs">
        1 of 2 signed
      </Badge>
    ),
    tags: [
      { name: "Building repairs", color: "violet" },
      { name: "Managing agent", color: "indigo" },
    ],
    suggested: [{ name: "Finance", color: "green" }],
  },
  {
    name: "Bank statement, November",
    sample: null,
    tags: [],
  },
  {
    name: "Drippy Demo Painters - Repainting of the lobby and the stairwells",
    sample: null,
    isLocked: true,
    status: (
      <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
        Opens Jan 27
      </Badge>
    ),
    tags: [],
  },
];

/** Taller than wide, as a phone takes one, with what it is of in the middle. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#b9b4a6"/><circle cx="150" cy="200" r="36" fill="#6b5f48"/></svg>',
)}`;

const TagsDemo = () => {
  const [categories, setCategories] = useState(() => ESTATE_CATEGORIES.slice(0, 3));

  return (
    <CategoriesSection
      overview={{
        usage: ESTATE_CATEGORIES.map(({ id }, i) => ({ id, total: i + 1 })),
        reviewed: 10,
        compared: 6,
        agreed: 5,
      }}
      proposals={[
        {
          categoryId: "finance",
          name: "Finance",
          token: "demo",
          pattern: "A statement of supplier payments",
          count: 5,
          total: 5,
          reviewers: 2,
          files: ["Statement.pdf"],
        },
      ]}
      onReview={saveNothing}
      onMerge={async () => null}
      onRestore={async ({ id, aliases }) => {
        setCategories((every) => every.map((tag) => (tag.id === id ? { ...tag, aliases } : tag)));
        return null;
      }}
      categories={categories}
      onCreate={async (name) => setCategories((every) => addCategory(every, name))}
      onUpdate={async (id, draft) => {
        setCategories((every) => changeCategory(every, id, draft));
        return null;
      }}
    />
  );
};
