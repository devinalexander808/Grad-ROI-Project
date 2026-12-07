import { describe, expect, it } from "vitest";
import {
  checkedProgram,
  startingNumbers,
  withStartingNumbers,
  type PickedProgram,
} from "./program-defaults";
import { summarizePrograms } from "./scorecard";

const CAL_POLY = 110422;
const SLO = "California Polytechnic State University-San Luis Obispo";

const pick = (code: string, schoolId = CAL_POLY, title = "Field"): PickedProgram => ({
  schoolId,
  schoolName: schoolId === CAL_POLY ? SLO : "Other University",
  code,
  title,
});

describe("checked Cal Poly figures (2026–27, checked 2026-12-06)", () => {
  it("matches Cal Poly's pages for the MSBA and MSQE", () => {
    // MSBA: 36,806 + 962 + 835 + 130
    expect(checkedProgram(CAL_POLY, "5213")).toMatchObject({
      tuition: 36_806 + 962 + 835 + 130,
      basis: "sourced",
      years: 1,
    });
    expect(checkedProgram(CAL_POLY, "5213")?.tuition).toBe(38_733);
    // MSQE: 31,913 + 962 + 835 + 130
    expect(checkedProgram(CAL_POLY, "4506")?.tuition).toBe(31_913 + 962 + 835 + 130);
    expect(checkedProgram(CAL_POLY, "4506")?.years).toBe(0.83);
  });

  it("labels the MBA as calculated: one-year CA total × 2 years", () => {
    // 16,522 + 7,704 = 24,226 a year; × 2 = 48,452
    expect(checkedProgram(CAL_POLY, "5202")).toMatchObject({
      tuition: (16_522 + 7_704) * 2,
      basis: "calculated",
      years: 2,
    });
  });

  it("has nothing for other schools", () => {
    expect(checkedProgram(1, "5213")).toBeNull();
  });
});

describe("summarizePrograms with checked tuition", () => {
  const raw = [
    { code: "5213", title: "Management Sciences and Quantitative Methods.", credential: { level: 5 } },
    { code: "5202", title: "Business Administration, Management and Operations.", credential: { level: 5 } },
  ];

  it("fills Cal Poly tuition with source link and confidence", () => {
    const [mba, msba] = summarizePrograms(raw, CAL_POLY);
    expect(msba.tuition).toMatchObject({ value: 38_733, confidence: "High" });
    expect(msba.tuition.sourceUrl).toContain("orfalea.calpoly.edu");
    expect(mba.tuition).toMatchObject({ value: 48_452, confidence: "Medium" });
    expect(mba.tuition.note).toMatch(/^Calculated/);
  });

  it("leaves other schools' tuition blank", () => {
    for (const p of summarizePrograms(raw, 1)) expect(p.tuition.value).toBeNull();
  });
});

describe("startingNumbers", () => {
  it("uses Cal Poly's checked numbers and a friendly name", () => {
    expect(startingNumbers(CAL_POLY, "5213", SLO)).toMatchObject({
      name: `MS Business Analytics, ${SLO}`,
      tuition: 38_733,
      years: 1,
    });
  });

  it("gives other schools a typical length only, never a tuition", () => {
    expect(startingNumbers(1, "5202", "Other")).toMatchObject({ name: null, tuition: null, years: 2 });
    expect(startingNumbers(1, "5208", "Other")).toMatchObject({ tuition: null, years: 1 });
    expect(startingNumbers(1, "5202", "Other").note).toMatch(/typical/);
  });
});

describe("withStartingNumbers", () => {
  const blank = { name: "", tuition: "", years: "" };

  it("fills blank fields", () => {
    expect(withStartingNumbers(blank, undefined, pick("5213"))).toEqual({
      name: `MS Business Analytics, ${SLO}`,
      tuition: "38733",
      years: "1",
    });
  });

  it("switches numbers when moving between picks", () => {
    const msba = withStartingNumbers(blank, undefined, pick("5213"));
    expect(withStartingNumbers(msba, pick("5213"), pick("5202"))).toEqual({
      name: `MBA, ${SLO}`,
      tuition: "48452",
      years: "2",
    });
  });

  it("keeps whatever the user typed", () => {
    const typed = { name: "My plan", tuition: "30000", years: "1.5" };
    expect(withStartingNumbers(typed, pick("5213"), pick("5202"))).toEqual(typed);
  });

  it("clears a checked tuition when switching to a school without one", () => {
    const msba = withStartingNumbers(blank, undefined, pick("5213"));
    expect(withStartingNumbers(msba, pick("5213"), pick("5202", 1, "Business Administration"))).toEqual({
      name: "Business Administration, Other University",
      tuition: "",
      years: "2",
    });
  });
});
