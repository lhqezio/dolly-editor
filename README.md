# Dolly Editor

Dolly Editor is the post-production companion for Dolly Studio. It is a
standalone Electron application built from the full OpenReel editing stack,
with a Dolly-owned desktop identity and a strict `.dollyproduction` boundary.

> Status: early integration build. Package inspection and Studio handoff
> plumbing are implemented; source-media timeline hydration and edit round-trip
> persistence are the next milestones.

## What works now

- Dolly Editor product name, bundle ID, application origin, menus, installer
  names, PWA metadata, and Dolly artwork.
- `.dollyproduction` association plus Finder, command-line, File menu, and start
  screen opening paths.
- Read-only validation of Studio `Project.json`, Take manifests, and referenced
  recording assets.
- A connected Dolly project workspace that preserves the Studio project ID.
- Remote HTTP/WebSocket traffic denied by default in Electron.
- Crash uploads, updates, cloud/GPU integrations, and the local MCP server are
  opt-in rather than inherited from upstream.
- A strict `DollyEditPlan` v1 validator in `@dolly/production-format`.

## Ownership boundary

```text
Production.dollyproduction/
├── Project.json                 Studio-owned
├── Recordings/                  Studio-owned; immutable to Editor
├── Edits/                       Editor-owned
│   ├── Index.json
│   └── <edit-id>/
│       ├── Edit.json            portable DollyEditPlan
│       ├── OpenReel.json        full Editor timeline
│       └── Preview.mp4          optional compatibility preview
└── Exports/
```

Dolly Editor must never alter `Project.json`, Take manifests, or recording
files. Studio must preserve Editor extensions it cannot interpret.

## Development

Requirements: Node.js 18 or newer and pnpm 11.

```bash
pnpm install --frozen-lockfile
pnpm --filter @openreel/desktop typecheck
pnpm --filter @openreel/desktop test:run
pnpm --filter @openreel/desktop build
```

The internal `@openreel/*` workspace package names are intentionally retained
for now to keep upstream merges reviewable. They are not the shipped product
identity.

### Explicit remote-service switches

A normal build has no configured Dolly cloud endpoints. Remote functionality
requires `DOLLY_ENABLE_REMOTE_SERVICES=1` plus the relevant Dolly-owned HTTPS
URLs. Auto-update additionally requires `DOLLY_ENABLE_AUTO_UPDATE=1` and
`DOLLY_UPDATE_URL`. The local MCP bridge requires `DOLLY_ENABLE_MCP=1`.

## Upstream and licensing

Dolly Editor is derived from
[Augani/openreel-video](https://github.com/Augani/openreel-video), pinned at
baseline `2566c34e0f8ea22992a85f3ff16e048307b49365`. The original MIT license and
copyright notice are retained. See [NOTICE.md](NOTICE.md) and
`apps/desktop/LICENSES/` for attribution and optional sidecar obligations.
