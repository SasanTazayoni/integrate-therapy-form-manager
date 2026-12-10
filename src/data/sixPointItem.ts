export type SixPointOption = { value: 1 | 2 | 3 | 4 | 5 | 6; text: string };

export type SixPointItem = {
  id: number;
  prompt: string;
  options: SixPointOption[];
  category: string;
};
