import type { YSQSchemaCode } from "../data/ysqSchemaCodes";

export const YSQ_BOUNDARIES: Record<YSQSchemaCode, [number, number, number]> = {
  ed: [8, 18, 30],
  ab: [12, 25, 39],
  ma: [12, 25, 39],
  si: [8, 18, 30],
  ds: [12, 25, 39],
  fa: [8, 18, 30],
  di: [12, 25, 39],
  vu: [8, 18, 30],
  eu: [8, 18, 30],
  sb: [8, 18, 30],
  ss: [12, 25, 39],
  ei: [8, 18, 30],
  us: [12, 25, 39],
  et: [8, 18, 30],
  is: [12, 25, 39],
  as: [12, 25, 39],
  np: [8, 18, 30],
  pu: [12, 25, 39],
};

export function getYsqScoreCategory(schema: YSQSchemaCode, score: number): string {
  const [lowMax, medMax, highMax] = YSQ_BOUNDARIES[schema];

  if (score <= lowMax) return "Low";
  if (score <= medMax) return "Medium";
  if (score <= highMax) return "High";
  return "Very High";
}
