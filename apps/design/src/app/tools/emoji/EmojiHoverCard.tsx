// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { ReferenceHoverCard } from "@graffiti/ui/ReferenceHoverCard";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Anchor, Box, Group, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import type { ReactNode } from "react";
import { useFateClient, useRequest, useView } from "react-fate";

import type { PersonRef } from "../../client/identity/person.ts";
import { PersonName } from "../../client/identity/PersonName.tsx";
import type { EmojiSummary } from "../../records.ts";
import { emojiCardNames } from "./card.ts";
import { EmojiImage } from "./EmojiImage.tsx";
import type { EmojiImageSource } from "./EmojiImage.tsx";
import { EMOJI_CATALOG_ID, emojiHref } from "./reference.ts";
import { EmojiCardView, EmojiCatalogView, emojiCardRequest } from "./views.ts";

/** What a card knows before its request lands: the emoji as the text drew it. */
type Drawn = { name: string; src: string; stillSrc: string | null };

/**
 * Wraps `children` (a link to the emoji's page) so hovering it shows the emoji's card: the
 * large emoji, its name, who added it and its other names, and "Renamed from" when the text
 * used a name it had before. Like the people and team cards, it starts loading when the pointer
 * arrives, and until then shows what fate already has from the catalog, or what the text drew.
 */
export function EmojiHoverCard({
  emoji,
  caption,
  children,
}: {
  emoji: Drawn;
  /** A line of its own under the names, like when a profile emoji clears. */
  caption?: ReactNode;
  children: ReactNode;
}) {
  const cached = <CachedCard emoji={emoji} caption={caption} />;
  return (
    <ReferenceHoverCard
      width={280}
      request={emojiCardRequest(emoji.name)}
      card={
        <QuietErrorBoundary name="EmojiHoverCard" fallback={cached}>
          <Pending fallback={cached}>
            <LoadedCard emoji={emoji} caption={caption} />
          </Pending>
        </QuietErrorBoundary>
      }
    >
      {children}
    </ReferenceHoverCard>
  );
}

/** The emoji `name` belongs to in the catalog fate already has, if it has it. */
function useCatalogEntry(name: string): EmojiSummary | null {
  const fate = useFateClient();
  const catalog = fate.peekView(
    EmojiCatalogView,
    fate.ref("EmojiCatalog", EMOJI_CATALOG_ID, EmojiCatalogView),
  )?.data;
  return (
    catalog?.entries.find((entry) => entry.name === name || entry.aliases.includes(name)) ?? null
  );
}

function CachedCard({ emoji, caption }: { emoji: Drawn; caption?: ReactNode }) {
  const entry = useCatalogEntry(emoji.name);
  if (!entry) {
    return (
      <CardLayout
        image={emoji}
        name={emoji.name}
        details={<PlaceholderText width="60%" />}
        caption={caption}
      />
    );
  }
  return (
    <CardLayout
      image={entry}
      name={entry.name}
      details={<Names written={emoji.name} {...entry} renamedFrom={[]} uploader={undefined} />}
      caption={caption}
    />
  );
}

function LoadedCard({ emoji, caption }: { emoji: Drawn; caption?: ReactNode }) {
  const { emoji: ref } = useRequest(emojiCardRequest(emoji.name));
  const data = useView(EmojiCardView, ref ?? undefined);
  // A root read by name resolves even when no emoji has it any more.
  if (!data?.name) {
    return (
      <CardLayout
        image={emoji}
        name={emoji.name}
        details={
          <Text size="xs" c="dimmed">
            No emoji has this name now.
          </Text>
        }
        caption={caption}
        link={false}
      />
    );
  }
  return (
    <CardLayout
      image={data}
      name={data.name}
      details={<Names written={emoji.name} {...data} />}
      caption={caption}
    />
  );
}

function Names({
  written,
  name,
  aliases,
  renamedFrom,
  uploader,
}: {
  written: string;
  name: string;
  aliases: ReadonlyArray<string>;
  renamedFrom: ReadonlyArray<string>;
  /** Who added it; the catalog's entry doesn't say, so the cached card waits for the card's own. */
  uploader: PersonRef | undefined;
}) {
  const names = emojiCardNames({ written, name, aliases, renamedFrom });
  return (
    <Stack gap={2}>
      <Text size="xs" c="dimmed">
        {uploader ? (
          <PersonName
            before="Added by"
            person={uploader}
            size="xs"
            // Their card would open over this one.
            hoverCard={false}
          />
        ) : (
          <>
            Added by <PlaceholderText width={80} />
          </>
        )}
      </Text>
      {names.renamedFrom && (
        <Text size="xs" c="dimmed">
          Renamed from :{names.renamedFrom}:
        </Text>
      )}
      {names.aliases.length > 0 && (
        <Text size="xs" c="dimmed">
          Also {names.aliases.map((alias) => `:${alias}:`).join(" ")}
        </Text>
      )}
    </Stack>
  );
}

function CardLayout({
  image,
  name,
  details,
  caption,
  link = true,
}: {
  image: EmojiImageSource;
  name: string;
  details: ReactNode;
  caption?: ReactNode;
  link?: boolean;
}) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <EmojiImage emoji={{ ...image, name }} size={48} />
      <Box miw={0} lh={1.3} style={{ flex: 1 }}>
        {link ? (
          <Anchor
            component={Link}
            href={emojiHref(name)}
            fw={600}
            c="var(--mantine-color-text)"
            style={{ overflowWrap: "anywhere" }}
          >
            :{name}:
          </Anchor>
        ) : (
          <Text fw={600} style={{ overflowWrap: "anywhere" }}>
            :{name}:
          </Text>
        )}
        {details}
        {caption && (
          <Text size="xs" c="dimmed" mt={4}>
            {caption}
          </Text>
        )}
      </Box>
    </Group>
  );
}
