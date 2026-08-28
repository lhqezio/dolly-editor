import { z } from "zod";

const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
const ticks = z.number().int().nonnegative().safe();
const positiveTicks = z.number().int().positive().safe();

const packageRelativePath = z.string().min(1).max(4096).refine((value) => {
  if (value.startsWith("/") || value.includes("\\") || value.includes("\0")) return false;
  const parts = value.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}, "Expected a safe package-relative path.");

export const dollyEditAssetSchema = z
  .object({
    id: uuid,
    role: z.enum(["live_cut", "source"]),
    source_id: z.string().min(1).max(64).nullable(),
    relative_path: packageRelativePath,
    sha256: z.string().regex(/^[0-9a-f]{64}$/).nullable(),
  })
  .strict();

export const dollyEditSegmentSchema = z
  .object({
    id: uuid,
    source_asset_id: uuid,
    source_in_ticks: ticks,
    source_out_ticks: positiveTicks,
    destination_start_ticks: ticks,
    duration_ticks: positiveTicks,
    transition_in: z.enum(["cut", "cross_dissolve", "dip_to_black"]),
    reason: z.string().min(1).max(500).nullable(),
    confidence: z.number().min(0).max(1).nullable(),
  })
  .strict()
  .superRefine((segment, context) => {
    if (segment.source_out_ticks <= segment.source_in_ticks) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["source_out_ticks"],
        message: "source_out_ticks must be after source_in_ticks.",
      });
    }
    if (segment.source_out_ticks - segment.source_in_ticks !== segment.duration_ticks) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["duration_ticks"],
        message: "Version 1 segments are fixed-speed and must preserve source duration.",
      });
    }
  });

export const dollyEditPlanSchema = z
  .object({
    schema: z.literal("com.dolly.edit-plan"),
    schema_version: z.literal(1),
    edit_id: uuid,
    project_id: uuid,
    take_id: uuid,
    recording_set_id: uuid,
    revision: z.number().int().positive().safe(),
    created_at: z.string().datetime({ offset: true }),
    updated_at: z.string().datetime({ offset: true }),
    producer: z
      .object({
        app: z.literal("Dolly Editor"),
        version: z.string().min(1).max(64),
      })
      .strict(),
    capabilities: z
      .object({
        required: z.array(z.string().min(1).max(100)).max(64),
        optional: z.array(z.string().min(1).max(100)).max(64),
      })
      .strict(),
    timebase: z
      .object({
        ticks_per_second: z.number().int().positive().max(1_000_000_000),
      })
      .strict(),
    assets: z.array(dollyEditAssetSchema).min(2).max(64),
    video: z
      .object({
        duration_ticks: ticks,
        segments: z.array(dollyEditSegmentSchema).max(100_000),
      })
      .strict(),
    audio: z
      .object({
        policy: z.literal("live_cut_continuous"),
        source_asset_id: uuid,
      })
      .strict(),
    provenance: z
      .object({
        origin: z.enum(["manual", "live_cut", "autonomous"]),
        generator: z.string().min(1).max(200),
        model: z.string().min(1).max(200).nullable(),
        evidence_revision: z.number().int().nonnegative().safe().nullable(),
      })
      .strict(),
    editor_extension: z
      .object({
        format: z.literal("openreel"),
        version: z.string().min(1).max(64),
        relative_path: packageRelativePath,
        preview_relative_path: packageRelativePath.nullable(),
      })
      .strict()
      .nullable(),
  })
  .strict()
  .superRefine((plan, context) => {
    const assetIds = new Set(plan.assets.map((asset) => asset.id));
    if (assetIds.size !== plan.assets.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["assets"], message: "Asset IDs must be unique." });
    }
    if (!assetIds.has(plan.audio.source_asset_id)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["audio", "source_asset_id"],
        message: "The audio source is not declared in assets.",
      });
    }
    const audioAsset = plan.assets.find((asset) => asset.id === plan.audio.source_asset_id);
    if (audioAsset?.role !== "live_cut") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["audio", "source_asset_id"],
        message: "Version 1 requires continuous Live Cut audio.",
      });
    }

    let cursor = 0;
    for (const [index, segment] of plan.video.segments.entries()) {
      if (!assetIds.has(segment.source_asset_id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["video", "segments", index, "source_asset_id"],
          message: "The segment source is not declared in assets.",
        });
      }
      if (segment.destination_start_ticks !== cursor) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["video", "segments", index, "destination_start_ticks"],
          message: "Version 1 video segments must be ordered and contiguous.",
        });
      }
      cursor = segment.destination_start_ticks + segment.duration_ticks;
    }
    if (cursor !== plan.video.duration_ticks) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["video", "duration_ticks"],
        message: "Video duration must equal the end of the final segment.",
      });
    }
  });

export type DollyEditPlan = z.infer<typeof dollyEditPlanSchema>;

export function parseDollyEditPlan(value: unknown): DollyEditPlan {
  return dollyEditPlanSchema.parse(value);
}
