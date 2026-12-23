import type { ChartColor } from "../core/paint.ts";

/** Who wrote a commit: a photo when there is one, else their initials in their color. */
export interface GraphPerson {
  readonly name: string;
  readonly image?: string | undefined;
  readonly color?: ChartColor | undefined;
}

/** What a ref is: the checked-out branch, a local or remote branch, or a tag. */
export type GraphRefKind = "head" | "branch" | "remote" | "tag";

/** A name pointing at a commit, drawn as a badge before its message. */
export interface GraphRef {
  readonly name: string;
  readonly kind: GraphRefKind;
}

/** One commit: its parents, first parent first, as `git log --parents` gives them. */
export interface GraphCommit {
  /** Its full SHA. */
  readonly id: string;
  readonly parents: ReadonlyArray<string>;
  /** The subject line. */
  readonly message: string;
  readonly author: GraphPerson;
  readonly at: number;
  readonly refs?: ReadonlyArray<GraphRef> | undefined;
}

/** A commit placed on the graph: its row, its lane, and its lane's color. */
export interface CommitGraphNode {
  readonly commit: GraphCommit;
  readonly row: number;
  readonly lane: number;
  /** Which color the lane was given when it opened; it keeps it until it closes. */
  readonly color: number;
}

/**
 * A line from a commit to one of its parents. It leaves the commit's lane, runs down `lane`, and
 * ends in the parent's: a merge curves out of the merge commit into the merged branch's lane, and
 * a branch curves into the commit it started from.
 */
export interface CommitGraphEdge {
  readonly from: number;
  readonly fromLane: number;
  /** The parent's row, or one past the last row when the history stops before it. */
  readonly to: number;
  readonly toLane: number;
  readonly lane: number;
  readonly color: number;
  /** Whether it's the line to the commit's first parent. */
  readonly firstParent: boolean;
}

export interface CommitGraphLayout {
  readonly nodes: ReadonlyArray<CommitGraphNode>;
  readonly edges: ReadonlyArray<CommitGraphEdge>;
  /** The most lanes open at once. */
  readonly lanes: number;
  /** Each commit's row, by SHA. */
  readonly rowOf: ReadonlyMap<string, number>;
}

/**
 * Places a history on lanes, as a git client's graph does. `commits` are newest first with every
 * child before its parents (`git log --topo-order`). Each commit takes the leftmost lane waiting
 * for it, or opens one; its first parent carries on in its lane and each other parent joins the
 * lane already waiting for it or opens one of its own. A lane keeps the color it opened with.
 */
export function layoutCommitGraph(commits: ReadonlyArray<GraphCommit>): CommitGraphLayout {
  const rowOf = new Map(commits.map((commit, row) => [commit.id, row]));
  const open: Array<{ expects: string; color: number } | null> = [];
  const nodes: Array<CommitGraphNode> = [];
  const pending: Array<Omit<CommitGraphEdge, "toLane"> & { parent: string }> = [];
  let colors = 0;
  let widest = 0;
  const freeLane = () => {
    const free = open.indexOf(null);
    return free >= 0 ? free : open.length;
  };
  commits.forEach((commit, row) => {
    const waiting = open.flatMap((lane, index) => (lane?.expects === commit.id ? [index] : []));
    const first = waiting[0];
    const lane = first ?? freeLane();
    const color = first === undefined ? colors++ : (open[first]?.color ?? 0);
    for (const index of waiting) {
      open[index] = null;
    }
    nodes.push({ commit, row, lane, color });
    commit.parents.forEach((parent, index) => {
      const to = rowOf.get(parent) ?? commits.length;
      if (index === 0) {
        open[lane] = { expects: parent, color };
        pending.push({ from: row, fromLane: lane, to, lane, color, firstParent: true, parent });
        return;
      }
      const joins = open.findIndex((each) => each?.expects === parent);
      const into = joins >= 0 ? joins : freeLane();
      const intoColor = joins >= 0 ? (open[joins]?.color ?? 0) : colors++;
      open[into] = { expects: parent, color: intoColor };
      pending.push({
        from: row,
        fromLane: lane,
        to,
        lane: into,
        color: intoColor,
        firstParent: false,
        parent,
      });
    });
    widest = Math.max(widest, open.length, lane + 1);
    while (open.length > 0 && open.at(-1) === null) {
      open.pop();
    }
  });
  const edges = pending.map(({ parent: _parent, ...edge }) => ({
    ...edge,
    toLane: nodes[edge.to]?.lane ?? edge.lane,
  }));
  return { nodes, edges, lanes: widest, rowOf };
}

/** A commit and its first parent, its first parent's, and so on: the line `git log --first-parent` walks. */
export function firstParentLine(
  commits: ReadonlyArray<GraphCommit>,
  rowOf: ReadonlyMap<string, number>,
  id: string,
): Set<string> {
  const line = new Set<string>();
  for (let at = rowOf.get(id); at !== undefined;) {
    const commit = commits[at];
    if (!commit || line.has(commit.id)) {
      break;
    }
    line.add(commit.id);
    const parent = commit.parents[0];
    at = parent === undefined ? undefined : rowOf.get(parent);
  }
  return line;
}

/**
 * The edges that cross rows `from` up to `to`, for the rows on screen. Edges are in their
 * children's order, so the scan stops at the first that starts past the window.
 */
export function edgesIn(
  edges: ReadonlyArray<CommitGraphEdge>,
  from: number,
  to: number,
): Array<CommitGraphEdge> {
  const found: Array<CommitGraphEdge> = [];
  for (const edge of edges) {
    if (edge.from >= to) {
      break;
    }
    if (edge.to >= from) {
      found.push(edge);
    }
  }
  return found;
}

/** A commit's short SHA, as git abbreviates it. */
export function shortSha(id: string): string {
  return id.slice(0, 7);
}
