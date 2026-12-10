import type { SixPointOption } from "./sixPointItem";
import { OPTIONS as YSQ_OPTIONS } from "./YSQCommon";
import { OPTIONS as SMI_OPTIONS } from "./SMICommon";

const ratingScale = (options: SixPointOption[], separator: string) =>
  options.map((option) => `${option.value}${separator}${option.text}`);

export const YSQ_RATING_SCALE = ratingScale(YSQ_OPTIONS, " - ");
export const SMI_RATING_SCALE = ratingScale(SMI_OPTIONS, " = ");
