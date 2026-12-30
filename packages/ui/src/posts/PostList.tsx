import type { LongListHandle } from "@graffiti/client/long-list/index.ts";
import { Loader, Text, UnstyledButton } from "@mantine/core";
import { ArrowDownIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";

import { LongList } from "../long-list/LongList.tsx";
import { useRowPlace } from "../rowPlace.ts";
import { scrollBehavior } from "../theme/reducedMotion.ts";

import classes from "./PostList.module.css";

type ListedPost = {
  id: string;
  /** When something last happened to it, in ms since the epoch. */
  activeAt: number;
  /** The reader did that themselves, so it isn't new to them. */
  isOwn: boolean;
};

type PostListProps<Post extends ListedPost> = {
  label: string;
  /** The last active first. */
  posts: ReadonlyArray<Post>;
  /** Loads the posts before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
  /** Up to when the reader had read as the list opened, or null when they never have. The line stays there. */
  readAt: number | null;
  /** How many are new since, the ones that haven't loaded included. */
  newCount: number;
  /** Told that the reader has got to where they left off, or had nothing new to read. */
  onRead: () => void;
  /** The reader said they've seen it all, so the pill and the line go wherever they had got to. Whoever sets it saves that. */
  isCleared?: boolean;
  /** A post that someone came for, before the rest wherever it is among them. */
  first?: Post | null;
  children: (post: Post) => ReactNode;
};

type Row<Post> = { kind: "post"; post: Post } | { kind: "seen" };

/**
 * A feed of `PostCard`s, with a line where the reader left off. Until they get there, a pill over the top of the page
 * says how many posts are new, and goes to it.
 */
export function PostList<Post extends ListedPost>({
  label,
  posts,
  loadMore,
  readAt,
  newCount,
  onRead,
  isCleared = false,
  first = null,
  children,
}: PostListProps<Post>) {
  const [seenAt] = useState(readAt);
  const [hasReached, setHasReached] = useState(readAt === null || newCount === 0);
  const isRead = hasReached || isCleared;
  const [isGoing, setIsGoing] = useState(false);
  const list = useRef<LongListHandle>(null);
  const line = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () => toRows(posts, { first, seenAt: isCleared ? null : seenAt, isWhole: loadMore === null }),
    [posts, first, seenAt, isCleared, loadMore],
  );
  const isWhole = loadMore === null;
  const hasLine = rows.some(({ kind }) => kind === "seen");

  const tellRead = useEffectEvent(onRead);

  useEffect(() => {
    if (hasReached) {
      tellRead();
    }
  }, [hasReached]);

  useEffect(() => {
    if (isRead) {
      return;
    }

    const check = () => {
      const top = line.current?.getBoundingClientRect().top;

      if (top !== undefined && top < window.innerHeight * REACHED) {
        setHasReached(true);
      }
    };

    // Few new posts leave the line on screen as the list opens, where nothing may ever scroll. The rows above it are
    // measured after it's drawn, so this watches where it ends up.
    const observer = new IntersectionObserver(check, {
      rootMargin: `0px 0px -${(1 - REACHED) * 100}% 0px`,
    });

    if (line.current) {
      observer.observe(line.current);
    }

    // Captured, since the page may scroll inside the shell rather than the window.
    window.addEventListener("scroll", check, { capture: true, passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", check, { capture: true });
    };
  }, [isRead, hasLine]);

  const goOn = useEffectEvent(async () => {
    if (hasLine) {
      setIsGoing(false);
      setHasReached(true);

      if (line.current) {
        line.current.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      } else {
        list.current?.scrollTo(SEEN_ID, "center");
      }

      return;
    }

    if (!loadMore) {
      setIsGoing(false);
      setHasReached(true);

      return;
    }

    try {
      await loadMore();
    } catch {
      // The end of the list says so, with a button to try again.
      setIsGoing(false);
    }
  });

  useEffect(() => {
    if (isGoing && !isCleared) {
      void goOn();
    }
  }, [isGoing, isCleared, hasLine, isWhole, posts.length]);

  return (
    <div className={classes.feed}>
      {first && <div className={classes.row}>{children(first)}</div>}
      {!isRead && newCount > 0 && (
        <NewPostsPill count={newCount} isBusy={isGoing} onClick={() => setIsGoing(true)} />
      )}
      <LongList
        ref={list}
        label={label}
        rows={rows}
        rowKey={getRowId}
        typicalHeight={420}
        divided={false}
        loadAfter={loadMore}
        placeholder={{ rows: 2, time: true }}
      >
        {(row) => (
          <PostRow>
            {row.kind === "seen" ? <LastSeenLine ref={line} /> : children(row.post)}
          </PostRow>
        )}
      </LongList>
    </div>
  );
}

type NewPostsPillProps = {
  count: number;
  /** Older posts are loading, to get to the line. */
  isBusy: boolean;
  onClick: () => void;
};

function NewPostsPill({ count, isBusy, onClick }: NewPostsPillProps) {
  return (
    <div className={classes.newPosts}>
      <UnstyledButton className={classes.pill} disabled={isBusy} onClick={onClick}>
        {count === 1 ? "1 new post" : `${count > MAX_COUNT ? `${MAX_COUNT}+` : count} new posts`}
        {isBusy ? (
          <Loader size={12} color="white" />
        ) : (
          <ArrowDownIcon size={12} weight="bold" aria-hidden />
        )}
      </UnstyledButton>
    </div>
  );
}

/** Where the reader left off: what's above it came since. */
function LastSeenLine({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={classes.seen}>
      <Text span size="xs" fw={600}>
        New
      </Text>
    </div>
  );
}

function PostRow({ children }: { children: ReactNode }) {
  return (
    <li {...useRowPlace()} className={classes.row}>
      {children}
    </li>
  );
}

type RowsOptions = {
  /** Shown above the rows, so it isn't one of them. */
  first: ListedPost | null;
  seenAt: number | null;
  /** Every post has loaded. */
  isWhole: boolean;
};

const toRows = <Post extends ListedPost>(
  posts: ReadonlyArray<Post>,
  { first, seenAt, isWhole }: RowsOptions,
): ReadonlyArray<Row<Post>> => {
  const ids = posts.map(({ id }) => id);
  // One that moved up while older ones loaded comes twice.
  const once = posts.filter(({ id }, index) => id !== first?.id && ids.indexOf(id) === index);
  const rows = once.map((post): Row<Post> => ({ kind: "post", post }));

  if (seenAt === null) {
    return rows;
  }

  const isNew = ({ activeAt, isOwn }: ListedPost) => activeAt > seenAt && !isOwn;
  const newer = once.findLastIndex(isNew) + 1;
  const hasNew = newer > 0 || (first !== null && isNew(first));

  // Until an older post has loaded, more new ones may still come.
  return !hasNew || (newer === once.length && !isWhole)
    ? rows
    : rows.toSpliced(newer, 0, { kind: "seen" });
};

const SEEN_ID = "last-seen";

const getRowId = (row: Row<ListedPost>) => (row.kind === "seen" ? SEEN_ID : row.post.id);

/** How far down the screen the line is once the new posts have been read past. */
const REACHED = 0.6;

const MAX_COUNT = 99;
