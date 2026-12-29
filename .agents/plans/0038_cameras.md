---
date: 2026-12-30
title: Watch the estate's cameras from the map, and be told what matters
status: proposed. The sketches wait for the owner's pick, and nothing here is approved to build, buy or deploy
---

## Goal

A camera on the map ([`0027`](0027_estate-map.md)) is only a pin today. Pressing it should play its live picture, an AI should tell people what needs a look, and the few seconds that matter should be kept.

**Done when** a member can press a camera on the map and watch it live, is told within a minute or two when something needs a look, and can open the saved clip and turn it into an issue.

This is not an alarm system. The AI will miss things and be wrong, so it never replaces guards, fire detectors or a call to the emergency services, and the app says so.

## Owner decisions (2026-12-30)

1. The estate has a recorder on site. Its brand and model aren't known yet.
2. Whether a small computer can be put on the camera network still has to be checked. The plan assumes one, and keeps it replaceable.
3. For now agents, council members and admins can all watch. Contractors can't.
4. The AI looks for all four: safety, security, upkeep and everyday highlights.

## To decide

- **Live video:** beside the map (B) or a wall of cameras (C). In the design app, at `/tools/map`.
- **What cameras notice:** on the map (B) or a day's clips (C). Same place.

## How it would work

```
Cameras → recorder ──RTSP──▶ gateway (small computer on site)
                                │  watches the low-resolution streams for movement, people, vehicles
                                │
                                ├─ live, only while someone watches ──▶ video relay ──▶ browser
                                ├─ stills of a moment ──▶ Graffiti ──▶ Workers AI ──▶ bell, Issues
                                └─ the clip, once it's worth keeping ──▶ Graffiti's storage (R2)
```

### The gateway

- It only makes outgoing connections. No port is opened to the internet, and the recorder's password never leaves the site.
- It reads the recorder over RTSP, which most brands offer. Existing open-source parts cover most of it: [Frigate](https://docs.frigate.video/) finds people, vehicles and movement in chosen zones and cuts short clips, and [go2rtc](https://github.com/AlexxIT/go2rtc) turns RTSP into what a browser plays. Ours is a small program between them and Graffiti.
- The recorder keeps the full recording, as now. Continuous footage never goes to the cloud.
- Each gateway has its own token, kept hashed and revocable, that can only answer for its own estate's cameras.
- If a computer can't go on site, the same requests to Graffiti can be made by whatever can reach the recorder. Reaching it from the internet directly is not an option.

### Live video

- Nothing is sent until someone presses a camera, and it stops shortly after the last person leaves.
- The browser gets a short-lived pass for one camera after Graffiti checks who is asking. Every view is recorded: who, which camera, from when to when.
- The relay to try first is [Cloudflare Realtime](https://developers.cloudflare.com/realtime/sfu/pricing/). Sending to it is free, and watching costs $0.05 per GB after 1,000 GB a month. At 1 Mbps that allowance is about 2,200 hours of watching.
- Browsers differ in whether they play H.265 over WebRTC, so the recorder's second stream should be set to H.264. Otherwise the gateway has to convert it, which needs a stronger computer.

### What the AI does

Three steps, each cheaper than sending everything to the next:

1. **On site:** movement, people and vehicles in zones and hours an admin sets. Most footage stops here.
2. **Clef-flash**, which the app uses already, answers fixed yes/no questions about up to four stills: is there smoke, is someone lying on the ground, is something blocking the lift. A score under the question's threshold is dropped.
3. **Gemma**, also in use, writes the title and sentence for what is left.

| Kind       | Examples                                                                | Who hears, and how               |
| ---------- | ----------------------------------------------------------------------- | -------------------------------- |
| Safety     | Smoke, flooding, someone lying on the ground, the pool after closing    | The bell, at once                |
| Security   | A restricted area or odd hour, a gate left open, a camera gone or moved | The bell, at once                |
| Upkeep     | Dumped items, a blocked fire lane or ramp, a spill                      | The bell, with an issue to draft |
| Highlights | Deliveries, contractors' vans, a busy facility                          | Once a day, together             |

- **It never says who.** No face recognition, number plates, or guesses at age, race or whether someone lives there. It describes what can be seen. The prompts say so, and the answer's schema has no place for it.
- It has no tools. Words in a picture, such as a sign, can't make it do anything. Drafting an issue is a person's choice, and nothing is posted until they post it.
- "Not a problem" is kept with the moment, to set the thresholds by.
- The same thing at the same camera is one moment until it ends, not one a minute.
- It starts silent: a week or two of moments shown only to admins, to count false alarms before anyone's bell rings.

### Records

| Table           | Holds                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| `CameraGateway` | An estate's gateway: its hashed token, and when it was last heard from                                    |
| `CameraFeed`    | A camera the gateway offers, and the map pin it belongs to                                                |
| `CameraMoment`  | What was noticed: kind, title, when, scores, the clip's key, who answered and how, and when it is deleted |
| `CameraView`    | Who watched which camera or clip, and when                                                                |

- A feed points at a pin and isn't part of the map file, so a downloaded map never holds anything about the video.
- Nothing about a moment goes in the activity, because an event can never be deleted and a clip must be.

### Permissions

| Permission       | Allows                                     | Who                    |
| ---------------- | ------------------------------------------ | ---------------------- |
| `cameras.watch`  | Watch live, open clips, answer a moment    | Admin, agents, council |
| `cameras.manage` | Connect a gateway, set zones, hours, rules | Admin                  |

They're separate from `map.view`, so watching can be narrowed later without hiding the map.

## Privacy

The estate appears to be in Singapore, so its management corporation has duties under the PDPA for this footage. Read the [guidelines for management corporations](https://www.pdpc.gov.sg/-/media/files/pdpc/pdf-files/advisory-guidelines/advisory-guidelines-for-management-corporations-17-may-2022.pdf) and get advice before switching on the AI. This plan isn't legal advice.

- Check that the notices at the cameras and the estate's privacy policy cover remote viewing and automated analysis, not only recording.
- Clips are deleted after 30 days unless kept, and keeping one asks why. Someone's request for footage must be able to stop a deletion.
- Clips are private in storage, served by a route that checks `cameras.watch` each time, and never by a public link.
- No camera that looks into a home, toilet or changing room is connected. An admin confirms this for each.
- `SECURITY.md` changes with each step.

## Steps

Each is a pull request or more, with its tests.

1. **Pick the sketches.** Nothing is built before this.
2. **Prove the video**, before any table. With a test stream made by `ffmpeg`, check that a picture gets from RTSP through the relay to Chrome, Safari and a phone, and that the relay works from a Void app. Then the same with the real recorder. If the relay doesn't work out, try HLS through the gateway.
3. **Live.** The gateway, its tables and permissions, connecting a camera to its pin, watching, the record of views, and the bell when a camera goes quiet.
4. **Moments, silently.** The on-site rules, the two AI steps, clips and their deletion, shown to admins only. Measure false alarms, and misses against staged events.
5. **Telling people.** The bell, drafting issues, the daily highlights.

## Needed from the owner

- The recorder's brand and model, how many cameras, and whether RTSP is on.
- Whether a small computer can go beside it, and the site's upload speed.
- A read-only login on the recorder, typed into the gateway on site and never sent in chat.

## Assumed, for the owner to check

- Clips are kept 30 days.
- Council members see everything agents do, clips included.
- No sound is sent or kept, even from cameras that record it.

## Not in this version

- Playing back the recorder's full history, or moving cameras remotely.
- Searching footage by describing it.
- Calling or messaging anyone outside the app.
