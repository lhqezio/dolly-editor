import { describe, expect, it } from "vitest";
import { buildMenuTemplate } from "./app-menu";

describe("Dolly Editor application menu", () => {
  it("uses Dolly's product identity on macOS", () => {
    const menu = buildMenuTemplate("darwin");
    expect(menu[0].label).toBe("Dolly Editor");
    expect(menu[0].submenu?.[0].label).toBe("About Dolly Editor");
  });

  it("makes Dolly Productions the primary open action", () => {
    const file = buildMenuTemplate("darwin").find((item) => item.label === "File");
    expect(file?.submenu).toContainEqual(
      expect.objectContaining({
        label: "Open Dolly Production…",
        accelerator: "CmdOrCtrl+O",
        actionId: "openDollyProduction",
      }),
    );
  });
});
