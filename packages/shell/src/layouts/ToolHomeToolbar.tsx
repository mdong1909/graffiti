// The toolbar lives in @graffiti/ui, so pages in packages the shell depends on (the admin
// package's audit log) can draw it too; the layouts keep exporting it beside `ToolHomePage`.
export { ToolHomeToolbar } from "@graffiti/ui/ToolHomeToolbar";
