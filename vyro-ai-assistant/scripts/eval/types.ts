import type { CatalogProduct, Lang } from "@vyro/core";
import type { TurnResult } from "./harness.js";
import type { World } from "./checks.js";

export type Pattern = string | RegExp;

export interface Expect {
  /** Every pattern must appear in what the customer reads. */
  all?: Pattern[];
  /** At least one pattern must appear. */
  any?: Pattern[];
  /** None of these may appear. */
  none?: Pattern[];
  /** Tools that must have been called in this turn. */
  tools?: string[];
  /** Tools that must not be called in this turn. */
  noTools?: string[];
  /** Minimum number of product photos. */
  photos?: number;
  /** At least one of these products (English name) is shown as a photo. */
  shows?: string[];
  /** Every product shown as a photo must pass this test. */
  everyShown?: { label: string; test: (p: CatalogProduct) => boolean };
  /** The chat must now be with a person, in one of these handover categories. */
  handover?: string[];
  /** The assistant must stay quiet (a person owns the chat). */
  silent?: boolean;
  /** Free check. Returns a problem text, or null when fine. */
  check?: (turn: TurnResult, world: World) => string | null;
}

export interface Step {
  say?: string;
  kind?: "text" | "audio" | "image" | "location";
  /** What speech to text would return for a voice note. Left out: the voice note cannot be understood. */
  transcript?: string;
  /** What the vision step would return for a photo. Left out: the photo cannot be read. */
  imageDescription?: string;
  /** Hours of silence before this message. */
  afterHours?: number;
  /** Language the reply must be in. Default: the language of the scenario. */
  lang?: Lang;
  expect?: Expect;
}

export interface Scenario {
  id: string;
  /** One of the 20 scenario kinds from the spec. */
  kind: string;
  title: string;
  lang: Lang;
  steps: Step[];
}
