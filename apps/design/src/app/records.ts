/**
 * The records a server will answer with. There is no server yet, so past an id each one's fields are open.
 * Give a record its real fields when its data exists.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- the fields aren't known yet
type OpenRecord<Name extends string> = { __typename: Name; id: string; [field: string]: any };

export type ActivityFeed = OpenRecord<"ActivityFeed">;
export type AdminEdit = OpenRecord<"AdminEdit">;
export type CatalogEntity = OpenRecord<"CatalogEntity">;
export type CatalogEntityItem = OpenRecord<"CatalogEntityItem">;
export type CatalogEntitySummary = OpenRecord<"CatalogEntitySummary">;
export type ChangeResult = OpenRecord<"ChangeResult">;
export type ComponentIncidents = OpenRecord<"ComponentIncidents">;
export type DeployList = OpenRecord<"DeployList">;
export type DeployResult = OpenRecord<"DeployResult">;
export type DocComment = OpenRecord<"DocComment">;
export type DocPage = OpenRecord<"DocPage">;
export type Emoji = OpenRecord<"Emoji">;
export type EmojiCatalog = OpenRecord<"EmojiCatalog">;
export type EmojiSummary = OpenRecord<"EmojiSummary">;
export type FeedLine = OpenRecord<"FeedLine">;
export type FeedLines = OpenRecord<"FeedLines">;
export type GitHubItem = OpenRecord<"GitHubItem">;
export type GraffitiEvent = OpenRecord<"GraffitiEvent">;
export type HomeFeed = OpenRecord<"HomeFeed">;
export type IncidentBoard = OpenRecord<"IncidentBoard">;
export type JiraHome = OpenRecord<"JiraHome">;
export type JiraIssue = OpenRecord<"JiraIssue">;
export type JiraList = OpenRecord<"JiraList">;
export type JsonResult = OpenRecord<"JsonResult">;
export type NewsFeed = OpenRecord<"NewsFeed">;
export type NewsItem = OpenRecord<"NewsItem">;
export type NewsLinkPreview = OpenRecord<"NewsLinkPreview">;
export type NewsSeries = OpenRecord<"NewsSeries">;
export type Notification = OpenRecord<"Notification">;
export type NotificationFeed = OpenRecord<"NotificationFeed">;
export type NotifiedEvent = OpenRecord<"NotifiedEvent">;
export type OnCall = OpenRecord<"OnCall">;
export type OutsideInbox = OpenRecord<"OutsideInbox">;
export type OutsideNotification = OpenRecord<"OutsideNotification">;
export type Person = OpenRecord<"Person">;
export type PersonSummary = OpenRecord<"Person">;
export type PersonWithTeam = OpenRecord<"Person">;
export type Reactions = OpenRecord<"Reactions">;
export type Team = OpenRecord<"Team">;
export type TeamLead = OpenRecord<"TeamLead">;
export type TeamSummary = OpenRecord<"Team">;
export type Viewer = OpenRecord<"Viewer">;
export type WikiEdits = OpenRecord<"WikiEdits">;
export type WikiLinkEntity = OpenRecord<"WikiLinkEntity">;
export type WikiSpace = OpenRecord<"WikiSpace">;
export type WorkspaceResult = OpenRecord<"WorkspaceResult">;
