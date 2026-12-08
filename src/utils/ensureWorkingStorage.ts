export class MemoryStorage implements Storage {
  [name: string]: unknown;
  #items = new Map<string, string>();

  get length(): number {
    return this.#items.size;
  }

  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }

  getItem(key: string): string | null {
    return this.#items.get(String(key)) ?? null;
  }

  setItem(key: string, value: string): void {
    this.#items.set(String(key), String(value));
  }

  removeItem(key: string): void {
    this.#items.delete(String(key));
  }

  clear(): void {
    this.#items.clear();
  }
}

const STORAGE_NAMES = ["localStorage", "sessionStorage"] as const;

const isWorkingStorage = (storage: unknown): boolean => {
  try {
    const candidate = storage as Partial<Storage> | undefined;
    return (
      typeof candidate?.getItem === "function" &&
      typeof candidate.setItem === "function" &&
      typeof candidate.removeItem === "function" &&
      typeof candidate.clear === "function"
    );
  } catch {
    return false;
  }
};

const readStorage = (target: object, name: string): unknown => {
  try {
    return (target as Record<string, unknown>)[name];
  } catch {
    return undefined;
  }
};

export function ensureWorkingStorage(targets: object[]): string[] {
  const replaced: string[] = [];
  for (const target of new Set(targets)) {
    for (const name of STORAGE_NAMES) {
      if (isWorkingStorage(readStorage(target, name))) continue;
      Object.defineProperty(target, name, {
        value: new MemoryStorage(),
        configurable: true,
        writable: true,
      });
      replaced.push(name);
    }
  }
  return replaced;
}
