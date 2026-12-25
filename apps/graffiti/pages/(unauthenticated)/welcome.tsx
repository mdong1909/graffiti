import { WhatsappNumberForm } from "~/client/account/whatsapp-number-form";

import type { Props } from "./welcome.server";

export default function Welcome({ returnTo }: Props) {
  return <WhatsappNumberForm returnTo={returnTo} />;
}
