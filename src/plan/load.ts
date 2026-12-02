/**
 * Plan loader — owned by CORE.
 *
 * Read a plan file from disk and validate it against HauntPlanSchema. Throws a
 * readable error on a missing file or invalid plan (the CLI surfaces it).
 */
import { readFileSync } from 'node:fs';
import { HauntPlanSchema, type HauntPlan } from '../contracts.js';

export function loadPlan(path: string): HauntPlan {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch (err) {
    throw new Error(`cannot read plan file ${path}: ${(err as Error).message}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new Error(`plan file ${path} is not valid JSON: ${(err as Error).message}`);
  }
  const parsed = HauntPlanSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`plan file ${path} failed validation: ${parsed.error.message}`);
  }
  return parsed.data;
}

export function parsePlan(json: unknown): HauntPlan {
  return HauntPlanSchema.parse(json);
}
