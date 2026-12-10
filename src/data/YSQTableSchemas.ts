import type { YSQTableSchema } from "../utils/YSQHelpers";
import { YSQ_SCHEMAS, YSQ_SCHEMA_NAMES } from "../../backend/data/ysqSchemaCodes";
import YSQAllItems from "./YSQAllItems";

const MAX_ANSWER = 6;

const questionCount = (code: string) =>
  YSQAllItems.filter((item) => item.category.toLowerCase() === code).length;

export const YSQ_TABLE_SCHEMAS: YSQTableSchema[] = YSQ_SCHEMAS.map((code) => ({
  name: YSQ_SCHEMA_NAMES[code],
  code,
  max: questionCount(code) * MAX_ANSWER,
}));
