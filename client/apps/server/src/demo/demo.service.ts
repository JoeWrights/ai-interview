import { Injectable } from "@nestjs/common";
import { Observable, interval, map, take } from "rxjs";
import { deepClone } from "../utils/deepClone";
import { dedupeAndSortTags } from "../utils/tags";
import { pLimitMap } from "../stream/pLimitMap";
import { scanPromptInput } from "../security/promptScan";
import { PerfProbe } from "../perf/perfProbe";
import { calcWindow } from "../perf/window";

@Injectable()
export class DemoService {
  runDeepCloneDemo() {
    const source = { user: { id: 1, name: "alice" }, tags: ["AI", "RAG"] };
    const cloned = deepClone(source);
    return { source, cloned, sameRef: source === cloned };
  }

  runTagDemo(tags: string[]) {
    return dedupeAndSortTags(tags);
  }

  async runPLimitDemo() {
    const tasks = [80, 30, 60, 20].map((ms, idx) => async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return `task-${idx}`;
    });
    return pLimitMap(tasks, 2);
  }

  runPromptScan(input: string) {
    return scanPromptInput(input);
  }

  async runPerfProbeDemo(delayMs = 40) {
    const probe = new PerfProbe();
    probe.start("work");
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return { delayMs, measuredMs: Number(probe.end("work").toFixed(2)) };
  }

  runWindowDemo() {
    return calcWindow(280, 640, 56, 200, 4);
  }

  streamText(): Observable<{ data: { chunk: string; done: boolean } }> {
    const chunks = ["Hel", "lo ", "Nest", " + ", "Front", "end", "!"];
    return interval(180).pipe(
      take(chunks.length + 1),
      map((idx) => {
        if (idx >= chunks.length) {
          return { data: { chunk: "", done: true } };
        }
        return { data: { chunk: chunks[idx], done: false } };
      })
    );
  }
}
