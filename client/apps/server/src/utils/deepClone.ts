export function deepClone<T>(input: T, cache = new WeakMap<object, unknown>()): T {
  if (typeof input !== "object" || input === null) return input;
  if (cache.has(input as object)) return cache.get(input as object) as T;

  if (input instanceof Date) return new Date(input.getTime()) as T;
  if (input instanceof RegExp) return new RegExp(input.source, input.flags) as T;

  if (input instanceof Map) {
    const next = new Map();
    cache.set(input, next);
    input.forEach((value, key) => {
      next.set(deepClone(key, cache), deepClone(value, cache));
    });
    return next as T;
  }

  if (input instanceof Set) {
    const next = new Set();
    cache.set(input, next);
    input.forEach((value) => {
      next.add(deepClone(value, cache));
    });
    return next as T;
  }

  const output = (Array.isArray(input) ? [] : {}) as Record<PropertyKey, unknown>;
  cache.set(input as object, output);

  for (const key of Reflect.ownKeys(input as object)) {
    const desc = Object.getOwnPropertyDescriptor(input as object, key);
    if (!desc) continue;
    if ("value" in desc) {
      output[key] = deepClone((input as Record<PropertyKey, unknown>)[key], cache);
    } else {
      Object.defineProperty(output, key, desc);
    }
  }

  return output as T;
}
