import type { ClientFormsStatus, FormProgress } from "../../backend/data/apiTypes";

export const formProgress = (overrides: Partial<FormProgress> = {}): FormProgress => ({
  activeToken: false,
  submitted: false,
  submittedAt: null,
  tokenSentAt: null,
  tokenExpiresAt: null,
  revokedAt: null,
  ...overrides,
});

export const clientFormsStatus = (overrides: Partial<ClientFormsStatus> = {}): ClientFormsStatus => ({
  clientName: null,
  clientDob: null,
  inactive: false,
  forms: { YSQ: formProgress(), SMI: formProgress(), BECKS: formProgress(), BURNS: formProgress() },
  formsCompleted: 0,
  scores: { bdi: null, bai: null, ysq: null, smi: null },
  ...overrides,
});
