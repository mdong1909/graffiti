import { useRouter } from "@void/react";

import { BidPage, BidLinkEnded } from "../../../src/tools/tenders/bid-page";
import { DECLINE_PARAM } from "../../../src/tools/tenders/paths";
import type { Props } from "./[token].server";

export default function VendorBidPage(props: Props) {
  const router = useRouter();

  if (props.tender === null) {
    return <BidLinkEnded />;
  }

  return (
    <BidPage
      key={props.token}
      {...props}
      asksToDecline={router.query.has(DECLINE_PARAM)}
      onChanged={async () => {
        await router.refresh();
      }}
    />
  );
}
