export const recordFromKeys = <K extends string, V>(
  keys: readonly K[],
  valueOf: (key: K, index: number) => V
): Record<K, V> => Object.fromEntries(keys.map((key, index) => [key, valueOf(key, index)])) as Record<K, V>;

export const withAffixes = <K extends string, V, P extends string, S extends string>(
  record: Record<K, V>,
  prefix: P,
  suffix: S
): Record<`${P}${K}${S}`, V> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [`${prefix}${key}${suffix}`, value])) as Record<
    `${P}${K}${S}`,
    V
  >;
