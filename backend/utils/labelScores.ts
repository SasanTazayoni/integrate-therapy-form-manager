import type { SmiResult, YsqResult } from "../generated/prisma/client";

type YsqScoreColumns = Omit<YsqResult, "form_id" | "form_type">;
import type { LabelledScore } from "../data/apiTypes";
import { SMI_BOUNDARIES, SMI_SCORE_KEYS, type SmiScoreKey } from "../data/smiModes";
import { YSQ_SCHEMAS, type YSQSchemaCode } from "../data/ysqSchemaCodes";
import { classifySmiScore } from "./classifySmiScore";
import { getYsqScoreCategory } from "./YSQScoreUtils";
import { recordFromKeys } from "./recordFromKeys";

export const labelSmiScores = (result: Pick<SmiResult, SmiScoreKey>): Record<SmiScoreKey, LabelledScore> =>
  recordFromKeys(SMI_SCORE_KEYS, (key) => ({
    score: result[key],
    label: classifySmiScore(result[key], SMI_BOUNDARIES[key]),
  }));

export const ysqRawScores = (result: YsqScoreColumns): Record<YSQSchemaCode, number> =>
  recordFromKeys(YSQ_SCHEMAS, (code) => result[`ysq_${code}_score`]);

export const labelYsq456Scores = (result: YsqScoreColumns): Record<YSQSchemaCode, LabelledScore> =>
  recordFromKeys(YSQ_SCHEMAS, (code) => {
    const score = result[`ysq_${code}_456`];
    return { score, label: getYsqScoreCategory(code, score) };
  });
