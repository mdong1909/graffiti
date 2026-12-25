import { useHead } from "@void/react";
import type { ReactNode } from "react";

/** For vendors, who have no account: only what their link opens. */
export default function VendorLayout({ children }: { children: ReactNode }) {
  useHead({
    title: "Tender",
    meta: [
      { name: "robots", content: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
      // The address holds the vendor's link.
      { name: "referrer", content: "no-referrer" },
    ],
  });

  return <main>{children}</main>;
}
