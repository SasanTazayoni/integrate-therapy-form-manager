import type { SmiScoreKey } from "../../backend/data/smiModes";

export const SMI_TABLE_ORDER: SmiScoreKey[] = [
  "smi_dp_score",
  "smi_ba_score",
  "smi_sa_score",
  "smi_ic_score",
  "smi_uc_score",
  "smi_vc_score",
  "smi_ac_score",
  "smi_ec_score",
  "smi_dss_score",
  "smi_cs_score",
  "smi_cc_score",
  "smi_dc_score",
  "smi_pp_score",
  "smi_ha_score",
];

export const SMI_MODE_GROUPS: { label: string; items: SmiScoreKey[] }[] = [
  {
    label: "Child Modes",
    items: ["smi_vc_score", "smi_ac_score", "smi_ec_score", "smi_ic_score", "smi_uc_score", "smi_cc_score"],
  },
  { label: "Coping Modes", items: ["smi_cs_score", "smi_dp_score", "smi_dss_score"] },
  { label: "Overcompensating Modes", items: ["smi_sa_score", "smi_ba_score"] },
  { label: "Parent Modes", items: ["smi_pp_score", "smi_dc_score"] },
  { label: "Healthy Adult Mode", items: ["smi_ha_score"] },
];
