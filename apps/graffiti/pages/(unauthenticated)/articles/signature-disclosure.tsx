import { Box, Typography, Button } from "@mantine/core";
import { Link } from "@void/react";

import { SignatureDisclosureText } from "~/tools/esignature/signing/signature-disclosure-text";

import classes from "~/client/auth/auth-page.module.css";

export default function SignatureDisclosure() {
  return (
    <div>
      <Typography className={classes.prose} renderRoot={(props) => <article {...props} />}>
        <SignatureDisclosureText />
      </Typography>

      <Box mt="xl">
        <Button component={Link} href="/">
          Back home
        </Button>
      </Box>
    </div>
  );
}
