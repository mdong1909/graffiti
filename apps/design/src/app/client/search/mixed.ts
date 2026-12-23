import { matchTier, mixByMatch } from "@graffiti/shared/search/rank.ts";

import type { PromptedServiceId } from "../../shared/access-services.ts";
import type { SearchResponse, SearchResult } from "../../shared/search.ts";
import type { NavTool, RemoteSearchSource } from "../../tools/registry.ts";
import { mergeGroups } from "../typeahead/typeaheadResults.ts";

export type MixedRow =
  | { kind: "tool"; key: string; href: string; tool: NavTool }
  | {
      kind: "result";
      key: string;
      href: string;
      source: RemoteSearchSource;
      result: SearchResult;
    };

export interface MixedResults {
  /** Tools and every source's results in one list, best match first. */
  rows: Array<MixedRow>;
  /** Sources the user has to connect before they can be searched. */
  connect: Array<{ source: RemoteSearchSource; service: PromptedServiceId }>;
}

/** The search dropdown's and search page's results, mixed as `mixByMatch` describes. */
export function mixResults(
  query: string,
  tools: Array<NavTool>,
  groups: Array<{ source: RemoteSearchSource; response: SearchResponse }>,
): MixedResults {
  const lists: Array<Array<MixedRow>> = [
    tools.map((tool) => ({ kind: "tool", key: `tool:${tool.href}`, href: tool.href, tool })),
    ...groups.map(({ source, response }) =>
      response.status === "ok"
        ? response.results.map((result): MixedRow => ({
            kind: "result",
            key: `${source.id}:${result.id}`,
            href: result.href,
            source,
            result,
          }))
        : [],
    ),
  ];
  return {
    rows: mixByMatch(
      lists,
      (row) => (row.kind === "tool" ? row.tool.name() : row.result.title),
      query,
    ),
    connect: groups.flatMap(({ source, response }) =>
      response.status === "unavailable" ? [{ source, service: response.service }] : [],
    ),
  };
}

/** A row's icon, title and the rest, as `SearchRow` takes them. */
export function mixedRowProps(row: MixedRow) {
  return row.kind === "tool"
    ? {
        icon: row.tool.icon,
        title: row.tool.name(),
        subtitle: row.tool.description(),
        tool: row.tool,
        label: "Tool",
      }
    : {
        icon: row.source.icon,
        entity: row.result.entity,
        title: row.result.title,
        subtitle: row.result.subtitle,
        code: row.result.code,
        label: row.source.noun(),
      };
}

/** Tools matching at least this well (a prefix of the name) come before the people the viewer knows. */
const STRONG_TOOL_TIER = 2;

type SourceGroup = { source: RemoteSearchSource; response: SearchResponse };

/**
 * The search box's rows when the browser has matched some already: tools that match well, then
 * the people and teams the viewer knows (`local`, closest first), then other tools, then the
 * server's results. The server's answers only add rows below what the browser matched, and fill
 * in a row it found, so nothing shown moves as they land.
 */
export function mixWithLocal(
  query: string,
  tools: Array<NavTool>,
  local: Array<SourceGroup>,
  remote: Array<SourceGroup>,
): MixedResults {
  const toolRows = mixResults(query, tools, []).rows;
  const strong = toolRows.filter(
    (row) => row.kind === "tool" && matchTier(row.tool.name(), query) <= STRONG_TOOL_TIER,
  );
  const weak = toolRows.filter((row) => !strong.includes(row));
  const localRows = local.flatMap(({ source, response }) =>
    response.status === "ok"
      ? response.results.map((result): MixedRow => ({
          kind: "result",
          key: `${source.id}:${result.id}`,
          href: result.href,
          source,
          result,
        }))
      : [],
  );
  const server = mixResults(query, [], mergeGroups(local, remote));
  const serverByKey = new Map(server.rows.map((row) => [row.key, row]));
  const front = [...strong, ...localRows.map((row) => serverByKey.get(row.key) ?? row), ...weak];
  const frontKeys = new Set(front.map((row) => row.key));
  return {
    rows: [...front, ...server.rows.filter((row) => !frontKeys.has(row.key))],
    connect: server.connect,
  };
}
