import { describe, test, expect } from "vitest";
import { YSQ_SCHEMAS } from "../../backend/data/ysqSchemaCodes";
import { SMI_SCORE_KEYS } from "../../backend/data/smiModes";
import { YSQ_ITEM_IDS } from "../../backend/data/questionnaireItems";
import { YSQ_TABLE_SCHEMAS } from "./YSQTableSchemas";
import { YSQ_SECTIONS } from "./YSQSections";
import { SMI_MODE_GROUPS, SMI_TABLE_ORDER } from "./SMIDisplay";

const sorted = (values: readonly string[]) => [...values].sort();

describe("YSQ schemas are shown the same way everywhere", () => {
  test("the dashboard table lists every schema exactly once", () => {
    expect(sorted(YSQ_TABLE_SCHEMAS.map((schema) => schema.code))).toEqual(sorted(YSQ_SCHEMAS));
  });

  test.each(YSQ_TABLE_SCHEMAS)("the dashboard table's maximum for $code is 6 × its number of questions", (schema) => {
    expect(schema.max).toBe(6 * YSQ_ITEM_IDS[schema.code].length);
  });

  test("the questionnaire has one section per schema", () => {
    expect(sorted(YSQ_SECTIONS.map((section) => section.key))).toEqual(sorted(YSQ_SCHEMAS));
  });

  test.each(YSQ_SECTIONS)("the $key section shows only that schema's questions", (section) => {
    expect(section.data.length).toBeGreaterThan(0);
    for (const item of section.data) expect(item.category.toLowerCase()).toBe(section.key);
  });
});

describe("SMI modes are shown the same way everywhere", () => {
  test("the dashboard table lists every mode exactly once", () => {
    expect(sorted(SMI_TABLE_ORDER)).toEqual(sorted(SMI_SCORE_KEYS));
  });

  test("the summary groups list every mode exactly once", () => {
    expect(sorted(SMI_MODE_GROUPS.flatMap((group) => group.items))).toEqual(sorted(SMI_SCORE_KEYS));
  });
});
