import type { DollyProductionSummary } from "../types/global";
import { useDollyProductionStore } from "../stores/dolly-production-store";
import { useProjectStore } from "../stores/project-store";

function bridge() {
  const production = window.dolly?.production;
  if (!production) {
    throw new Error("Dolly Production packages are available in the desktop app.");
  }
  return production;
}

export async function openDollyProduction(
  productionPath?: string,
): Promise<DollyProductionSummary | null> {
  const productionBridge = bridge();
  const selectedPath = productionPath ?? (await productionBridge.choose());
  if (!selectedPath) return null;

  const current = useProjectStore.getState();
  if (
    current.hasOpenProject &&
    !window.confirm("Opening a Dolly Production replaces the current editor workspace. Continue?")
  ) {
    return null;
  }

  const summary = await productionBridge.inspect(selectedPath);
  const store = useProjectStore.getState();
  store.createNewProject(summary.project.title);
  const blankProject = useProjectStore.getState().project;
  useProjectStore.getState().loadProject({
    ...blankProject,
    id: summary.project.id,
    name: summary.project.title,
  });
  useDollyProductionStore.getState().attach(summary);
  return summary;
}
