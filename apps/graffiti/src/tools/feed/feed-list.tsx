import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { ReactionGroup } from "@graffiti/shared/reactions.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { shortenVendorName } from "@graffiti/shared/vendors/shorten-vendor-name.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { POST_FACE_SIZE, PostCard } from "@graffiti/ui/posts/PostCard";
import { PostList } from "@graffiti/ui/posts/PostList";
import { PostTalk } from "@graffiti/ui/posts/PostTalk";
import { PulseIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useSession } from "../../client/auth/session";
import { getFilePicture } from "../files/file-picture";
import { KeptPicture } from "../files/kept-picture";
import { formatPreviewPath } from "../files/paths";
import { getFilePreparation } from "../files/prepare-file";
import type { BriefFileRow } from "../files/views";
import { MAX_COMMENT } from "../issues/schema";
import { findEventLook } from "./event-looks";
import { findPicturedFiles } from "./pictured-files";
import { REACTION_EMOJI } from "./schema";
import { useFeedActions } from "./use-feed-actions";
import type { FeedPostRow } from "./views";

type FeedListProps = {
  /** The one the address names, which comes before the rest wherever it is among them. */
  linked: FeedPostRow | null;
  /** The last active first. */
  posts: ReadonlyArray<FeedPostRow>;
  /** Loads the posts before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
  /** When these were read, up to when the viewer had read, and how many are new since. */
  reading: {
    loadedAt: number;
    readAt: number | null;
    newCount: number;
  };
  /** The ones the posts are about, for their pictures. */
  files: ReadonlyArray<BriefFileRow>;
  /** Opens a file, with the album's post it's in when the files beside it can be gone through. */
  onOpenFile: (id: string, albumId?: string) => void;
  /** The viewer said they've seen it all. */
  isCleared?: boolean;
};

/** What happened across the estate, as posts to react to and comment on. */
export const FeedList = ({
  linked: linkedPost,
  posts: allPosts,
  loadMore,
  reading,
  files,
  onOpenFile,
  isCleared,
}: FeedListProps) => {
  const { read } = useFeedActions();
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [goneIds, setGoneIds] = useState<ReadonlyArray<string>>([]);
  const linked = linkedPost && !goneIds.includes(linkedPost.id) ? linkedPost : null;
  const posts = allPosts.filter(({ id }) => !goneIds.includes(id));

  const drawPost = (post: FeedPostRow, isSeenFirst: boolean) => (
    <FeedPostCard
      post={post}
      isSeenFirst={isSeenFirst}
      files={files}
      onOpenFile={onOpenFile}
      draft={drafts[post.id] ?? ""}
      onDraftChange={(draft) => setDrafts((all) => ({ ...all, [post.id]: draft }))}
      onGone={() => setGoneIds((ids) => [...ids, post.id])}
    />
  );

  return posts.length === 0 && loadMore === null && !linked ? (
    <EmptyNote icon={PulseIcon} bordered>
      Nothing has happened here yet
    </EmptyNote>
  ) : (
    <PostList
      label="Activity"
      first={linked}
      posts={posts}
      loadMore={loadMore}
      readAt={reading.readAt}
      newCount={reading.newCount}
      onRead={() => void read(reading.loadedAt)}
      isCleared={isCleared}
    >
      {(post) => drawPost(post, post.id === linked?.id || posts.indexOf(post) < SEEN_FIRST)}
    </PostList>
  );
};

/** How many posts about fill a screen as home opens. Their pictures load before anything further down. */
const SEEN_FIRST = 3;

type FeedPostCardProps = Pick<FeedListProps, "files" | "onOpenFile"> & {
  post: FeedPostRow;
  /** It's on the screen as home opens. */
  isSeenFirst: boolean;
  /** What the viewer has typed under it so far. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Its only comment was deleted, which was all it was about. */
  onGone: () => void;
};

const FeedPostCard = ({
  post,
  isSeenFirst,
  files,
  onOpenFile,
  draft,
  onDraftChange,
  onGone,
}: FeedPostCardProps) => {
  const [lead, ...earlier] = post.events;
  const look = findEventLook(lead.kind);
  const icon = look?.icon ?? PulseIcon;
  const color = look?.color ?? "gray";
  // A gray one is over, such as a deletion, so there's nothing to look at.
  const found = color === "gray" ? [] : getPictures(post, { files, isSeenFirst, onOpenFile });
  const pictures = post.album === null ? found.slice(0, 1) : found;
  const issue = post.issue ?? null;

  return (
    <PostCard
      face={
        lead.actorName === null ? (
          <Mark icon={icon} color={color} size="md" />
        ) : (
          <AccountAvatar
            name={lead.actorName}
            src={formatAvatarUrl(lead.actorImageId)}
            size={POST_FACE_SIZE}
          />
        )
      }
      title={
        <LineSentence
          sentence={lead.sentence}
          actor={<Actor event={lead} />}
          target={<strong>{post.album ?? lead.title}</strong>}
        />
      }
      at={lead.at}
      icon={lead.actorName === null ? undefined : icon}
      words={post.album !== null && pictures.length === 0 ? listTitles(post) : lead.detail}
      pictures={pictures}
      pictureCount={post.album !== null && pictures.length > 0 ? post.count : undefined}
      thing={
        post.album === null
          ? {
              icon,
              color,
              title: issue?.title ?? lead.title,
              lines: earlier
                // Shown as comments.
                .filter(({ kind }) => kind !== "issues.commented")
                .map((event) => ({
                  id: String(event.id),
                  text: (
                    <LineSentence
                      sentence={event.sentence}
                      actor={nameActor(event)}
                      target={issue && !event.kind.startsWith("issues.") ? event.title : "it"}
                    />
                  ),
                })),
              // A server from before posts said so leaves it out while a deploy goes out.
              state: post.state ?? null,
              // The picture on an issue is of its contract, and opens that.
              href: issue?.href ?? lead.href,
              onOpen: issue ? undefined : pictures[0]?.onOpen,
              onAboutToOpen: issue ? undefined : pictures[0]?.onAboutToOpen,
            }
          : undefined
      }
    >
      <FeedPostTalk
        post={post}
        draft={draft}
        onDraftChange={onDraftChange}
        onGone={onGone}
        onOpenFile={onOpenFile}
      />
    </PostCard>
  );
};

type PostEventRow = FeedPostRow["events"][number];

const Actor = ({ event: { actorName, actorVendor } }: { event: PostEventRow }) => (
  <>
    <strong>{actorName}</strong>
    {actorVendor && <span title={actorVendor}>{` (${shortenVendorName(actorVendor)})`}</span>}
  </>
);

const nameActor = ({ actorName, actorVendor }: PostEventRow) =>
  actorVendor ? `${actorName} (${shortenVendorName(actorVendor)})` : actorName;

const FeedPostTalk = ({
  post,
  draft,
  onDraftChange,
  onGone,
  onOpenFile,
}: Pick<FeedPostCardProps, "post" | "draft" | "onDraftChange" | "onGone" | "onOpenFile">) => {
  const { user, team } = useSession();
  const { react, reactToComment, comment, deleteComment } = useFeedActions();
  const name = user.name || user.email;

  return (
    <PostTalk
      viewer={{
        username: String(user.id),
        name,
        picture: formatAvatarUrl(user.avatarImageId),
      }}
      reactions={groupReactions(post.reactions, user.id)}
      emoji={REACTION_EMOJI}
      onReact={
        post.isReadOnly
          ? undefined
          : async (picked) => {
              const change = toggleReaction(post.reactions, picked, { userId: user.id, name });

              return change && (await react(post.id, change));
            }
      }
      comments={post.comments.map(({ authorImageId, photos = [], reactions, ...each }) => ({
        ...each,
        authorPicture: formatAvatarUrl(authorImageId),
        text: writeComment({ ...each, photos }),
        pictures: photos.map(({ id, name: label, previewId }) => ({
          id,
          label,
          picture: <KeptPicture path={formatPreviewPath(previewId)} isPhoto />,
          onOpen: () => onOpenFile(id),
        })),
        reactions: groupReactions(reactions, user.id),
      }))}
      onReactToComment={async (commentId, picked) => {
        const reactions = post.comments.find(({ id }) => id === commentId)?.reactions ?? [];
        const change = toggleReaction(reactions, picked, { userId: user.id, name });

        return (
          change &&
          (await reactToComment(post.id, {
            ...change,
            commentId,
            shown: post.comments.map((each) =>
              each.id === commentId ? { ...each, reactions: change.shown } : each,
            ),
          }))
        );
      }}
      draft={draft}
      onDraftChange={onDraftChange}
      onComment={post.canComment ? async (text) => await comment(post.id, text) : undefined}
      onDeleteComment={async (commentId) => {
        const problem = await deleteComment(post.id, commentId);

        // Comments come after everything else that happened, so one that leads means there's nothing else.
        if (problem === null && post.comments.length === 1 && isOnlyComments(post)) {
          onGone();
        }

        return problem;
      }}
      maxLength={MAX_COMMENT}
      sharedWith={post.sharedWith}
      isForVendor={team !== null && !hasPermission(team.access, "feed.view")}
    />
  );
};

/** What it says, or without words what came with it, besides the photos that are shown. */
const writeComment = ({
  text,
  fileNames,
  photos,
}: Pick<FeedPostRow["comments"][number], "text" | "fileNames"> & {
  photos: ReadonlyArray<{ name: string }>;
}) => {
  if (text !== "") {
    return text;
  }

  const others = [...fileNames];

  // One name for each photo, since a PDF can have the same.
  for (const { name } of photos) {
    const index = others.indexOf(name);

    if (index !== -1) {
      others.splice(index, 1);
    }
  }

  if (others.length > 0) {
    return `Added ${others.join(", ")}`;
  }

  return photos.length > 0 ? "" : "Added a file";
};

const isOnlyComments = ({ events: [lead] }: FeedPostRow) => lead.kind === "issues.commented";

const getPictures = (
  { id: postId, album, events }: FeedPostRow,
  {
    files,
    isSeenFirst,
    onOpenFile,
  }: Pick<FeedPostCardProps, "files" | "isSeenFirst" | "onOpenFile">,
) =>
  findPicturedFiles(events, files).map((file) => ({
    id: file.id,
    label: file.name,
    picture: getFilePicture(file, { isUrgent: isSeenFirst }),
    onOpen: () => onOpenFile(file.id, album === null ? undefined : postId),
    onAboutToOpen: getFilePreparation(file),
  }));

const listTitles = ({ events, count }: FeedPostRow) => {
  const titles = events.map(({ title }) => title).join(", ");
  const more = count - events.length;

  return more > 0 ? `${titles} and ${more} more` : titles;
};

/** What the viewer's press of an emoji does, or null when it's one that can't be given any more. */
const toggleReaction = (
  reactions: FeedPostRow["reactions"],
  picked: string,
  viewer: Omit<FeedPostRow["reactions"][number], "emoji">,
) => {
  const emoji = REACTION_EMOJI.find((each) => each === picked);

  if (!emoji) {
    return null;
  }

  const others = reactions.filter((each) => each.emoji !== emoji || each.userId !== viewer.userId);
  const isOn = others.length === reactions.length;

  return {
    emoji,
    isOn,
    shown: isOn ? [...others, { emoji, ...viewer }] : others,
  };
};

const groupReactions = (
  reactions: FeedPostRow["reactions"],
  viewerId: number,
): Array<ReactionGroup> =>
  [...new Set(reactions.map(({ emoji }) => emoji))].map((emoji) => {
    const given = reactions.filter((each) => each.emoji === emoji);

    return {
      emoji,
      count: given.length,
      mine: given.some(({ userId }) => userId === viewerId),
      people: given.map(({ userId, name }) => ({ username: String(userId), name })),
    };
  });
