export type Task<T> = () => Promise<T>;
export type TaskResult<T> = { ok: true; value: T } | { ok: false; reason: unknown };

export async function pLimitMap<T>(tasks: Task<T>[], concurrency: number): Promise<TaskResult<T>[]> {
  if (concurrency < 1) throw new Error("concurrency must be >= 1");

  const results: TaskResult<T>[] = new Array(tasks.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < tasks.length) {
      const idx = next++;
      try {
        const value = await tasks[idx]();
        results[idx] = { ok: true, value };
      } catch (error) {
        results[idx] = { ok: false, reason: error };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker())
  );

  return results;
}
