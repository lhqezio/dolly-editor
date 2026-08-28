import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { DollyMark } from "./DollyMark";

describe("DollyMark", () => {
  it("renders the Dolly application artwork at the requested size", () => {
    const { getByAltText } = render(<DollyMark size={48} />);
    const mark = getByAltText("Dolly Editor");
    expect(mark.getAttribute("src")).toBe("/icons/icon-192.png");
    expect(mark.getAttribute("width")).toBe("48");
    expect(mark.getAttribute("height")).toBe("48");
  });
});
