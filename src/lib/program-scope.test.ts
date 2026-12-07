import { describe, expect, it } from "vitest";
import {
  CAL_POLY_SLO_ID,
  SCHOOL_SCOPE,
  programInScope,
  schoolInScope,
  schoolScopeParams,
  type SchoolScope,
} from "./program-scope";

const CALIFORNIA: SchoolScope = { kind: "state", state: "CA", label: "California" };

describe("school scope", () => {
  it("is Cal Poly SLO only for now", () => {
    expect(SCHOOL_SCOPE).toMatchObject({ kind: "ids", ids: [CAL_POLY_SLO_ID] });
    expect(schoolScopeParams()).toEqual({ id: "110422" });
    expect(schoolInScope({ id: CAL_POLY_SLO_ID, state: "CA" })).toBe(true);
    expect(schoolInScope({ id: 110529, state: "CA" })).toBe(false);
  });

  it("can widen to a whole state with one setting", () => {
    expect(schoolScopeParams(CALIFORNIA)).toEqual({ "school.state": "CA" });
    expect(schoolInScope({ id: 1, state: "CA" }, CALIFORNIA)).toBe(true);
    expect(schoolInScope({ id: 2, state: "OR" }, CALIFORNIA)).toBe(false);
  });
});

describe("programInScope", () => {
  const masters = (code: string) => ({ code, credential: { level: 5 } });

  it("keeps the five business master's fields", () => {
    for (const code of ["5202", "5203", "5208", "5213", "3071"]) {
      expect(programInScope(masters(code), 1)).toBe(true);
    }
  });

  it("drops other fields, other credential levels, and missing codes", () => {
    expect(programInScope(masters("0100"), 1)).toBe(false);
    expect(programInScope(masters("5216"), 1)).toBe(false); // Taxation: left out
    expect(programInScope({ code: "5202", credential: { level: 7 } }, 1)).toBe(false);
    expect(programInScope({ code: "5202", credential: { level: 4 } }, 1)).toBe(false);
    expect(programInScope({ credential: { level: 5 } }, 1)).toBe(false);
  });

  it("hides Accounting at Cal Poly SLO for now, but not elsewhere", () => {
    expect(programInScope(masters("5203"), CAL_POLY_SLO_ID)).toBe(false);
    expect(programInScope(masters("5203"), 1)).toBe(true);
  });

  it("allows Economics (MSQE) at Cal Poly SLO and nowhere else", () => {
    expect(programInScope(masters("4506"), CAL_POLY_SLO_ID)).toBe(true);
    expect(programInScope(masters("4506"), 1)).toBe(false);
  });
});
