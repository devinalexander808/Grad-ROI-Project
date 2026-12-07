/**
 * Which schools and programs Pathfinder covers (PLAN Build 8).
 *
 * Feedback was "narrow the programs", so program search covers business
 * master's degrees only. While Build 8 is checked, school search is limited to
 * Cal Poly SLO; widening it to every California school is a one-line change to
 * SCHOOL_SCOPE below (PLAN Build 8 target: { kind: "state", state: "CA" }).
 */

/** College Scorecard's id for Cal Poly San Luis Obispo. */
export const CAL_POLY_SLO_ID = 110422;

export type SchoolScope =
  | { kind: "ids"; ids: number[]; label: string }
  | { kind: "state"; state: string; label: string };

/** For now: Cal Poly SLO only, so Build 8 can be checked on one school. */
export const SCHOOL_SCOPE: SchoolScope = {
  kind: "ids",
  ids: [CAL_POLY_SLO_ID],
  label: "Cal Poly San Luis Obispo",
};

/** Scorecard credential level for a master's degree. */
export const MASTERS_LEVEL = 5;

/**
 * Business master's fields, as 4-digit CIP codes (how Scorecard groups
 * programs):
 * - 5202 Business Administration, Management and Operations (MBA)
 * - 5203 Accounting and Related Services
 * - 5208 Finance and Financial Management Services
 * - 5213 Management Sciences and Quantitative Methods (Cal Poly's MSBA)
 * - 3071 Data Analytics (some business analytics master's are filed here)
 */
export const BUSINESS_MASTERS_CIP: readonly string[] = [
  "5202",
  "5203",
  "5208",
  "5213",
  "3071",
];

/**
 * Cal Poly-only extra, chosen 2026-12-06: Cal Poly's MS Quantitative
 * Economics is an Orfalea College of Business program, but Scorecard files it
 * under Economics (CIP 45.06). Economics is NOT added for any other school.
 */
export const EXTRA_CIP_BY_SCHOOL: Readonly<Record<number, readonly string[]>> = {
  [CAL_POLY_SLO_ID]: ["4506"],
};

/**
 * Fields hidden at one school, for now. Chosen 2026-12-06: Cal Poly's
 * accounting master's is left out of the demo comparison for now.
 */
export const HIDDEN_CIP_BY_SCHOOL: Readonly<Record<number, readonly string[]>> = {
  [CAL_POLY_SLO_ID]: ["5203"],
};

/** Scorecard query filters that keep school search inside the scope. */
export function schoolScopeParams(scope: SchoolScope = SCHOOL_SCOPE): Record<string, string> {
  return scope.kind === "ids"
    ? { id: scope.ids.join(",") }
    : { "school.state": scope.state };
}

/** Whether a school (by id and state) is inside the scope. */
export function schoolInScope(
  school: { id: number; state: string | null },
  scope: SchoolScope = SCHOOL_SCOPE,
): boolean {
  return scope.kind === "ids"
    ? scope.ids.includes(school.id)
    : school.state === scope.state;
}

/**
 * Whether a school id is inside the scope, when only the id is known (a
 * program remembered in the browser). A state scope can't be checked from an
 * id alone, so it lets the id through; Scorecard still filters live searches.
 */
export function schoolIdInScope(id: number, scope: SchoolScope = SCHOOL_SCOPE): boolean {
  return scope.kind === "ids" ? scope.ids.includes(id) : true;
}

/** Whether a program counts as a business master's at this school. */
export function programInScope(
  program: { code?: string; credential?: { level?: number | null } },
  schoolId: number,
): boolean {
  if (program.credential?.level !== MASTERS_LEVEL) return false;
  if (typeof program.code !== "string") return false;
  if ((HIDDEN_CIP_BY_SCHOOL[schoolId] ?? []).includes(program.code)) return false;
  return (
    BUSINESS_MASTERS_CIP.includes(program.code) ||
    (EXTRA_CIP_BY_SCHOOL[schoolId] ?? []).includes(program.code)
  );
}
