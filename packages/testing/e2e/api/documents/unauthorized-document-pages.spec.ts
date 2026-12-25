import { seedBlankDocument, seedCompletedDocument, seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs } from "../../fixtures/api-seeds";
import { findFileEditPath, findFilePath } from "../../fixtures/file-paths";
import { expect, test } from "../../fixtures/test";

const TITLE = "Confidential merger agreement";

test("[DOCUMENTS]: the document pages show an outsider nothing, whatever the document's status", async () => {
  const { user: owner, team } = await seedUser();
  const { user: signer } = await seedUser();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  const options = {
    createDocumentOptions: {
      title: TITLE,
    },
  };

  const documents = [
    await seedBlankDocument(owner, team.id, options),
    await seedPendingDocument(owner, team.id, [signer], options),
    await seedCompletedDocument(owner, team.id, [signer], options),
  ];

  const ownerApi = await apiSignInAs(owner, team);
  const outsiderApi = await apiSignInAs(outsider, outsiderTeam);
  const anonymousApi = await newAnonymousApi();

  for (const { id } of documents) {
    const oldPath = `/esignature/${id}`;

    for (const page of [
      await findFilePath(id),
      await findFileEditPath(id),
      oldPath,
      `${oldPath}/edit`,
      `${oldPath}/logs`,
    ]) {
      expect(await (await ownerApi.get(page)).text(), page).toContain(TITLE);
      expect(await (await outsiderApi.get(page)).text(), page).not.toContain(TITLE);

      const anonymousResponse = await anonymousApi.get(page);

      expect(new URL(anonymousResponse.url()).pathname, page).toBe("/signin");
    }
  }
});
