import { toggleGroups } from "@graffiti/shared/reactions.ts";
import { dayNumber } from "@graffiti/shared/time/time.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { POST_FACE_SIZE, PostCard } from "@graffiti/ui/posts/PostCard";
import { PostList } from "@graffiti/ui/posts/PostList";
import { PostTalk } from "@graffiti/ui/posts/PostTalk";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { VIEWER } from "../../../estate/settings/people";
import type { EstateFile } from "../../files/parts/estate-files";
import { getPdfPath } from "../../files/parts/filed-contracts";
import { PdfPage } from "../../files/parts/pdf-page";
import { FEED_EVENTS } from "./feed-events";
import type { FeedEvent } from "./feed-events";
import { NO_TALK, SAMPLE_TALK } from "./post-talks";
import type { Talk } from "./post-talks";

type EstateFeedProps = {
  files: ReadonlyArray<EstateFile>;
  /** Opens a file, with the ones in its post to go through. */
  onOpenFile: (id: string, beside: ReadonlyArray<string>) => void;
  isCleared: boolean;
};

/** What happened as posts, the last active first. Earlier ones load as the end comes near. */
export const EstateFeed = ({ files, onOpenFile, isCleared }: EstateFeedProps) => {
  const now = useNow() ?? 0;
  const { timeZone } = useTimeClock();
  const [shown, setShown] = useState(PAGE_SIZE);
  const [talks, setTalks] = useState(SAMPLE_TALK);
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});

  const posts = useMemo(() => groupPosts(now, timeZone), [now, timeZone]);
  const loadMore = useCallback(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    setShown((count) => count + PAGE_SIZE);
  }, []);

  const changeTalk = (id: string, change: (talk: Talk) => Talk) =>
    setTalks((all) => ({ ...all, [id]: change(all[id] ?? NO_TALK) }));

  // The server draws the page before it knows the time.
  if (now === 0) {
    return null;
  }

  const readAt = now - LAST_SEEN_MINUTES * 60_000;

  return (
    <PostList
      label="Activity"
      posts={posts.slice(0, shown)}
      loadMore={shown < posts.length ? loadMore : null}
      readAt={readAt}
      newCount={posts.filter(({ activeAt, isOwn }) => activeAt > readAt && !isOwn).length}
      onRead={() => {}}
      isCleared={isCleared}
    >
      {(post) => {
        const { reactions, comments } = talks[post.id] ?? NO_TALK;

        return (
          <EstatePost post={post} now={now} files={files} onOpenFile={onOpenFile}>
            <PostTalk
              viewer={{ username: VIEWER, name: VIEWER }}
              reactions={reactions}
              emoji={EMOJI}
              onReact={async (emoji) =>
                changeTalk(post.id, (talk) => ({
                  ...talk,
                  reactions: toggleGroups(talk.reactions, emoji, {
                    username: VIEWER,
                    name: VIEWER,
                  }),
                }))
              }
              comments={comments.map(({ id, author, text, minutesAgo, reactions: given = [] }) => ({
                id,
                authorName: author,
                text,
                at: now - minutesAgo * 60_000,
                canDelete: true,
                reactions: given,
              }))}
              onReactToComment={async (id, emoji) =>
                changeTalk(post.id, (talk) => ({
                  ...talk,
                  comments: talk.comments.map((comment) =>
                    comment.id === id
                      ? {
                          ...comment,
                          reactions: toggleGroups(comment.reactions ?? [], emoji, {
                            username: VIEWER,
                            name: VIEWER,
                          }),
                        }
                      : comment,
                  ),
                }))
              }
              draft={drafts[post.id] ?? ""}
              onDraftChange={(draft) => setDrafts((all) => ({ ...all, [post.id]: draft }))}
              onComment={async (text) =>
                changeTalk(post.id, (talk) => ({
                  ...talk,
                  comments: [
                    ...talk.comments,
                    { id: crypto.randomUUID(), author: VIEWER, text, minutesAgo: 0 },
                  ],
                }))
              }
              onDeleteComment={async (id) =>
                changeTalk(post.id, (talk) => ({
                  ...talk,
                  comments: talk.comments.filter((comment) => comment.id !== id),
                }))
              }
              maxLength={5000}
            />
          </EstatePost>
        );
      }}
    </PostList>
  );
};

type EstatePostProps = Omit<EstateFeedProps, "isCleared"> & {
  post: Post;
  now: number;
  children: ReactNode;
};

const EstatePost = ({ post, now, files, onOpenFile, children }: EstatePostProps) => {
  const [lead, ...earlier] = post.events;
  const { icon, color, actorName, sentence, title, detail, state, href } = lead;
  const isAlbum = lead.album !== null && earlier.length > 0;
  const beside = isAlbum
    ? post.events.flatMap(({ title: name }) => files.find((file) => file.name === name)?.id ?? [])
    : [];
  const pictures = post.events.flatMap((event) => {
    const sample = getSample(event);
    const file = files.find(({ name }) => name === event.title);

    return sample === null
      ? []
      : [
          {
            id: event.id,
            label: event.title,
            picture: (
              <PdfPage
                path={getPdfPath({ id: sample })}
                pageNumber={1}
                pixelsPerPoint={isAlbum ? 1 : 2}
              />
            ),
            onOpen: file && (() => onOpenFile(file.id, beside)),
          },
        ];
  });
  const shownPictures = isAlbum ? pictures : pictures.slice(0, 1);

  return (
    <PostCard
      face={
        actorName === null ? (
          <Mark icon={icon} color={color} size="md" />
        ) : (
          <AccountAvatar name={actorName} size={POST_FACE_SIZE} />
        )
      }
      title={
        <LineSentence
          sentence={sentence}
          actor={<strong>{actorName}</strong>}
          target={<strong>{isAlbum ? `${post.events.length} ${lead.album}` : title}</strong>}
        />
      }
      at={now - lead.minutesAgo * 60_000}
      icon={actorName === null ? undefined : icon}
      words={detail}
      pictures={shownPictures}
      thing={
        isAlbum
          ? undefined
          : {
              icon,
              color,
              title: lead.issue ?? title,
              lines: earlier.map((event) => ({
                id: event.id,
                text: (
                  <LineSentence
                    sentence={event.sentence}
                    actor={event.actorName}
                    target={event.issue === undefined ? "it" : event.title}
                  />
                ),
              })),
              state,
              href,
              onOpen: shownPictures[0]?.onOpen,
            }
      }
    >
      {children}
    </PostCard>
  );
};

type Post = {
  /** Its last event's. */
  id: string;
  /** The latest first: files one person uploaded together, or what happened to one thing. */
  events: readonly [FeedEvent, ...Array<FeedEvent>];
  activeAt: number;
  isOwn: boolean;
};

const groupPosts = (now: number, timeZone: string): Array<Post> => {
  const keyOf = ({ batch, title, issue, minutesAgo }: FeedEvent) =>
    issue ?? batch ?? `${title} ${dayNumber(now - minutesAgo * 60_000, timeZone)}`;

  return [...Map.groupBy(FEED_EVENTS, keyOf).values()]
    .flatMap(([first, ...rest]) => {
      if (!first) {
        return [];
      }

      // A comment moves its post up, as it does in the app.
      const comment = SAMPLE_TALK[first.id]?.comments.at(-1);
      const last =
        comment && comment.minutesAgo < first.minutesAgo
          ? { by: comment.author, minutesAgo: comment.minutesAgo }
          : { by: first.actorName, minutesAgo: first.minutesAgo };

      return [
        {
          id: first.id,
          events: [first, ...rest] as const,
          activeAt: now - last.minutesAgo * 60_000,
          isOwn: last.by === VIEWER,
        },
      ];
    })
    .toSorted((a, b) => b.activeAt - a.activeAt);
};

const SAMPLES: Readonly<Record<string, string>> = {
  "Housekeeping contract 2027": "housekeeping",
  "Lift inspection report": "lifts",
  "Landscaping contract": "garden",
  "Pest control contract": "pest",
  "Roof waterproofing, Block C": "roof",
};

const NOTES_SAMPLES = ["agent", "fire", "roof", "pest", "guards"] as const;

/** The sample PDF that stands for the file an event is about. Null for an issue, and for a file in the trash. */
const getSample = ({ title, color }: FeedEvent) => {
  if (color === "gray") {
    return null;
  }

  const [, number] = /^Meeting notes (\d+)$/.exec(title) ?? [];

  return number
    ? (NOTES_SAMPLES[Number(number) % NOTES_SAMPLES.length] ?? null)
    : (SAMPLES[title] ?? null);
};

const EMOJI = ["👍", "✅", "👀", "❤️", "🎉", "🙏", "😂", "😢"];

const LAST_SEEN_MINUTES = 60;

const PAGE_SIZE = 20;
