import { describe, test, expect } from "vitest";
import { labelSmiScores, labelYsq456Scores, ysqRawScores } from "./labelScores";
import { SMI_SCORE_KEYS } from "../data/smiModes";
import { YSQ_SCHEMAS } from "../data/ysqSchemaCodes";

const smiRow = Object.fromEntries(SMI_SCORE_KEYS.map((key) => [key, 1])) as Parameters<typeof labelSmiScores>[0];
const ysqRow = Object.fromEntries(
  YSQ_SCHEMAS.flatMap((code) => [
    [`ysq_${code}_score`, 30],
    [`ysq_${code}_456`, 0],
  ])
) as Parameters<typeof ysqRawScores>[0];

describe("labelSmiScores", () => {
  test("labels every mode, using its own boundaries", () => {
    const scores = labelSmiScores({ ...smiRow, smi_vc_score: 4.5, smi_ha_score: 1 });

    expect(Object.keys(scores)).toEqual([...SMI_SCORE_KEYS]);
    expect(scores.smi_vc_score).toEqual({ score: 4.5, label: "Very High" });
    expect(scores.smi_ha_score).toEqual({ score: 1, label: "Severe" });
    expect(scores.smi_ac_score).toEqual({ score: 1, label: "Very Low" });
  });
});

describe("YSQ scores", () => {
  test("raw totals are keyed by schema code and keep no label", () => {
    const raw = ysqRawScores({ ...ysqRow, ysq_ed_score: 42 });

    expect(Object.keys(raw)).toEqual([...YSQ_SCHEMAS]);
    expect(raw.ed).toBe(42);
    expect(raw.ab).toBe(30);
  });

  test("4/5/6 totals are keyed by schema code and labelled", () => {
    const scores = labelYsq456Scores({ ...ysqRow, ysq_ed_456: 31 });

    expect(Object.keys(scores)).toEqual([...YSQ_SCHEMAS]);
    expect(scores.ed).toEqual({ score: 31, label: "Very High" });
    expect(scores.ab).toEqual({ score: 0, label: "Low" });
  });
});
