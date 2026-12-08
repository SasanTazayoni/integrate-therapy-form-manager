export const SMI_SCORE_KEYS = [
  "smi_vc_score",
  "smi_ac_score",
  "smi_ec_score",
  "smi_ic_score",
  "smi_uc_score",
  "smi_cc_score",
  "smi_cs_score",
  "smi_dp_score",
  "smi_dss_score",
  "smi_sa_score",
  "smi_ba_score",
  "smi_pp_score",
  "smi_dc_score",
  "smi_ha_score",
] as const;

export type SmiScoreKey = (typeof SMI_SCORE_KEYS)[number];

export const SMI_MODE_NAMES: Record<SmiScoreKey, string> = {
  smi_vc_score: "Vulnerable Child",
  smi_ac_score: "Angry Child",
  smi_ec_score: "Enraged Child",
  smi_ic_score: "Impulsive Child",
  smi_uc_score: "Undisciplined Child",
  smi_cc_score: "Contented Child",
  smi_cs_score: "Compliant Surrenderer",
  smi_dp_score: "Detached Protector",
  smi_dss_score: "Detached Self-Soother",
  smi_sa_score: "Self-Aggrandizer",
  smi_ba_score: "Bully and Attack",
  smi_pp_score: "Punitive Parent",
  smi_dc_score: "Demanding Parent",
  smi_ha_score: "Healthy Adult",
};

export const SMI_BOUNDARIES: Record<SmiScoreKey, readonly number[]> = {
  smi_vc_score: [1, 1.47, 1.98, 3.36, 4.47, 6],
  smi_ac_score: [1, 1.81, 2.29, 3.09, 4.03, 6],
  smi_ec_score: [1, 1.2, 1.49, 2.05, 2.97, 6],
  smi_ic_score: [1, 2.15, 2.68, 3.05, 4.12, 6],
  smi_uc_score: [1, 2.27, 2.87, 3.47, 3.89, 6],
  smi_cc_score: [6, 5.06, 4.52, 2.88, 2.11, 1],
  smi_cs_score: [1, 2.51, 3.07, 3.63, 4.27, 6],
  smi_dp_score: [1, 1.59, 2.11, 2.95, 3.89, 6],
  smi_dss_score: [1, 1.93, 2.58, 3.32, 4.3, 6],
  smi_sa_score: [1, 2.31, 2.9, 3.49, 4.08, 6],
  smi_ba_score: [1, 1.72, 2.23, 2.74, 3.25, 6],
  smi_pp_score: [1, 1.47, 1.86, 2.75, 3.72, 6],
  smi_dc_score: [1, 3.06, 3.66, 4.26, 4.86, 6],
  smi_ha_score: [6, 5.16, 4.6, 3.6, 2.77, 1],
};

export const SMI_LABELS = ["Very Low", "Average", "Moderate", "High", "Very High", "Severe"] as const;

export const isSmiScoreKey = (key: string): key is SmiScoreKey =>
  (SMI_SCORE_KEYS as readonly string[]).includes(key);

export const isReversedSmiScale = (key: SmiScoreKey): boolean => {
  const boundaries = SMI_BOUNDARIES[key];
  return boundaries[0]! > boundaries[boundaries.length - 1]!;
};
