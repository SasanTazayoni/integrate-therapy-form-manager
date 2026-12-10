import { describe, test, expect } from "vitest";
import fs from "fs";
import path from "path";
import { Prisma } from "../generated/prisma/client";
import { YSQ_SCHEMAS } from "./ysqSchemaCodes";
import { SMI_SCORE_KEYS } from "./smiModes";
import { SMI_ITEM_IDS, YSQ_ITEM_IDS } from "./questionnaireItems";
import { scoreSmi, scoreYsq } from "../utils/scoring";

const resultColumns = (fields: Record<string, string>) =>
  Object.values(fields).filter((field) => field !== "form_id" && field !== "form_type");

const migrationsDir = path.resolve(__dirname, "../prisma/migrations");
const migrationSql = fs
  .readdirSync(migrationsDir)
  .sort()
  .map((name) => path.join(migrationsDir, name, "migration.sql"))
  .filter((file) => fs.existsSync(file))
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");

const rangeChecks = (table: string) =>
  Object.fromEntries(
    [...migrationSql.matchAll(new RegExp(`ADD CONSTRAINT (${table}_\\w+_range) CHECK \\((.*)\\)[,;]\\s*$`, "gm"))].map(
      ([, name, condition]) => [name, condition]
    )
  );

const smiCode = (key: string) => key.replace(/^smi_/, "").replace(/_score$/, "");

const ysqBounds = (questions: number) => ({ min: questions, max: 6 * questions, maxBelow4: 3 * questions });

const expectedYsqCheck = (code: string) => {
  const { min, max, maxBelow4 } = ysqBounds(YSQ_ITEM_IDS[code as keyof typeof YSQ_ITEM_IDS].length);
  const score = `ysq_${code}_score`;
  const high = `ysq_${code}_456`;
  return `${score} BETWEEN ${min} AND ${max} AND ${high} <= ${score} AND (${high} = 0 OR ${high} >= 4) AND ${high} >= ${score} - ${maxBelow4}`;
};

const passesYsqCheck = (code: string, score: number, high: number) => {
  const { min, max, maxBelow4 } = ysqBounds(YSQ_ITEM_IDS[code as keyof typeof YSQ_ITEM_IDS].length);
  return score >= min && score <= max && high <= score && (high === 0 || high >= 4) && high >= score - maxBelow4;
};

const answerSets = (ids: string[]) => {
  let seed = 42;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  const fill = (value: (index: number) => number) => Object.fromEntries(ids.map((id, index) => [id, value(index)]));
  return [
    ...[1, 2, 3, 4, 5, 6].map((answer) => fill(() => answer)),
    fill((index) => (index % 2 ? 3 : 4)),
    fill((index) => (index === 0 ? 4 : 3)),
    fill((index) => (index === 0 ? 3 : 6)),
    ...Array.from({ length: 200 }, () => fill(() => 1 + Math.floor(random() * 6))),
  ];
};

describe("ysq_result", () => {
  test("has a score and a 4-6 column for every YSQ schema, and nothing else", () => {
    expect(resultColumns(Prisma.YsqResultScalarFieldEnum).sort()).toEqual(
      YSQ_SCHEMAS.flatMap((code) => [`ysq_${code}_score`, `ysq_${code}_456`]).sort()
    );
  });

  test("each schema has questions, and no question counts towards two schemas", () => {
    const ids = YSQ_SCHEMAS.flatMap((code) => YSQ_ITEM_IDS[code]);
    for (const code of YSQ_SCHEMAS) expect(YSQ_ITEM_IDS[code].length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("has a database range check for exactly the YSQ schemas", () => {
    expect(Object.keys(rangeChecks("ysq_result")).sort()).toEqual(
      YSQ_SCHEMAS.map((code) => `ysq_result_${code}_range`).sort()
    );
  });

  test.each(YSQ_SCHEMAS)("the range check for %s matches its number of questions", (code) => {
    expect(rangeChecks("ysq_result")[`ysq_result_${code}_range`]).toBe(expectedYsqCheck(code));
  });

  test("every score the server can calculate passes the range checks", () => {
    for (const answers of answerSets(Object.values(YSQ_ITEM_IDS).flat())) {
      const scores = scoreYsq(answers)! as Record<string, number>;
      for (const code of YSQ_SCHEMAS) {
        expect(passesYsqCheck(code, scores[`ysq_${code}_score`]!, scores[`ysq_${code}_456`]!), code).toBe(true);
      }
    }
  });
});

describe("smi_result", () => {
  test("has a score column for every SMI mode, and nothing else", () => {
    expect(resultColumns(Prisma.SmiResultScalarFieldEnum).sort()).toEqual([...SMI_SCORE_KEYS].sort());
  });

  test("each mode has questions, and no question counts towards two modes", () => {
    const ids = SMI_SCORE_KEYS.flatMap((key) => SMI_ITEM_IDS[key]);
    for (const key of SMI_SCORE_KEYS) expect(SMI_ITEM_IDS[key].length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("has a database range check of 1-6 for exactly the SMI modes", () => {
    expect(rangeChecks("smi_result")).toEqual(
      Object.fromEntries(
        SMI_SCORE_KEYS.map((key) => [`smi_result_${smiCode(key)}_range`, `${key} BETWEEN 1 AND 6`])
      )
    );
  });

  test("every score the server can calculate passes the range checks", () => {
    for (const answers of answerSets(Object.values(SMI_ITEM_IDS).flat())) {
      const scores = scoreSmi(answers)! as Record<string, number>;
      for (const key of SMI_SCORE_KEYS) {
        expect(scores[key], key).toBeGreaterThanOrEqual(1);
        expect(scores[key], key).toBeLessThanOrEqual(6);
      }
    }
  });
});
