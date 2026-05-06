export class PerfProbe {
  private marks = new Map<string, number>();

  start(label: string): void {
    this.marks.set(label, performance.now());
  }

  end(label: string): number {
    const startedAt = this.marks.get(label);
    if (startedAt == null) throw new Error(`missing mark: ${label}`);
    const cost = performance.now() - startedAt;
    this.marks.delete(label);
    return cost;
  }
}
