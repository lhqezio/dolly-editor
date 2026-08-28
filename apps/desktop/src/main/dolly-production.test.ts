import { afterEach, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { inspectDollyProduction, isDollyProductionPath } from "./dolly-production";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const RECORDING_SET_ID = "33333333-3333-4333-8333-333333333333";
const TAKE_ID = "44444444-4444-4444-8444-444444444444";
const LIVE_ASSET_ID = "55555555-5555-4555-8555-555555555555";
const SOURCE_ASSET_ID = "66666666-6666-4666-8666-666666666666";

const temporaryRoots: string[] = [];

async function makeFixture(options: {
  extraProjectField?: boolean;
  sourcePath?: string;
} = {}): Promise<string> {
  const temporaryRoot = await fs.mkdtemp(path.join(os.tmpdir(), "dolly-editor-test-"));
  temporaryRoots.push(temporaryRoot);
  const packagePath = path.join(temporaryRoot, "Sample.dollyproduction");
  const recordingsPath = path.join(packagePath, "Recordings");
  await fs.mkdir(recordingsPath, { recursive: true, mode: 0o700 });

  const project: Record<string, unknown> = {
    schema_version: 1,
    variant: "production",
    project_id: PROJECT_ID,
    revision: 1,
    title: "Sample Production",
    draft: {},
    created_at: 800_000_000,
    updated_at: 800_000_001,
    recordings_directory: "Recordings",
  };
  if (options.extraProjectField) project.unexpected = true;
  await fs.writeFile(path.join(packagePath, "Project.json"), JSON.stringify(project), {
    mode: 0o600,
  });

  const liveName = `Dolly-${RECORDING_SET_ID}-live.mov`;
  const sourceName = `Dolly-${RECORDING_SET_ID}-camera-a.mov`;
  await fs.writeFile(path.join(recordingsPath, liveName), "live", { mode: 0o600 });
  await fs.writeFile(path.join(recordingsPath, sourceName), "source", { mode: 0o600 });

  const take = {
    schema_version: 1,
    project_id: PROJECT_ID,
    session_id: SESSION_ID,
    recording_set_id: RECORDING_SET_ID,
    take_id: TAKE_ID,
    ordinal: 1,
    started_at: "2026-08-28T12:00:00.000Z",
    ended_at: "2026-08-28T12:00:10.000Z",
    marked_for_retake: false,
    assets: [
      {
        id: LIVE_ASSET_ID,
        role: "live_cut",
        label: "Live Cut",
        relative_path: `Recordings/${liveName}`,
        container: "mov",
        video_codec: "h264",
        audio_codec: "aac",
        partial: false,
        bytes: 4,
      },
      {
        id: SOURCE_ASSET_ID,
        role: "source",
        source_id: "cam_a",
        label: "Camera A",
        relative_path: options.sourcePath ?? `Recordings/${sourceName}`,
        container: "mov",
        video_codec: "h264",
        audio_codec: "aac",
        partial: false,
        bytes: 6,
      },
    ],
  };
  await fs.writeFile(
    path.join(recordingsPath, `Take-${RECORDING_SET_ID}.json`),
    JSON.stringify(take),
    { mode: 0o600 },
  );
  return packagePath;
}

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })),
  );
});

describe("inspectDollyProduction", () => {
  it("returns a bounded summary for a valid Studio package", async () => {
    const packagePath = await makeFixture();
    const result = await inspectDollyProduction(packagePath);

    expect(result.project).toEqual({
      id: PROJECT_ID,
      title: "Sample Production",
      variant: "production",
      revision: 1,
    });
    expect(result.takes).toHaveLength(1);
    expect(result.takes[0].assets.map((asset) => asset.role)).toEqual([
      "live_cut",
      "source",
    ]);
  });

  it("rejects unknown Project.json fields just like Studio", async () => {
    const packagePath = await makeFixture({ extraProjectField: true });
    await expect(inspectDollyProduction(packagePath)).rejects.toThrow();
  });

  it("rejects an asset path that escapes Recordings", async () => {
    const packagePath = await makeFixture({ sourcePath: "Recordings/../outside.mov" });
    await expect(inspectDollyProduction(packagePath)).rejects.toThrow(/remain inside Recordings/);
  });

  it("rejects a package symlink", async () => {
    const packagePath = await makeFixture();
    const linkedPath = path.join(path.dirname(packagePath), "Linked.dollyproduction");
    await fs.symlink(packagePath, linkedPath);
    await expect(inspectDollyProduction(linkedPath)).rejects.toThrow(/not a symlink/);
  });
});

describe("isDollyProductionPath", () => {
  it("matches the package extension case-insensitively", () => {
    expect(isDollyProductionPath("/tmp/Show.dollyproduction")).toBe(true);
    expect(isDollyProductionPath("/tmp/Show.DOLLYPRODUCTION")).toBe(true);
    expect(isDollyProductionPath("/tmp/Show.oreel")).toBe(false);
  });
});
