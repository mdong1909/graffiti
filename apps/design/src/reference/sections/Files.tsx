import { Badge } from "@graffiti/ui/Badge";
import { CategoriesDialog } from "@graffiti/ui/files/CategoriesDialog";
import { CategoryDialog } from "@graffiti/ui/files/CategoryDialog";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { ActionIcon, Button, Group, Stack, Text } from "@mantine/core";
import { DotsThreeVerticalIcon } from "@phosphor-icons/react";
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
        name="FileTile"
        from="@graffiti/ui/files/FileTile"
        purpose="A file as its name, its first page and one thing about it. All of it opens the file; its box and menu show when it’s pointed at. Lay them out in FileTiles."
      >
        <Stack gap="lg">
          <Variant label="Short, for a page of files">
            <TilesDemo size="short" />
          </Variant>
          <Variant label="Bare, for a few files that belong together">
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
        name="FileCategoriesDialog"
        from="@graffiti/ui/files/FileCategoriesDialog"
        purpose="Picks what one file is about, and adds a category when none fits. CategoriesDialog lists them all to change, and both open CategoryDialog for one."
      >
        <CategoriesDemo />
      </Entry>
    </Stack>
  );
}

function TilesDemo({ size }: { size: "short" | "bare" }) {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);

  return (
    <FileTiles size={size}>
      {FILES.map(({ name, sample, about }) => (
        <FileTile
          key={name}
          name={name}
          picture={sample && drawPage(sample)}
          about={about}
          size={size}
          isSelected={picked.includes(name)}
          isSelecting={picked.length > 0}
          onSelectedChange={(isPicked) =>
            setPicked((names) => (isPicked ? [...names, name] : names.filter((n) => n !== name)))
          }
          onOpen={() => {}}
          menu={
            <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`More for ${name}`}>
              <DotsThreeVerticalIcon size={18} weight="bold" />
            </ActionIcon>
          }
        />
      ))}
    </FileTiles>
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

function CategoriesDemo() {
  const [opened, setOpened] = useState<"file" | "list" | "one" | null>(null);
  const onClose = () => setOpened(null);
  const saveNothing = async () => {};

  return (
    <Group>
      <Button variant="default" onClick={() => setOpened("file")}>
        A file’s categories
      </Button>
      <Button variant="default" onClick={() => setOpened("list")}>
        Every category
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
      {opened === "list" && (
        <CategoriesDialog
          categories={ESTATE_CATEGORIES}
          onCreate={saveNothing}
          onUpdate={saveNothing}
          onClose={onClose}
        />
      )}
      {opened === "one" && (
        <CategoryDialog category={ESTATE_CATEGORIES[0]} onSave={saveNothing} onClose={onClose} />
      )}
    </Group>
  );
}

const drawPage = (sample: string) => (
  <PdfPage path={getPdfPath({ id: sample })} pageNumber={1} pixelsPerPoint={1} />
);

const FILES = [
  {
    name: "Lift maintenance",
    sample: "lifts",
    about: (
      <Text size="xs" c="dimmed">
        Ends Jan 9, 2027
      </Text>
    ),
  },
  {
    name: "Repainting, Blocks A and B",
    sample: "roof",
    about: (
      <Badge tone="info" size="xs">
        1 of 2 signed
      </Badge>
    ),
  },
  {
    name: "Bank statement, November",
    sample: null,
    about: (
      <Text size="xs" c="dimmed">
        Added Dec 4, 2026
      </Text>
    ),
  },
];
