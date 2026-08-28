import { describe, expect, it } from "vitest";
import { parseDollyEditPlan } from "./index";

const LIVE = "11111111-1111-4111-8111-111111111111";
const CAMERA = "22222222-2222-4222-8222-222222222222";

function validPlan() {
  return {
    schema: "com.dolly.edit-plan",
    schema_version: 1,
    edit_id: "33333333-3333-4333-8333-333333333333",
    project_id: "44444444-4444-4444-8444-444444444444",
    take_id: "55555555-5555-4555-8555-555555555555",
    recording_set_id: "66666666-6666-4666-8666-666666666666",
    revision: 1,
    created_at: "2026-08-28T12:00:00.000Z",
    updated_at: "2026-08-28T12:00:00.000Z",
    producer: { app: "Dolly Editor", version: "0.1.0-alpha.1" },
    capabilities: { required: ["core.timeline.v1"], optional: [] },
    timebase: { ticks_per_second: 30_000 },
    assets: [
      {
        id: LIVE,
        role: "live_cut",
        source_id: null,
        relative_path: "Recordings/live.mov",
        sha256: null,
      },
      {
        id: CAMERA,
        role: "source",
        source_id: "cam_a",
        relative_path: "Recordings/camera-a.mov",
        sha256: null,
      },
    ],
    video: {
      duration_ticks: 60_000,
      segments: [
        {
          id: "77777777-7777-4777-8777-777777777777",
          source_asset_id: CAMERA,
          source_in_ticks: 0,
          source_out_ticks: 60_000,
          destination_start_ticks: 0,
          duration_ticks: 60_000,
          transition_in: "cut",
          reason: null,
          confidence: null,
        },
      ],
    },
    audio: { policy: "live_cut_continuous", source_asset_id: LIVE },
    provenance: {
      origin: "manual",
      generator: "user",
      model: null,
      evidence_revision: null,
    },
    editor_extension: null,
  };
}

describe("DollyEditPlan v1", () => {
  it("accepts a contiguous, fixed-speed edit", () => {
    expect(parseDollyEditPlan(validPlan()).video.duration_ticks).toBe(60_000);
  });

  it("rejects package path traversal", () => {
    const plan = structuredClone(validPlan());
    plan.assets[1].relative_path = "Recordings/../secret.mov";
    expect(() => parseDollyEditPlan(plan)).toThrow(/package-relative path/);
  });

  it("rejects timeline gaps", () => {
    const plan = structuredClone(validPlan());
    plan.video.segments[0].destination_start_ticks = 1;
    expect(() => parseDollyEditPlan(plan)).toThrow(/ordered and contiguous/);
  });
});
