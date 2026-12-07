import { describe, expect, it } from "vitest";
import { programLabel } from "./program-search";

const program = (code: string, title: string) => ({
  code,
  title,
  credentialTitle: "Master's Degree",
});

describe("programLabel", () => {
  it("uses the everyday name for checked Cal Poly programs", () => {
    expect(programLabel(110422, program("5213", "Management Sciences and Quantitative Methods"))).toBe(
      "MS Business Analytics (filed as Management Sciences and Quantitative Methods)",
    );
    expect(programLabel(110422, program("4506", "Economics"))).toBe(
      "MS Quantitative Economics (filed as Economics)",
    );
    expect(programLabel(110422, program("5202", "Business Administration, Management and Operations"))).toBe(
      "MBA (filed as Business Administration, Management and Operations)",
    );
  });

  it("keeps Scorecard's name elsewhere", () => {
    expect(programLabel(1, program("5213", "Management Sciences and Quantitative Methods"))).toBe(
      "Management Sciences and Quantitative Methods — Master's Degree",
    );
  });
});
