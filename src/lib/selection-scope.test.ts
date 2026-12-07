import { describe, expect, it } from "vitest";
import { keepInScope, type Program, type ScorecardChoice } from "./selection";

const figure = { value: null, confidence: null, note: "" };
const choice = (schoolId: number, schoolName: string): ScorecardChoice => ({
  schoolId,
  schoolName,
  code: "5202",
  title: "Business Administration, Management and Operations",
  credentialTitle: "Master's Degree",
  firstYearEarnings: figure,
  typicalDebt: figure,
  tuition: figure,
  source: "College Scorecard",
  asOf: "latest available, retrieved Oct 2026",
});

describe("keepInScope (Build 9)", () => {
  it("keeps a Cal Poly SLO pick as it is", () => {
    const program: Program = {
      name: "MBA, Cal Poly",
      tuition: 48_452,
      years: 2,
      scorecard: choice(110422, "Cal Poly SLO"),
    };
    expect(keepInScope(program)).toBe(program);
  });

  it("drops an old out-of-scope pick and its automatic name, keeping typed numbers", () => {
    const pomona = choice(110529, "Cal Poly Pomona");
    const program: Program = {
      name: `${pomona.title}, ${pomona.schoolName}`,
      tuition: 30_000,
      years: 2,
      scorecard: pomona,
    };
    expect(keepInScope(program)).toEqual({ name: "", tuition: 30_000, years: 2 });
  });

  it("keeps a name the user typed", () => {
    const program: Program = {
      name: "My Pomona plan",
      tuition: null,
      years: null,
      scorecard: choice(110529, "Cal Poly Pomona"),
    };
    expect(keepInScope(program).name).toBe("My Pomona plan");
    expect(keepInScope(program).scorecard).toBeUndefined();
  });
});
