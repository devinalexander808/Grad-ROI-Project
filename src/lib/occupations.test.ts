import { describe, expect, it } from "vitest";
import { BUSINESS_QUICK_PICKS, findOccupation } from "./occupations";

describe("BUSINESS_QUICK_PICKS (Build 8)", () => {
  it("are all verified seed jobs, listed once each", () => {
    expect(new Set(BUSINESS_QUICK_PICKS).size).toBe(BUSINESS_QUICK_PICKS.length);
    for (const soc of BUSINESS_QUICK_PICKS) expect(findOccupation(soc)).not.toBeNull();
  });
});
