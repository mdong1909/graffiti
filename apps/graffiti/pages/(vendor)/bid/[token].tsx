import { useRouter } from "@void/react";

import { BidPage, BidLinkEnded } from "../../../src/tools/tenders/bid-page";
import type { Props } from "./[token].server";

export default function VendorBidPage(props: Props) {
  const router = useRouter();

  if (props.tender === null) {
    return <BidLinkEnded />;
  }

  return (
    <BidPage
      {...props}
      onSent={async () => {
        await router.refresh();
      }}
    />
  );
}
