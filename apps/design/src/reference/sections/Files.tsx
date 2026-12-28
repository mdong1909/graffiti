import { Badge } from "@graffiti/ui/Badge";
import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { CategoryDialog } from "@graffiti/ui/files/CategoryDialog";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { FileDetailsWaiting } from "@graffiti/ui/files/FileDetailsWaiting";
import { FileTile, FileTileImage, FileTiles } from "@graffiti/ui/files/FileTile";
import { InlineFileTags } from "@graffiti/ui/files/InlineFileTags";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import {
  SidePanel,
  SidePanelContent,
  SidePanelForm,
  SidePanelSubmit,
} from "@graffiti/ui/SidePanel";
import { ActionIcon, Avatar, Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { CheckIcon, DotsThreeVerticalIcon, LockSimpleIcon, UsersIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { changeCategory, ESTATE_CATEGORIES } from "../../sketches/files/parts/estate-categories";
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
        name="FileTile"
        from="@graffiti/ui/files/FileTile"
        purpose="A file as its name, its first page and one thing about it. All of it opens the file, and its menu shows when it’s pointed at. It can also say its tag. Rest the pointer on one or press it, and it says so, for what it opens to start loading. Lay them out in FileTiles, which draws a long list as it’s scrolled to: a tile further down is only its name until then."
      >
        <Stack gap="lg">
          <Variant label="For a page of files, with their descriptions">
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
        purpose="What’s open from a page of tiles, beside them or over the whole window. A click outside or Esc closes it unless a dialog or feedback panel is open above it. For a form it dims the page, and once something is typed a click outside no longer closes it, nor does Esc unless closesOnEscape is set, for a form that keeps what was typed: `SidePanelForm` scrolls the fields over an `OverlayFooter`. Press Ctrl+Enter or ⌘+Enter in a field to submit."
      >
        <PanelDemo />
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
        name="FileCategoriesDialog"
        from="@graffiti/ui/files/FileCategoriesDialog"
        purpose="Picks what one file is about, and adds a tag when none fits. Only explicit corrections become feedback. Escape dismisses the picker before the file panel. Both it and CategoriesSection open CategoryDialog for one."
      >
        <CategoriesDemo />
      </Entry>
      <Entry
        name="CategoriesSection"
        from="@graffiti/ui/files/CategoriesSection"
        purpose="Edit tags and content-based filing rules for this estate. Each tag saves separately. Rename Cleaning or Finance, and the old name stays as an alias, because the AI still suggests it."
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
      <FileTiles>
        {FILES.map(({ name, sample, category, about }) => (
          <FileTile
            key={name}
            name={name}
            picture={sample && drawPage(sample)}
            about={about}
            category={category}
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
  const [opened, setOpened] = useState<"beside" | "form" | null>(null);
  const onClose = () => setOpened(null);

  return (
    <Group>
      <Button variant="default" onClick={() => setOpened("beside")}>
        Beside the page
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

function CategoriesDemo() {
  const [tags, setTags] = useState(ESTATE_CATEGORIES);
  const [state, setState] = useState({ current: ["Finance"], suggested: ["Insurance"] });
  const [previous, setPrevious] = useState(state);

  const [opened, setOpened] = useState<"file" | "several" | "one" | null>(null);
  const onClose = () => setOpened(null);

  return (
    <Group>
      <InlineFileTags
        categories={tags}
        current={state.current}
        suggested={state.suggested}
        onCreate={async (draft) => {
          setTags([...tags, { ...draft, id: crypto.randomUUID() }]);
        }}
        onSave={async ({ add, remove, undoToken }) => {
          setPrevious(state);
          setState(
            undoToken
              ? previous
              : {
                  current: tags
                    .filter(
                      (t) =>
                        add.includes(t.id) ||
                        (state.current.includes(t.name) && !remove.includes(t.id)),
                    )
                    .map((t) => t.name),
                  suggested: tags
                    .filter(
                      (t) =>
                        state.suggested.includes(t.name) &&
                        !add.includes(t.id) &&
                        !remove.includes(t.id),
                    )
                    .map((t) => t.name),
                },
          );
        }}
      />
      <Button variant="default" onClick={() => setOpened("file")}>
        A file’s tags
      </Button>
      <Button variant="default" onClick={() => setOpened("several")}>
        Several tags, one with paused rules
      </Button>
      <Button variant="default" onClick={() => setOpened("one")}>
        One tag
      </Button>
      {(opened === "file" || opened === "several") && (
        <FileCategoriesDialog
          fileName="Lift maintenance"
          description="Annual lift servicing agreement"
          categories={
            opened === "several"
              ? ESTATE_CATEGORIES.map((tag) =>
                  tag.name === "Insurance" ? { ...tag, rulesEnabled: false } : tag,
                )
              : ESTATE_CATEGORIES
          }
          current={opened === "several" ? ["Finance", "Insurance", "Lifts"] : ["Lifts"]}
          unsure={["Building repairs"]}
          onSave={saveNothing}
          onCreate={saveNothing}
          onClose={onClose}
        />
      )}
      {opened === "one" && (
        <CategoryDialog category={ESTATE_CATEGORIES[0]} onSave={saveNothing} onClose={onClose} />
      )}
    </Group>
  );
}

const saveNothing = async () => {};

const drawPage = (sample: string) => (
  <PdfPage path={getPdfPath({ id: sample })} pageNumber={1} pixelsPerPoint={1} />
);

const FILES = [
  {
    name: "Lift maintenance",
    sample: "lifts",
    category: "Lifts",
    about: (
      <>
        <Group flex="none">
          <Badge tone="positive" size="xs" icon={<CheckIcon size={12} weight="bold" />}>
            Signed
          </Badge>
        </Group>
        <Text size="xs" c="dimmed" truncate>
          Ends Jan 9, 2027
        </Text>
      </>
    ),
  },
  {
    name: "Repainting, Blocks A and B",
    sample: "roof",
    category: "Building repairs, Managing agent",
    about: (
      <Badge tone="info" size="xs">
        1 of 2 signed
      </Badge>
    ),
  },
  {
    name: "Bank statement, November",
    sample: null,
    category: "Finance",
    about: (
      <Text size="xs" c="dimmed">
        Added Dec 4, 2026
      </Text>
    ),
  },
  {
    name: "Minutes of the 14th annual general meeting, with the approved budget",
    sample: null,
    category: "Meetings, Finance, Managing agent",
    about: (
      <>
        <Group flex="none">
          <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
            Locked
          </Badge>
        </Group>
        <Text size="xs" c="dimmed" truncate>
          Opens Wednesday, Jan 27, 2027
        </Text>
      </>
    ),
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
      onCreate={saveNothing}
      onUpdate={async (id, draft) => {
        setCategories((every) => changeCategory(every, id, draft));
        return null;
      }}
    />
  );
};
