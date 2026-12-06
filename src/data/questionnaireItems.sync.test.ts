import { describe, test, expect } from "vitest";
import BECKS_ITEMS from "./BECKSItems";
import BURNS_ITEMS from "./BURNSItems";
import YSQAllItems from "./YSQAllItems";
import SMIItems from "./SMIItems";
import {
  BAI_ITEM_IDS,
  BDI_ITEM_IDS,
  SMI_ITEM_IDS,
  YSQ_ITEM_IDS,
} from "../../backend/data/questionnaireItems";
import { labelToBoundaryKey } from "../../backend/data/SMIBoundariesBackend";
import { normalizeLabel } from "../../backend/utils/SMIScoreUtilsBackend";

const optionValues = (items: { options: { value: number }[] }[]) =>
  [...new Set(items.flatMap((item) => item.options.map((option) => option.value)))].sort();

const groupIds = <T extends { id: number | string }>(items: T[], keyOf: (item: T) => string) => {
  const groups: Record<string, string[]> = {};
  for (const item of items) (groups[keyOf(item)] ??= []).push(String(item.id));
  return groups;
};

const sortGroups = (groups: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(groups).map(([key, ids]) => [key, [...ids].sort()]));

describe("backend scoring definitions match the questions the client answers", () => {
  test("BDI: same questions, answered 0-3", () => {
    expect(BDI_ITEM_IDS).toEqual(BECKS_ITEMS.map((item) => String(item.id)));
    expect(optionValues(BECKS_ITEMS)).toEqual([0, 1, 2, 3]);
  });

  test("BAI: same questions, answered 0-3", () => {
    expect(BAI_ITEM_IDS).toEqual(BURNS_ITEMS.map((item) => item.id));
    expect(optionValues(BURNS_ITEMS)).toEqual([0, 1, 2, 3]);
  });

  test("YSQ: every question scored under its own schema, answered 1-6", () => {
    const frontend = groupIds(YSQAllItems, (item) => item.category.toLowerCase());
    expect(sortGroups(YSQ_ITEM_IDS)).toEqual(sortGroups(frontend));
    expect(optionValues(YSQAllItems)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test("SMI: every question scored under its own mode, answered 1-6", () => {
    const frontend = groupIds(SMIItems, (item) => String(labelToBoundaryKey[normalizeLabel(item.category)]));
    expect(frontend).not.toHaveProperty("undefined");
    expect(sortGroups(SMI_ITEM_IDS)).toEqual(sortGroups(frontend));
    expect(optionValues(SMIItems)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
