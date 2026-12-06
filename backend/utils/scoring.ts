import type { Prisma } from "../generated/prisma/client";
import { BAI_ITEM_IDS, BDI_ITEM_IDS, SMI_ITEM_IDS, YSQ_ITEM_IDS } from "../data/questionnaireItems";

type Answers = Record<string, number>;
type YsqScores = Omit<Prisma.YsqResultUncheckedCreateInput, "form_id" | "form_type">;
type SmiScores = Omit<Prisma.SmiResultUncheckedCreateInput, "form_id" | "form_type">;

export function readAnswers(raw: unknown, itemIds: string[], min: number, max: number): Answers | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length !== itemIds.length) return null;

  const answers: Answers = {};
  for (const id of itemIds) {
    const value = (raw as Record<string, unknown>)[id];
    if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) return null;
    answers[id] = value as number;
  }
  return answers;
}

const valuesFor = (answers: Answers, ids: string[]): number[] => ids.map((id) => answers[id]!);

const sum = (answers: Answers, ids: string[]) =>
  valuesFor(answers, ids).reduce((total, value) => total + value, 0);

export function scoreBdi(raw: unknown) {
  const answers = readAnswers(raw, BDI_ITEM_IDS, 0, 3);
  return answers && { bdi_score: sum(answers, BDI_ITEM_IDS) };
}

export function scoreBai(raw: unknown) {
  const answers = readAnswers(raw, BAI_ITEM_IDS, 0, 3);
  return answers && { bai_score: sum(answers, BAI_ITEM_IDS) };
}

const ALL_YSQ_IDS = Object.values(YSQ_ITEM_IDS).flat();

export function scoreYsq(raw: unknown): YsqScores | null {
  const answers = readAnswers(raw, ALL_YSQ_IDS, 1, 6);
  if (!answers) return null;

  const scores: Record<string, number> = {};
  for (const [code, ids] of Object.entries(YSQ_ITEM_IDS)) {
    scores[`ysq_${code}_score`] = sum(answers, ids);
    scores[`ysq_${code}_456`] = valuesFor(answers, ids)
      .filter((value) => value >= 4)
      .reduce((total, value) => total + value, 0);
  }
  return scores as YsqScores;
}

const ALL_SMI_IDS = Object.values(SMI_ITEM_IDS).flat();

export function scoreSmi(raw: unknown): SmiScores | null {
  const answers = readAnswers(raw, ALL_SMI_IDS, 1, 6);
  if (!answers) return null;

  const scores: Record<string, number> = {};
  for (const [key, ids] of Object.entries(SMI_ITEM_IDS)) {
    scores[key] = Number((sum(answers, ids) / ids.length).toFixed(2));
  }
  return scores as SmiScores;
}
