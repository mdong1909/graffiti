/**
 * Where company news lives and what a story is, for the browser as well as the server: no
 * imports, so the News panel doesn't pull the wiki converter into the page.
 *
 * Internal Comms publishes news not as blog posts or pages of its own, but as sections of the
 * Company Hub, the CF space's home page (`companyHub.ts` reads them).
 */
export const COMPANY_HUB = { space: "CF", pageId: "1703954", title: "Company Hub" } as const;

export interface NewsStory {
  /** The story's heading, as written (Comms writes them in capitals). */
  title: string;
  /** Where on the Hub it sits: "What's New", or a topic like "Company News & Updates". */
  section: string;
  /** Its opening text, cut short. */
  summary: string;
  /**
   * The id Graffiti's wiki page gives its heading, to link to it; null when the page names the
   * heading from text only it knows (a Jira issue's summary), so the story links to the Hub.
   */
  anchor: string | null;
  /** The picture beside it on the Hub, through Graffiti's Confluence proxy; null without one. */
  image: string | null;
}

/**
 * What the News panel gets: the Hub's stories, or why there are none to show. `restricted` is
 * Confluence answering 404, which it does alike for a page that's gone and one the reader can't
 * see; `failed` is anything else (not reachable, not connected, a page News can't read).
 */
export type CompanyNews =
  | { status: "ok"; stories: Array<NewsStory> }
  | { status: "restricted" }
  | { status: "failed" };
