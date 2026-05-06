import { Body, Controller, Get, MessageEvent, Post, Query, Sse } from "@nestjs/common";
import { Observable } from "rxjs";
import { DemoService } from "./demo.service";

type TagsBody = { tags?: string[] };
type PromptBody = { input?: string };

@Controller("api")
export class DemoController {
  constructor(private readonly demoService: DemoService) {}

  @Get("utils/deep-clone")
  getDeepCloneDemo() {
    return this.demoService.runDeepCloneDemo();
  }

  @Post("utils/tags")
  postTagsDemo(@Body() body: TagsBody) {
    return this.demoService.runTagDemo(body.tags ?? []);
  }

  @Get("stream/p-limit")
  getPLimitDemo() {
    return this.demoService.runPLimitDemo();
  }

  @Post("security/scan")
  postPromptScan(@Body() body: PromptBody) {
    return this.demoService.runPromptScan(body.input ?? "");
  }

  @Get("perf/probe")
  getPerfProbe(@Query("delayMs") delayMs?: string) {
    const safeDelay = Number.isFinite(Number(delayMs)) ? Number(delayMs) : 40;
    return this.demoService.runPerfProbeDemo(safeDelay);
  }

  @Get("perf/window")
  getWindowDemo() {
    return this.demoService.runWindowDemo();
  }

  @Sse("stream/sse")
  getSseStream(): Observable<MessageEvent> {
    return this.demoService.streamText();
  }
}
