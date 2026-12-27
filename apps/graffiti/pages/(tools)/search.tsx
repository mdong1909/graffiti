import { describeSearch } from "@graffiti/shared/tags/vocabulary.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { Mark } from "@graffiti/ui/Mark";
import { ResultRow } from "@graffiti/ui/ResultRow";
import { SearchHighlight } from "@graffiti/ui/SearchHighlight";
import { Box, Pagination, SegmentedControl, Stack, Text, Title } from "@mantine/core";
import { useHead } from "@void/react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../src/client/fate/app-fate-page";
import {
  displayHit,
  EstateSearchView,
  searchRequest,
} from "../../src/client/navigation/search-sources";
import { useSearchParams } from "../../src/client/url/use-search-params";
import { pageSize, tools } from "../../src/shared/estate-search";
import type { Props } from "./search.server";

import classes from "../../src/client/navigation/search-page.module.css";

export default function SearchPage(props: Props) {
  useHead({ title: "Search results" });
  const [params] = useSearchParams();
  const query = params.get("q")?.trim();
  if (!query || query.length > 1024) {
    return (
      <TilesPage>
        <Text>Use the search bar to find records.</Text>
      </TilesPage>
    );
  }
  return (
    <AppFatePage {...props} record={params.toString()}>
      {(mode) => <Results mode={mode} query={query} />}
    </AppFatePage>
  );
}

const Results = ({ mode, query }: { mode: FatePageMode; query: string }) => {
  const [params, setParams] = useSearchParams();
  const tool = tools.find((group) => group === params.get("tool"));
  const number = Number(params.get("page"));
  const page = Number.isInteger(number) && number > 0 && number <= 100_000 ? number : 1;
  const { estateSearch } = usePageRequest(searchRequest({ query, tool, page }), { mode });
  const data = useView(EstateSearchView, estateSearch);
  if (!data) {
    return null;
  }
  const counts = tools.map((group, index) => ({ group, count: data.counts[index] ?? 0 }));
  const total = data.counts.reduce((sum, count) => sum + count, 0);
  const pages = Math.ceil(data.total / pageSize);
  return (
    <TilesPage>
      <Stack>
        <Title order={1} size="h3">
          {data.total} {data.total === 1 ? "result" : "results"} for “{describeSearch(query)}”
        </Title>
        <Box ref={showPicked} className={classes.switch}>
          <SegmentedControl
            aria-label="Show results from"
            w="max-content"
            value={tool ?? "All"}
            onChange={(value) =>
              void setParams({ q: query, ...(value === "All" ? null : { tool: value }) })
            }
            data={[
              { value: "All", label: `All (${total})` },
              ...counts
                .filter(({ group, count }) => count > 0 || group === tool)
                .map(({ group, count }) => ({ value: group, label: `${group} (${count})` })),
            ]}
          />
        </Box>
        <SearchHighlight query={query}>
          <Stack gap={4}>
            {data.hits.map(displayHit).map(({ id, title, subtitle, href, group, color, icon }) => (
              <ResultRow
                key={id}
                title={title}
                subtitle={subtitle}
                href={href}
                label={group}
                icon={<Mark color={color} icon={icon} />}
              />
            ))}
          </Stack>
        </SearchHighlight>
        {pages > 1 && (
          <Pagination
            total={pages}
            value={page}
            onChange={(next) =>
              void setParams({ q: query, ...(tool ? { tool } : null), page: String(next) })
            }
          />
        )}
      </Stack>
    </TilesPage>
  );
};

/** The switch scrolls sideways where it doesn't fit, as on a phone, so it opens on what's picked. */
const showPicked = (row: HTMLDivElement | null) =>
  row
    ?.querySelector("[data-active]")
    ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
