import { describe, it, expect } from "vitest";
import { getYsqScoreCategory } from "./YSQScoreUtils";
import { YSQ_SCHEMAS, type YSQSchemaCode } from "../data/ysqSchemaCodes";

const boundaries: Record<YSQSchemaCode, [number, number, number]> = {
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

describe("getYsqScoreCategory", () => {
  YSQ_SCHEMAS.forEach((schema) => {
    const [lowMax, medMax, highMax] = boundaries[schema];
    it(`${schema} returns correct categories`, () => {
      expect(getYsqScoreCategory(schema, lowMax - 1)).toBe("Low");
      expect(getYsqScoreCategory(schema, lowMax)).toBe("Low");

      expect(getYsqScoreCategory(schema, lowMax + 1)).toBe("Medium");
      expect(getYsqScoreCategory(schema, medMax)).toBe("Medium");

      expect(getYsqScoreCategory(schema, medMax + 1)).toBe("High");
      expect(getYsqScoreCategory(schema, highMax)).toBe("High");

      expect(getYsqScoreCategory(schema, highMax + 1)).toBe("Very High");
      expect(getYsqScoreCategory(schema, highMax + 100)).toBe("Very High");
    });
  });
});
