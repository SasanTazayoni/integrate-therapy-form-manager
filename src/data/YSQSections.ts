import YSQEmotionalDeprivation from "./YSQEmotionalDeprivation";
import YSQAbandonment from "./YSQAbandonment";
import YSQMistrustAbuse from "./YSQMistrustAbuse";
import YSQSocialIsolation from "./YSQSocialIsolation";
import YSQDefectiveness from "./YSQDefectiveness";
import YSQFailure from "./YSQFailure";
import YSQDependence from "./YSQDependence";
import YSQVulnerability from "./YSQVulnerability";
import YSQEnmeshment from "./YSQEnmeshment";
import YSQSubjugation from "./YSQSubjugation";
import YSQSelfSacrifice from "./YSQSelfSacrifice";
import YSQEmotionalInhibition from "./YSQEmotionalInhibition";
import YSQUnrelentingStandards from "./YSQUnrelentingStandards";
import YSQEntitlement from "./YSQEntitlement";
import YSQInsufficientSelfControl from "./YSQInsufficientSelfControl";
import YSQApprovalSeeking from "./YSQApprovalSeeking";
import YSQNegativityPessimism from "./YSQNegativityPessimism";
import YSQPunitiveness from "./YSQPunitiveness";
import type { YSQSchema } from "../utils/YSQHelpers";

export const YSQ_SECTIONS: YSQSchema[] = [
  { key: "ed", label: "Emotional Deprivation", data: YSQEmotionalDeprivation },
  { key: "ab", label: "Abandonment", data: YSQAbandonment },
  { key: "ma", label: "Mistrust/Abuse", data: YSQMistrustAbuse },
  { key: "si", label: "Social Isolation", data: YSQSocialIsolation },
  { key: "ds", label: "Defectiveness", data: YSQDefectiveness },
  { key: "fa", label: "Failure", data: YSQFailure },
  { key: "di", label: "Dependence", data: YSQDependence },
  { key: "vu", label: "Vulnerability", data: YSQVulnerability },
  { key: "eu", label: "Enmeshment", data: YSQEnmeshment },
  { key: "sb", label: "Subjugation", data: YSQSubjugation },
  { key: "ss", label: "Self Sacrifice", data: YSQSelfSacrifice },
  { key: "ei", label: "Emotional Inhibition", data: YSQEmotionalInhibition },
  { key: "us", label: "Unrelenting Standards", data: YSQUnrelentingStandards },
  { key: "et", label: "Entitlement", data: YSQEntitlement },
  {
    key: "is",
    label: "Insufficient Self Control",
    data: YSQInsufficientSelfControl,
  },
  { key: "as", label: "Approval Seeking", data: YSQApprovalSeeking },
  { key: "np", label: "Negativity/Pessimism", data: YSQNegativityPessimism },
  { key: "pu", label: "Punitiveness", data: YSQPunitiveness },
];
