import { z } from "zod";

export const canonicalUuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

export const dollyProjectManifestSchema = z
  .object({
    schema_version: z.literal(1),
    variant: z.string().min(1).max(64),
    project_id: canonicalUuidSchema,
    revision: z.number().int().positive().safe(),
    title: z.string().min(1).max(200),
    draft: z.record(z.unknown()),
    created_at: z.union([z.number(), z.string()]),
    updated_at: z.union([z.number(), z.string()]),
    recordings_directory: z.literal("Recordings"),
  })
  .strict();

export const dollyTakeAssetSchema = z
  .object({
    id: canonicalUuidSchema,
    role: z.enum(["live_cut", "source"]),
    source_id: z.string().min(1).max(64).nullable().optional(),
    label: z.string().min(1).max(200),
    relative_path: z.string().min(1).max(4096),
    container: z.string().min(1).max(32),
    video_codec: z.string().min(1).max(64),
    audio_codec: z.string().min(1).max(64).nullable().optional(),
    partial: z.boolean(),
    bytes: z.number().int().nonnegative().safe().nullable().optional(),
  })
  .strict()
  .superRefine((asset, context) => {
    if (asset.role === "source" && !asset.source_id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["source_id"],
        message: "A source asset requires source_id.",
      });
    }
    if (asset.role === "live_cut" && asset.source_id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["source_id"],
        message: "A Live Cut cannot declare source_id.",
      });
    }
  });

export const dollyTakeManifestSchema = z
  .object({
    schema_version: z.literal(1),
    project_id: canonicalUuidSchema,
    session_id: canonicalUuidSchema,
    recording_set_id: canonicalUuidSchema,
    take_id: canonicalUuidSchema,
    ordinal: z.number().int().positive().safe(),
    started_at: z.string().min(1).max(64),
    ended_at: z.string().min(1).max(64).nullable().optional(),
    marked_for_retake: z.boolean(),
    assets: z.array(dollyTakeAssetSchema).min(2).max(5),
  })
  .strict();

export const dollyProductionAssetSummarySchema = z.object({
  id: canonicalUuidSchema,
  role: z.enum(["live_cut", "source"]),
  sourceId: z.string().nullable(),
  label: z.string(),
  relativePath: z.string(),
  absolutePath: z.string(),
  container: z.string(),
  videoCodec: z.string(),
  audioCodec: z.string().nullable(),
  partial: z.boolean(),
  expectedBytes: z.number().int().nonnegative().nullable(),
  actualBytes: z.number().int().nonnegative(),
});

export const dollyProductionSummarySchema = z.object({
  packagePath: z.string(),
  project: z.object({
    id: canonicalUuidSchema,
    title: z.string(),
    variant: z.string(),
    revision: z.number().int().positive(),
  }),
  takes: z.array(
    z.object({
      id: canonicalUuidSchema,
      sessionId: canonicalUuidSchema,
      recordingSetId: canonicalUuidSchema,
      ordinal: z.number().int().positive(),
      startedAt: z.string(),
      endedAt: z.string().nullable(),
      markedForRetake: z.boolean(),
      assets: z.array(dollyProductionAssetSummarySchema),
    }),
  ),
});

export const dollyProductionPathArgsSchema = z.object({
  path: z.string().min(1).max(4096),
});

export type DollyProductionSummary = z.infer<typeof dollyProductionSummarySchema>;
