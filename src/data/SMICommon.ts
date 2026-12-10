import type { SixPointOption } from "./sixPointItem";

export type { SixPointItem as Item } from "./sixPointItem";

export const OPTIONS: SixPointOption[] = [
  { value: 1, text: "Never or Almost Never" },
  { value: 2, text: "Rarely" },
  { value: 3, text: "Occasionally" },
  { value: 4, text: "Frequently" },
  { value: 5, text: "Most of the time" },
  { value: 6, text: "All of the time" },
];
