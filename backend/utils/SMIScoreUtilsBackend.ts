import { classifyScore } from "./classifyScore";

export { classifyScore };

export function normalizeLabel(label: string) {
  return label
    .toLowerCase()
    .replace(/[()-]/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
