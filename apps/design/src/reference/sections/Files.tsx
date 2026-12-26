import { Badge } from "@graffiti/ui/Badge";
import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { CategoryDialog } from "@graffiti/ui/files/CategoryDialog";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { ActionIcon, Avatar, Button, Group, Stack, Text } from "@mantine/core";
import { DotsThreeVerticalIcon, UsersIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ESTATE_CATEGORIES } from "../../sketches/files/parts/estate-categories";
import { getPdfPath } from "../../sketches/files/parts/filed-contracts";
import { PdfPage } from "../../sketches/files/parts/pdf-page";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

export function Files() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Files"
        description="A file as its first page, on home and wherever files are picked out by eye."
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
        purpose="A file as its name, its first page and one thing about it. All of it opens the file, and its menu shows when it’s pointed at. It can also say its category, and have a box to pick it with. Rest the pointer on one or press it, and it says so, for what it opens to start loading. Lay them out in FileTiles, which draws a long list as it’s scrolled to: a tile further down is only its name until then."
      >
        <Stack gap="lg">
          <Variant label="Short, for a page of files, with their categories">
            <TilesDemo size="short" />
          </Variant>
          <Variant label="Short, for a photo, which fills the space with its middle">
            <FileTiles>
              <FileTile
                name="Leak at basement 2"
                picture={<img src={PHOTO} alt="" data-photo />}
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
          <Variant label="Short, for something that isn’t a file, with what stands for it in the middle">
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
          <Variant label="Bare, for a few files that belong together, with a box to pick them">
            <TilesDemo size="bare" />
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="FilePile"
        from="@graffiti/ui/files/FilePiles"
        purpose="Files that need the same thing. A pile lays its files out below it, and a pile of one opens its file. Lay them out in FilePiles."
      >
        <PilesDemo />
      </Entry>
      <Entry
        name="SidePanel"
        from="@graffiti/ui/SidePanel"
        purpose="What’s open from a page of tiles, beside them or over the whole window. A click outside or Esc closes it. For a form it dims the page, and stays open once something is typed: `SidePanelForm` scrolls the fields over an `OverlayFooter`."
      >
        <PanelDemo />
      </Entry>
      <Entry
        name="FileCategoriesDialog"
        from="@graffiti/ui/files/FileCategoriesDialog"
        purpose="Picks what one file is about, and adds a category when none fits. Both it and CategoriesSection open CategoryDialog for one."
      >
        <CategoriesDemo />
      </Entry>
      <Entry
        name="CategoriesSection"
        from="@graffiti/ui/files/CategoriesSection"
        purpose="Every category, to add to or change, as a section of a settings page. Each saves on its own, apart from the page’s bar."
      >
        <CategoriesSection
          categories={ESTATE_CATEGORIES.slice(0, 3)}
          onCreate={saveNothing}
          onUpdate={saveNothing}
        />
      </Entry>
    </Stack>
  );
}

function TilesDemo({ size }: { size: "short" | "bare" }) {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [loading, setLoading] = useState<string | null>(null);

  return (
    <Stack gap="xs">
      <FileTiles size={size}>
        {FILES.map(({ name, sample, category, about }) => (
          <FileTile
            key={name}
            name={name}
            picture={sample && drawPage(sample)}
            about={about}
            size={size}
            category={size === "short" ? category : undefined}
            selection={
              size === "bare"
                ? {
                    isSelected: picked.includes(name),
                    isSelecting: picked.length > 0,
                    onChange: (isPicked) =>
                      setPicked((names) =>
                        isPicked ? [...names, name] : names.filter((n) => n !== name),
                      ),
                  }
                : undefined
            }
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

function PilesDemo() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <FilePiles>
      <FilePile
        title="To sign"
        about="3 files"
        pictures={["guards", "lifts", "roof"].map(drawPage)}
        isOpen={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      />
      <FilePile
        title="Refused"
        about="Repainting, Blocks A and B"
        pictures={[drawPage("roof")]}
        onClick={() => {}}
      />
      <FilePile title="Drafts" about="Gate repair" pictures={[null]} onClick={() => {}} />
    </FilePiles>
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
          <SidePanelContent>
            <Text size="sm">What it’s about goes here, and scrolls when it’s long.</Text>
          </SidePanelContent>
        </SidePanel>
      )}
    </Group>
  );
}

function CategoriesDemo() {
  const [opened, setOpened] = useState<"file" | "one" | null>(null);
  const onClose = () => setOpened(null);

  return (
    <Group>
      <Button variant="default" onClick={() => setOpened("file")}>
        A file’s categories
      </Button>
      <Button variant="default" onClick={() => setOpened("one")}>
        One category
      </Button>
      {opened === "file" && (
        <FileCategoriesDialog
          fileName="Lift maintenance"
          categories={ESTATE_CATEGORIES}
          current={["Lifts"]}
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
      <Text size="xs" c="dimmed">
        Ends Jan 9, 2027
      </Text>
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
];

/** Taller than wide, as a phone takes one, with what it is of in the middle. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#b9b4a6"/><circle cx="150" cy="200" r="36" fill="#6b5f48"/></svg>',
)}`;
