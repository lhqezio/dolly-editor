import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDollyProduction } from "./dolly-production";
import { useDollyProductionStore } from "../stores/dolly-production-store";
import { useProjectStore } from "../stores/project-store";
import type { DollyProductionSummary } from "../types/global";

const summary: DollyProductionSummary = {
  packagePath: "/tmp/Sample.dollyproduction",
  project: {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Sample Production",
    variant: "production",
    revision: 1,
  },
  takes: [],
};

beforeEach(() => {
  useDollyProductionStore.getState().detach();
  useProjectStore.setState({ hasOpenProject: false });
  window.dolly = {
    production: {
      choose: vi.fn(async () => summary.packagePath),
      inspect: vi.fn(async () => summary),
      onOpen: vi.fn(() => () => {}),
    },
  };
});

afterEach(() => {
  delete window.dolly;
  vi.restoreAllMocks();
});

describe("openDollyProduction", () => {
  it("attaches the validated package and uses Dolly's project identity", async () => {
    const result = await openDollyProduction();
    expect(result).toEqual(summary);
    expect(useDollyProductionStore.getState().activeProduction).toEqual(summary);
    expect(useProjectStore.getState().project.id).toBe(summary.project.id);
    expect(useProjectStore.getState().project.name).toBe(summary.project.title);
  });

  it("honors cancellation from the package picker", async () => {
    vi.mocked(window.dolly!.production.choose).mockResolvedValueOnce(null);
    expect(await openDollyProduction()).toBeNull();
    expect(useDollyProductionStore.getState().activeProduction).toBeNull();
  });
});
