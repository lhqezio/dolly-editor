# Dolly Editor distribution

Public distribution is intentionally disabled during the interoperability
bootstrap. The repository contains no inherited update host, upload workflow,
Apple signing identity, or notarization team.

## Local unsigned build

```bash
pnpm --filter @openreel/desktop fetch:ffmpeg
pnpm --filter @openreel/desktop build
cd apps/desktop
pnpm exec electron-builder --mac --publish never -c.mac.identity=null
```

The resulting artifact is named `Dolly-Editor-<version>-<arch>.dmg` and uses
bundle ID `com.dolly.editor`.

## Release prerequisites

Do not publish a binary until all of the following are complete:

- A Dolly-owned Apple Developer team, Developer ID certificate, notarization
  credentials, support contact, privacy statement, and HTTPS download origin.
- A reviewed FFmpeg/Blender distribution decision and complete corresponding-
  source obligations described in `LICENSES/`.
- A signed update feed owned by Dolly. Updates remain off unless
  `DOLLY_ENABLE_AUTO_UPDATE=1` and `DOLLY_UPDATE_URL` are supplied.
- A network-egress audit proving no request uses upstream OpenReel services.
- Round-trip fixtures proving Editor leaves Studio manifests and recordings
  byte-for-byte unchanged.

Signing and notarization values must come from CI secrets. Do not commit an
identity, team ID, certificate, API key, or update host to this repository.
