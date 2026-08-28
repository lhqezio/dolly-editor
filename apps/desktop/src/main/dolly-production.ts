import { promises as fs } from "node:fs";
import path from "node:path";
import {
  dollyProductionSummarySchema,
  dollyProjectManifestSchema,
  dollyTakeManifestSchema,
  type DollyProductionSummary,
} from "../shared/dolly-production";

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_TAKE_MANIFESTS = 4096;
const PACKAGE_EXTENSION = ".dollyproduction";

async function readBoundedJson(filePath: string): Promise<unknown> {
  const stat = await fs.lstat(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`${path.basename(filePath)} must be a regular file.`);
  }
  if (stat.size > MAX_MANIFEST_BYTES) {
    throw new Error(`${path.basename(filePath)} exceeds the 64 KiB manifest limit.`);
  }
  const content = await fs.readFile(filePath, "utf8");
  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new Error(`${path.basename(filePath)} is not valid JSON.`);
  }
}

function assertPackageRelativeAssetPath(relativePath: string): string[] {
  if (
    path.isAbsolute(relativePath) ||
    relativePath.includes("\\") ||
    relativePath.includes("\0")
  ) {
    throw new Error(`Unsafe recording path: ${relativePath}`);
  }
  const components = relativePath.split("/");
  if (
    components[0] !== "Recordings" ||
    components.some((component) => !component || component === "." || component === "..")
  ) {
    throw new Error(`Recording paths must remain inside Recordings/: ${relativePath}`);
  }
  return components;
}

function isInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

async function inspectAsset(
  packageRoot: string,
  asset: ReturnType<typeof dollyTakeManifestSchema.parse>["assets"][number],
) {
  const components = assertPackageRelativeAssetPath(asset.relative_path);
  const candidate = path.join(packageRoot, ...components);
  const stat = await fs.lstat(candidate);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`Recording asset must be a regular file: ${asset.relative_path}`);
  }
  const realPath = await fs.realpath(candidate);
  if (!isInside(packageRoot, realPath)) {
    throw new Error(`Recording asset escapes the production package: ${asset.relative_path}`);
  }
  return {
    id: asset.id,
    role: asset.role,
    sourceId: asset.source_id ?? null,
    label: asset.label,
    relativePath: asset.relative_path,
    absolutePath: realPath,
    container: asset.container,
    videoCodec: asset.video_codec,
    audioCodec: asset.audio_codec ?? null,
    partial: asset.partial,
    expectedBytes: asset.bytes ?? null,
    actualBytes: stat.size,
  };
}

export function isDollyProductionPath(candidate: string): boolean {
  return path.extname(candidate).toLowerCase() === PACKAGE_EXTENSION;
}

export async function inspectDollyProduction(
  requestedPath: string,
): Promise<DollyProductionSummary> {
  const absolutePath = path.resolve(requestedPath);
  if (!isDollyProductionPath(absolutePath)) {
    throw new Error("Expected a .dollyproduction package.");
  }

  const rootStat = await fs.lstat(absolutePath);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error("A Dolly Production must be a package directory, not a symlink.");
  }
  const packageRoot = await fs.realpath(absolutePath);
  const project = dollyProjectManifestSchema.parse(
    await readBoundedJson(path.join(packageRoot, "Project.json")),
  );

  const recordingsPath = path.join(packageRoot, project.recordings_directory);
  const recordingsStat = await fs.lstat(recordingsPath);
  if (recordingsStat.isSymbolicLink() || !recordingsStat.isDirectory()) {
    throw new Error("Recordings must be a regular directory inside the package.");
  }
  const recordingsRealPath = await fs.realpath(recordingsPath);
  if (!isInside(packageRoot, recordingsRealPath)) {
    throw new Error("The Recordings directory escapes the production package.");
  }

  const entries = await fs.readdir(recordingsRealPath, { withFileTypes: true });
  const takeFiles = entries
    .filter((entry) => entry.isFile() && /^Take-[0-9a-f-]{36}\.json$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  if (takeFiles.length > MAX_TAKE_MANIFESTS) {
    throw new Error("The production contains too many Take manifests.");
  }

  const takes = [];
  for (const filename of takeFiles) {
    const take = dollyTakeManifestSchema.parse(
      await readBoundedJson(path.join(recordingsRealPath, filename)),
    );
    if (take.project_id !== project.project_id) {
      throw new Error(`${filename} belongs to a different Dolly Production.`);
    }
    if (filename !== `Take-${take.recording_set_id}.json`) {
      throw new Error(`${filename} does not match its recording-set identity.`);
    }
    const liveCuts = take.assets.filter((asset) => asset.role === "live_cut");
    const sources = take.assets.filter((asset) => asset.role === "source");
    if (liveCuts.length !== 1 || sources.length < 1 || sources.length > 4) {
      throw new Error(`${filename} must contain one Live Cut and one to four source assets.`);
    }
    const assetIds = new Set(take.assets.map((asset) => asset.id));
    if (assetIds.size !== take.assets.length) {
      throw new Error(`${filename} contains duplicate asset identifiers.`);
    }
    const assets = [];
    for (const asset of take.assets) {
      assets.push(await inspectAsset(packageRoot, asset));
    }
    takes.push({
      id: take.take_id,
      sessionId: take.session_id,
      recordingSetId: take.recording_set_id,
      ordinal: take.ordinal,
      startedAt: take.started_at,
      endedAt: take.ended_at ?? null,
      markedForRetake: take.marked_for_retake,
      assets,
    });
  }

  return dollyProductionSummarySchema.parse({
    packagePath: packageRoot,
    project: {
      id: project.project_id,
      title: project.title,
      variant: project.variant,
      revision: project.revision,
    },
    takes: takes.sort((left, right) => left.ordinal - right.ordinal),
  });
}
