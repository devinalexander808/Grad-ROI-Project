/**
 * Starting numbers for programs (PLAN Build 8).
 *
 * College Scorecard has no graduate tuition or program length, so:
 * - Cal Poly SLO's programs get tuition and length checked by hand against
 *   Cal Poly's own pages (2026–27), each labelled sourced or calculated.
 * - Everyone else gets a typical length for the degree type, labelled as
 *   typical, and a blank tuition box. Nothing here is estimated.
 *
 * Re-check these each academic year; Cal Poly marks its figures as estimates
 * that may change.
 */

import { CAL_POLY_SLO_ID } from "./program-scope";

export interface CheckedProgram {
  /** Short name used to label the path, e.g. "MS Business Analytics". */
  name: string;
  /** Whole program: tuition, registration and required fees, U.S./CA resident. */
  tuition: number;
  /** "sourced" = copied from the page; "calculated" = arithmetic on page figures. */
  basis: "sourced" | "calculated";
  tuitionNote: string;
  years: number;
  yearsNote: string;
  sourceUrl: string;
}

const MSBA_URL =
  "https://orfalea.calpoly.edu/graduate-programs/ms-business-analytics/apply";
const MSQE_URL = "https://orfalea.calpoly.edu/graduate-programs/ms-economics/apply";
const MBA_URL = "https://orfalea.calpoly.edu/graduate-programs/mba/apply";

/** Keyed by `${schoolId}:${4-digit CIP}`. Checked 2026-12-06. */
const CHECKED: Readonly<Record<string, CheckedProgram>> = {
  [`${CAL_POLY_SLO_ID}:5213`]: {
    name: "MS Business Analytics",
    tuition: 38_733,
    basis: "sourced",
    tuitionNote:
      "Cal Poly’s 2026–27 cost for the whole one-year program: tuition, registration and required fees. Excludes books and housing.",
    years: 1,
    yearsNote: "Cal Poly: one year.",
    sourceUrl: MSBA_URL,
  },
  [`${CAL_POLY_SLO_ID}:4506`]: {
    name: "MS Quantitative Economics",
    tuition: 33_840,
    basis: "sourced",
    tuitionNote:
      "Cal Poly’s 2026–27 cost for the 10-month program: tuition, registration and required fees. Excludes books and housing.",
    years: 0.83,
    yearsNote: "Cal Poly catalog: 10 months.",
    sourceUrl: MSQE_URL,
  },
  [`${CAL_POLY_SLO_ID}:5202`]: {
    name: "MBA",
    // $24,226 one-year California-resident total × 2 years.
    tuition: 48_452,
    basis: "calculated",
    tuitionNote:
      "Calculated: Cal Poly’s 2026–27 one-year cost for California residents ($24,226) × 2 years. Year 2 may cost more.",
    years: 2,
    yearsNote: "Cal Poly: 48 semester units, 24 a year.",
    sourceUrl: MBA_URL,
  },
};

/** Typical full-time length by field, used only when nothing checked exists. */
const TYPICAL_YEARS: Readonly<Record<string, number>> = {
  "5202": 2, // MBA
  "5203": 1, // MS Accounting
  "5208": 1, // MS Finance
  "5213": 1, // MS Business Analytics
  "3071": 1, // MS Data/Business Analytics
};

export function checkedProgram(schoolId: number, code: string): CheckedProgram | null {
  return CHECKED[`${schoolId}:${code}`] ?? null;
}

export interface StartingNumbers {
  name: string | null;
  tuition: number | null;
  years: number | null;
  /** One plain sentence for the Start screen about where these came from. */
  note: string;
}

/** What the Start screen fills in when a program is picked. */
export function startingNumbers(
  schoolId: number,
  code: string,
  schoolName: string,
): StartingNumbers {
  const checked = checkedProgram(schoolId, code);
  if (checked) {
    return {
      name: `${checked.name}, ${schoolName}`,
      tuition: checked.tuition,
      years: checked.years,
      note: "Tuition and length are filled in from the school’s own 2026–27 pages. Change them if yours differ.",
    };
  }
  const typical = TYPICAL_YEARS[code] ?? null;
  return {
    name: null,
    tuition: null,
    years: typical,
    note:
      typical === null
        ? "Scorecard doesn’t report graduate tuition or program length, so add them here."
        : "Scorecard doesn’t report graduate tuition, so add it here. Length is a typical figure for this degree; change it if yours differs.",
  };
}

/** The Start screen's step-3 text fields. */
export interface ProgramTextFields {
  name: string;
  tuition: string;
  years: string;
}

/** Just the parts of a picked Scorecard program this needs. */
export interface PickedProgram {
  schoolId: number;
  schoolName: string;
  code: string;
  title: string;
}

/**
 * Fills in a newly picked program's starting numbers. A field is replaced
 * only when it is blank or still holds the previous pick's starting number,
 * so anything the user typed stays.
 */
export function withStartingNumbers(
  fields: ProgramTextFields,
  previous: PickedProgram | undefined,
  next: PickedProgram,
): ProgramTextFields {
  const before =
    previous === undefined
      ? null
      : startingNumbers(previous.schoolId, previous.code, previous.schoolName);
  const after = startingNumbers(next.schoolId, next.code, next.schoolName);
  const untouched = (value: string, old: string | number | null | undefined) =>
    value.trim() === "" || (old != null && value.trim() === String(old));
  const previousName =
    previous === undefined
      ? null
      : (before?.name ?? `${previous.title}, ${previous.schoolName}`);
  return {
    name: untouched(fields.name, previousName)
      ? (after.name ?? `${next.title}, ${next.schoolName}`)
      : fields.name,
    tuition: untouched(fields.tuition, before?.tuition)
      ? after.tuition === null
        ? ""
        : String(after.tuition)
      : fields.tuition,
    years: untouched(fields.years, before?.years)
      ? after.years === null
        ? ""
        : String(after.years)
      : fields.years,
  };
}
