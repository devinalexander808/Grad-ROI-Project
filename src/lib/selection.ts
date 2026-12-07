"use client";

import { schoolIdInScope } from "./program-scope";
import { useSyncExternalStore } from "react";
import { SCENARIOS, type Scenario } from "./scenarios";
import type { PathChoices } from "./paths";
import type { Confidence, Figure } from "./scorecard";

/**
 * What the user has told us so far, carried between pages in localStorage so
 * every tab sees the same thing:
 *
 * - `Selection`: the job + location choice, from the Job page or the Start
 *   screen (SPEC §4.1) into the ROI calculator (§4.2) and Next moves (§4.4).
 * - `Profile`: where the user is now (Start screen step 1). Optional.
 * - `Program`: the program they're considering (Start screen step 3), and the
 *   College Scorecard program it was matched to, if any. Optional.
 * - `Study`: how they'd study and pay (part-time, reimbursement) and the
 *   scenario they last looked at, from the calculator (Build 4). Optional.
 *
 * Only medians travel in a selection: the state one always, and a metro one
 * when the user picked a metro and BLS published a figure for it. The
 * calculator offers the most local of the two as a starting salary (see
 * `selectedWage`).
 */

export interface Selection {
  /** Six digits, no hyphen. */
  soc: string;
  title: string;
  /** Two-digit FIPS. */
  stateFips: string;
  stateName: string;
  /** BLS OEWS median annual wage for the occupation in that state. */
  stateMedian: number;
  /** OEWS survey year of the medians, or null if BLS did not say. */
  year: number | null;
  /** Seven-digit OEWS metro area code. Set together with the two below. */
  metroCode?: string;
  metroName?: string;
  /** BLS OEWS median annual wage for the occupation in that metro. */
  metroMedian?: number;
  /**
   * Set together with `onetTitle` when the job was picked from O*NET search,
   * e.g. "29-1141.03". `soc` and `title` above are still what BLS publishes.
   */
  onetCode?: string;
  onetTitle?: string;
  /**
   * Only for O*NET-only breakdowns (a code not ending in ".00"): the six-digit
   * group BLS publishes wages for. `title` is null if O*NET could not name it.
   */
  broaderGroup?: { soc: string; title: string | null };
}

export const DEGREES = [
  { value: "high-school", label: "High school" },
  { value: "associate", label: "Associate" },
  { value: "bachelors", label: "Bachelor’s" },
  { value: "masters", label: "Master’s" },
  { value: "other", label: "Other" },
] as const;

export type Degree = (typeof DEGREES)[number]["value"];

/** Start screen step 1. Null means "not answered yet". */
export interface Profile {
  /** Pre-tax, per year. */
  salary: number | null;
  /** 0–40. */
  experienceYears: number | null;
  degree: Degree | null;
}

/** A program picked from College Scorecard, with its figures as fetched. */
export interface ScorecardChoice {
  schoolId: number;
  schoolName: string;
  /** 4-digit CIP code. */
  code: string;
  title: string;
  credentialTitle: string;
  firstYearEarnings: Figure;
  typicalDebt: Figure;
  tuition: Figure;
  /** "College Scorecard". */
  source: string;
  /** "latest available, retrieved Oct 2026". */
  asOf: string;
}

/** Start screen step 3. Null means "not answered yet". */
export interface Program {
  name: string;
  /** The whole program, not per year. */
  tuition: number | null;
  years: number | null;
  /** Set when the program was picked from College Scorecard. */
  scorecard?: ScorecardChoice;
}

/** Calculator: how you'd study and pay, and the scenario on screen. */
export interface Study {
  studyMode: "full" | "part";
  /** Part-time program length in years; null follows 2 × the full-time length. */
  partTimeLength: number | null;
  /** Pre-tax pay per year kept while studying; null follows the current salary. */
  payWhileStudying: number | null;
  /** Employer tuition reimbursement per school-year; null means none entered. */
  reimbursementPerYear: number | null;
  scenario: Scenario;
}

export interface SelectedWage {
  median: number;
  /** "San Luis Obispo–Paso Robles, CA" or "California". */
  place: string;
  /** Which median was used, for source notes. */
  level: "metro area" | "state";
}

/** The metro median when there is one, else the state median. */
export function selectedWage(selection: Selection): SelectedWage {
  if (
    selection.metroMedian !== undefined &&
    selection.metroName !== undefined
  ) {
    return {
      median: selection.metroMedian,
      place: selection.metroName,
      level: "metro area",
    };
  }
  return {
    median: selection.stateMedian,
    place: selection.stateName,
    level: "state",
  };
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isSelection(value: unknown): value is Selection {
  if (!isRecord(value)) return false;
  const v = value;
  const metroFields = [v.metroCode, v.metroName, v.metroMedian];
  const metroOk =
    metroFields.every((f) => f === undefined) ||
    (typeof v.metroCode === "string" &&
      typeof v.metroName === "string" &&
      isFiniteNumber(v.metroMedian));
  const onetOk =
    (v.onetCode === undefined &&
      v.onetTitle === undefined &&
      v.broaderGroup === undefined) ||
    (typeof v.onetCode === "string" &&
      typeof v.onetTitle === "string" &&
      (v.broaderGroup === undefined || isBroaderGroup(v.broaderGroup)));
  return (
    metroOk &&
    onetOk &&
    typeof v.soc === "string" &&
    typeof v.title === "string" &&
    typeof v.stateFips === "string" &&
    typeof v.stateName === "string" &&
    isFiniteNumber(v.stateMedian) &&
    (v.year === null || typeof v.year === "number")
  );
}

function isBroaderGroup(
  value: unknown,
): value is NonNullable<Selection["broaderGroup"]> {
  if (!isRecord(value)) return false;
  return (
    typeof value.soc === "string" &&
    (value.title === null || typeof value.title === "string")
  );
}

function isProfile(value: unknown): value is Profile {
  if (!isRecord(value)) return false;
  return (
    isNumberOrNull(value.salary) &&
    isNumberOrNull(value.experienceYears) &&
    (value.degree === null ||
      DEGREES.some((d) => d.value === value.degree))
  );
}

const CONFIDENCES: readonly Confidence[] = ["High", "Medium", "Low"];

function isFigure(value: unknown): value is Figure {
  if (!isRecord(value)) return false;
  return (
    isNumberOrNull(value.value) &&
    (value.confidence === null ||
      CONFIDENCES.includes(value.confidence as Confidence)) &&
    typeof value.note === "string"
  );
}

function isScorecardChoice(value: unknown): value is ScorecardChoice {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.schoolId) &&
    typeof value.schoolName === "string" &&
    typeof value.code === "string" &&
    typeof value.title === "string" &&
    typeof value.credentialTitle === "string" &&
    isFigure(value.firstYearEarnings) &&
    isFigure(value.typicalDebt) &&
    isFigure(value.tuition) &&
    typeof value.source === "string" &&
    typeof value.asOf === "string"
  );
}

export function isStudy(value: unknown): value is Study {
  if (!isRecord(value)) return false;
  return (
    (value.studyMode === "full" || value.studyMode === "part") &&
    isNumberOrNull(value.partTimeLength) &&
    isNumberOrNull(value.payWhileStudying) &&
    isNumberOrNull(value.reimbursementPerYear) &&
    SCENARIOS.includes(value.scenario as Scenario)
  );
}

export function isProgram(value: unknown): value is Program {
  if (!isRecord(value)) return false;
  return (
    typeof value.name === "string" &&
    isNumberOrNull(value.tuition) &&
    isNumberOrNull(value.years) &&
    (value.scorecard === undefined || isScorecardChoice(value.scorecard))
  );
}

/* -------------------------------------------------------------------------- */
/* Storage                                                                     */
/* -------------------------------------------------------------------------- */

interface Store<T> {
  get: () => T | null;
  save: (value: T) => void;
  clear: () => void;
  subscribe: (onChange: () => void) => () => void;
}

/** One localStorage key, read through useSyncExternalStore. */
function createStore<T>(
  key: string,
  isValid: (value: unknown) => value is T,
  /** Optional clean-up applied to every valid value read back. */
  normalize: (value: T) => T = (value) => value,
): Store<T> {
  /** `storage` only fires in other tabs; this tells the current one. */
  const changeEvent = `${key}:change`;

  function readRaw(): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      // Private windows and blocked site data throw; treat as "nothing saved".
      return null;
    }
  }

  function parse(raw: string | null): T | null {
    if (raw === null) return null;
    try {
      const value: unknown = JSON.parse(raw);
      return isValid(value) ? normalize(value) : null;
    } catch {
      return null;
    }
  }

  // useSyncExternalStore needs a stable snapshot: re-parse only when the
  // stored string actually changes, otherwise hand back the same object.
  let cachedRaw: string | null = null;
  let cachedValue: T | null = null;

  return {
    get() {
      const raw = readRaw();
      if (raw !== cachedRaw) {
        cachedRaw = raw;
        cachedValue = parse(raw);
      }
      return cachedValue;
    },
    save(value) {
      const raw = JSON.stringify(value);
      if (raw === readRaw()) return;
      try {
        window.localStorage.setItem(key, raw);
      } catch {
        return;
      }
      window.dispatchEvent(new Event(changeEvent));
    },
    clear() {
      try {
        window.localStorage.removeItem(key);
      } catch {
        return;
      }
      window.dispatchEvent(new Event(changeEvent));
    },
    subscribe(onChange) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) onChange();
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(changeEvent, onChange);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(changeEvent, onChange);
      };
    },
  };
}

function getServerSnapshot(): null {
  return null;
}

/** Nothing to subscribe to: this only tells server render from client render. */
function noSubscription(): () => void {
  return () => {};
}

/**
 * False on the server and during hydration, true after. Pages that start from
 * what was saved, which only the browser knows, mount once this is true rather
 * than flashing defaults.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

const selectionStore = createStore("pathfinder.selection", isSelection);
const profileStore = createStore("pathfinder.profile", isProfile);
/**
 * Drops a remembered Scorecard program from a school outside the current
 * scope (PLAN Build 9), e.g. a Cal Poly Pomona pick saved before Build 8. Typed
 * tuition and length stay; the name goes too if it was only the automatic one.
 */
export function keepInScope(program: Program): Program {
  const choice = program.scorecard;
  if (choice === undefined || schoolIdInScope(choice.schoolId)) return program;
  const autoName = `${choice.title}, ${choice.schoolName}`;
  return {
    name: program.name === autoName ? "" : program.name,
    tuition: program.tuition,
    years: program.years,
  };
}

const programStore = createStore("pathfinder.program", isProgram, keepInScope);
const studyStore = createStore("pathfinder.study", isStudy);

export const saveSelection = selectionStore.save;
export const clearSelection = selectionStore.clear;
/** Read once, outside React. Null when nothing valid is saved. */
export const readSelection = selectionStore.get;

export const saveProfile = profileStore.save;
export const readProfile = profileStore.get;

export const saveProgram = programStore.save;
export const readProgram = programStore.get;

export const saveStudy = studyStore.save;

/**
 * The current job, program and study choices as one saved path (Build 6b), or
 * null when no job has been chosen yet: a path without a job isn't a path.
 * The Start screen profile (salary, experience) is personal and stays out.
 */
export function currentChoices(): PathChoices | null {
  const selection = selectionStore.get();
  if (selection === null) return null;
  return {
    version: 1,
    selection,
    program: programStore.get(),
    study: studyStore.get(),
  };
}

/** Makes a saved path's choices the current ones, replacing what was there. */
export function openChoices(choices: PathChoices): void {
  selectionStore.save(choices.selection);
  if (choices.program === null) programStore.clear();
  else programStore.save(choices.program);
  if (choices.study === null) studyStore.clear();
  else studyStore.save(choices.study);
}

/** The saved selection, or null. Null on the server and during hydration. */
export function useSelection(): Selection | null {
  return useSyncExternalStore(
    selectionStore.subscribe,
    selectionStore.get,
    getServerSnapshot,
  );
}

/** The saved Start screen profile, or null. Null on the server and during hydration. */
export function useProfile(): Profile | null {
  return useSyncExternalStore(
    profileStore.subscribe,
    profileStore.get,
    getServerSnapshot,
  );
}

/** The saved Start screen program, or null. Null on the server and during hydration. */
export function useProgram(): Program | null {
  return useSyncExternalStore(
    programStore.subscribe,
    programStore.get,
    getServerSnapshot,
  );
}

/** The saved calculator study options, or null. Null on the server and during hydration. */
export function useStudy(): Study | null {
  return useSyncExternalStore(
    studyStore.subscribe,
    studyStore.get,
    getServerSnapshot,
  );
}
