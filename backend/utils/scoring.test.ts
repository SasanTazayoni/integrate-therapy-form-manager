import { describe, test, expect } from "vitest";
import { readAnswers, scoreBai, scoreBdi, scoreSmi, scoreYsq } from "./scoring";
import { BAI_ITEM_IDS, BDI_ITEM_IDS, SMI_ITEM_IDS, YSQ_ITEM_IDS } from "../data/questionnaireItems";

const fill = (ids: string[], value: number) => Object.fromEntries(ids.map((id) => [id, value]));
const ALL_YSQ = Object.values(YSQ_ITEM_IDS).flat();
const ALL_SMI = Object.values(SMI_ITEM_IDS).flat();

describe("readAnswers", () => {
  const ids = ["1", "2", "3"];

  test("accepts one integer answer in range per question", () => {
    expect(readAnswers({ 1: 0, 2: 3, 3: 1 }, ids, 0, 3)).toEqual({ 1: 0, 2: 3, 3: 1 });
  });

  test.each([
    ["not an object", "1,2,3"],
    ["null", null],
    ["an array", [0, 1, 2]],
    ["a missing question", { 1: 0, 2: 1 }],
    ["an extra key", { 1: 0, 2: 1, 3: 2, 4: 0 }],
    ["a wrong key", { 1: 0, 2: 1, 9: 2 }],
    ["a value below range", { 1: -1, 2: 1, 3: 2 }],
    ["a value above range", { 1: 4, 2: 1, 3: 2 }],
    ["a decimal", { 1: 1.5, 2: 1, 3: 2 }],
    ["a string number", { 1: "1", 2: 1, 3: 2 }],
  ])("rejects %s", (_label, submittedAnswers) => {
    expect(readAnswers(submittedAnswers, ids, 0, 3)).toBeNull();
  });
});

describe("scoreBdi / scoreBai", () => {
  test("BDI total ranges from 0 to 63", () => {
    expect(scoreBdi(fill(BDI_ITEM_IDS, 0))).toEqual({ bdi_score: 0 });
    expect(scoreBdi(fill(BDI_ITEM_IDS, 3))).toEqual({ bdi_score: 63 });
  });

  test("BDI adds up mixed answers", () => {
    const answers = fill(BDI_ITEM_IDS, 0);
    answers["1"] = 2;
    answers["9"] = 3;
    answers["21"] = 1;
    expect(scoreBdi(answers)).toEqual({ bdi_score: 6 });
  });

  test("BAI total ranges from 0 to 99", () => {
    expect(scoreBai(fill(BAI_ITEM_IDS, 0))).toEqual({ bai_score: 0 });
    expect(scoreBai(fill(BAI_ITEM_IDS, 3))).toEqual({ bai_score: 99 });
  });

  test("rejects a BDI with a question unanswered", () => {
    const answers = fill(BDI_ITEM_IDS, 1);
    delete answers["9"];
    expect(scoreBdi(answers)).toBeNull();
  });
});

describe("scoreYsq", () => {
  test("only answers of 4, 5 or 6 count toward the 4/5/6 score", () => {
    const answers = fill(ALL_YSQ, 1);
    const edAnswers = [2, 2, 2, 2, 2, 1, 1, 2, 5];
    YSQ_ITEM_IDS.ed.forEach((id, index) => (answers[id] = edAnswers[index]!));

    const scores = scoreYsq(answers)!;
    expect(scores.ysq_ed_score).toBe(19);
    expect(scores.ysq_ed_456).toBe(5);
    expect(scores.ysq_ab_score).toBe(YSQ_ITEM_IDS.ab.length);
    expect(scores.ysq_ab_456).toBe(0);
  });

  test("all answers of 6 give the maximum for both scores", () => {
    const scores = scoreYsq(fill(ALL_YSQ, 6))!;
    for (const [code, ids] of Object.entries(YSQ_ITEM_IDS)) {
      expect(scores[`ysq_${code}_score` as keyof typeof scores]).toBe(ids.length * 6);
      expect(scores[`ysq_${code}_456` as keyof typeof scores]).toBe(ids.length * 6);
    }
  });

  test("returns all 36 columns", () => {
    expect(Object.keys(scoreYsq(fill(ALL_YSQ, 3))!)).toHaveLength(36);
  });

  test.each([0, 7])("rejects an answer of %i", (value) => {
    const answers = fill(ALL_YSQ, 3);
    answers[ALL_YSQ[0]!] = value;
    expect(scoreYsq(answers)).toBeNull();
  });
});

describe("scoreSmi", () => {
  test("each mode is the average of its answers, to 2 decimal places", () => {
    const answers = fill(ALL_SMI, 1);
    const dss = SMI_ITEM_IDS.smi_dss_score!;
    [1, 2, 2, 2].forEach((value, index) => (answers[dss[index]!] = value));
    const uc = SMI_ITEM_IDS.smi_uc_score!;
    answers[uc[0]!] = 2;

    const scores = scoreSmi(answers)!;
    expect(scores.smi_dss_score).toBe(1.75);
    expect(scores.smi_uc_score).toBe(Number((7 / uc.length).toFixed(2)));
    expect(scores.smi_vc_score).toBe(1);
  });

  test("returns all 14 modes", () => {
    expect(Object.keys(scoreSmi(fill(ALL_SMI, 4))!)).toHaveLength(14);
  });

  test("rejects an SMI with a question unanswered", () => {
    const answers = fill(ALL_SMI, 3);
    delete answers[ALL_SMI[10]!];
    expect(scoreSmi(answers)).toBeNull();
  });
});
