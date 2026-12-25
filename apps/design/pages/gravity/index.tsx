import { ScreenshotTile } from "@graffiti/ui/ScreenshotTile";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Group, Stack, Title } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../src/components/page-column";
import {
  getGravityShotSrc,
  GRAVITY_AREAS,
  GRAVITY_DEVICES,
  GRAVITY_SCHEMES,
} from "../../src/gravity/screens";
import { ScreenshotViewer } from "../../src/gravity/screenshot-viewer";
import type { OpenShot } from "../../src/gravity/screenshot-viewer";

export default function GravityPage() {
  const [shot, setShot] = useState<OpenShot | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  const openShot = (next: OpenShot) => {
    setShot(next);
    setIsViewerOpen(true);
  };

  return (
    <PageColumn
      size={1080}
      title="Gravity"
      description="Screenshots of gravity, whose design language Graffiti follows, with its demo’s made-up company. They follow this page’s light or dark mode. Open one to see it larger, then use the left and right arrow keys to move between screens."
    >
      <Sections>
        {GRAVITY_AREAS.map((area) => (
          <Section key={area.title} title={area.title}>
            <Group align="flex-start" gap="xl">
              {area.screens.map(({ slug, title }) => (
                <Stack key={slug} gap="xs">
                  <Title order={3} size="h5">
                    {title}
                  </Title>
                  {GRAVITY_SCHEMES.map((scheme) => (
                    <Group
                      key={scheme}
                      align="flex-end"
                      gap="sm"
                      lightHidden={scheme === "dark"}
                      darkHidden={scheme === "light"}
                    >
                      {GRAVITY_DEVICES.map(({ device, width }) => {
                        const src = getGravityShotSrc(slug, device, scheme);

                        return (
                          <ScreenshotTile
                            key={device}
                            src={src}
                            href={src}
                            onOpen={() => openShot({ slug, device })}
                            device={device}
                            width={width}
                            scheme={scheme}
                            size="lg"
                          />
                        );
                      })}
                    </Group>
                  ))}
                </Stack>
              ))}
            </Group>
          </Section>
        ))}
      </Sections>

      <ScreenshotViewer
        opened={isViewerOpen}
        shot={shot}
        onChange={setShot}
        onClose={() => setIsViewerOpen(false)}
      />
    </PageColumn>
  );
}
