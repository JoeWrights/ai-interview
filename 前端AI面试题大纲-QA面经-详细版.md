# 前端 AI 面试题大纲（QA 面经详细版）

> 基于你提供的题纲图片整理，并补充工程化追问、落地答案与 TypeScript 示例。  
> 适用场景：前端 AI 应用、AI 工程化、Web 前端 AI 方向岗位面试。

---

## 使用方式（面试现场建议）

- 先用 20-30 秒给出“结论 + 方案关键词”（让面试官先听到主干）。
- 再按“场景 -> 架构 -> 关键细节 -> 监控指标/风险”展开。
- 每题准备 1 个你做过的真实项目片段（即使是小功能也可以）。
- 代码不用全背，重点背“类型设计、状态流转、异常处理”。

---

## 一、TypeScript 与类型系统

### Q1：AI 接口返回嵌套结构复杂且字段可选，如何做类型安全建模？

**答法：**
- 用 `BaseResponse<T>` 包装业务数据，统一 `meta/error/requestId`。
- 对多形态内容（text/image/tool）使用可辨识联合（discriminated union）。
- 对“接口随版本变化”的字段，用 `Partial` + 版本映射类型兜底。

**追问可答：**
- 为什么不用 `any`：`any` 会让错误延后到运行时，联调和重构成本暴涨。
- 为什么用可辨识联合：运行时缩窄简单，分支完整性可由 TS 检查。

```ts
type BaseResponse<T> = {
  requestId: string;
  ts: number;
  data: T;
  error?: { code: string; message: string };
};

type TextChunk = { kind: "text"; text: string };
type ImageChunk = { kind: "image"; url: string; width?: number; height?: number };
type ToolChunk = { kind: "tool"; toolName: string; args: Record<string, unknown> };

type AIChunk = TextChunk | ImageChunk | ToolChunk;

type ChatTurn = {
  role: "user" | "assistant" | "tool";
  chunks: AIChunk[];
};

type ChatResponse = BaseResponse<{
  conversationId: string;
  turns: ChatTurn[];
}>;
```

---

### Q2：模型版本升级导致字段变化，如何做 type guard 与兼容？

**答法：**
- 先定义 `v1/v2` 两套类型，再用 type guard 做运行时判断。
- 对未知版本返回“降级路径”（如仅展示纯文本）。
- 在解析层做“兼容转换”，UI 层只消费统一结构。

```ts
type V1Payload = { content: string; model: string };
type V2Payload = { blocks: Array<{ type: "text" | "code"; value: string }>; modelInfo: { name: string } };

function isV2Payload(x: unknown): x is V2Payload {
  if (!x || typeof x !== "object") return false;
  return Array.isArray((x as V2Payload).blocks) && typeof (x as V2Payload).modelInfo?.name === "string";
}

type UINormalized = { text: string; modelName: string };

function normalizePayload(payload: V1Payload | V2Payload): UINormalized {
  if (isV2Payload(payload)) {
    const text = payload.blocks.map((b) => b.value).join("\n");
    return { text, modelName: payload.modelInfo.name };
  }
  return { text: payload.content, modelName: payload.model };
}
```

---

### Q3：如何实现“类型安全的 Prompt 模板解析器”？

**答法：**
- 用模板字符串类型提取变量名。
- 用泛型约束 `renderPrompt` 的参数必须与模板变量一致。
- 支持默认值时，拆成“必填变量 + 可选变量”两段类型更稳。

```ts
type ExtractVars<S extends string> =
  S extends `${string}{{${infer Var}}}${infer Rest}` ? Var | ExtractVars<Rest> : never;

function renderPrompt<T extends string>(
  template: T,
  vars: Record<ExtractVars<T>, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key as ExtractVars<T>] ?? "");
}

const tpl = "你是{{role}}，请总结{{topic}}";
const output = renderPrompt(tpl, { role: "技术面试官", topic: "SSE 设计" });
```

---

### Q4：如何用模板字面量类型约束日期、ID 等字符串格式？

```ts
type YYYY = `${19 | 20}${number}${number}`;
type MM = `0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}` | `1${0 | 1 | 2}`;
type DD =
  | `0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`
  | `${1 | 2}${number}`
  | `3${0 | 1}`;

type DateString = `${YYYY}-${MM}-${DD}`;
type RequestId = `req_${string}`;

const d1: DateString = "2026-05-04";
const id: RequestId = "req_abc123";
```

**面试加分点：**
- 这类约束是“编译期校验”，不是完整业务校验，运行时仍要补充 `zod/yup` 或手写验证。

---

### Q5：如何设计 AI Agent 状态流转并保证类型安全？

```ts
type AgentState =
  | { status: "thinking"; traceId: string }
  | { status: "executing"; tool: string; startedAt: number }
  | { status: "observing"; partial: string }
  | { status: "done"; output: string }
  | { status: "failed"; error: string };

type AgentEvent =
  | { type: "START" }
  | { type: "TOOL_CALL"; tool: string }
  | { type: "TOOL_RESULT"; output: string }
  | { type: "ERROR"; message: string };

function reduceAgentState(state: AgentState, event: AgentEvent): AgentState {
  switch (event.type) {
    case "START":
      return { status: "thinking", traceId: crypto.randomUUID() };
    case "TOOL_CALL":
      return { status: "executing", tool: event.tool, startedAt: Date.now() };
    case "TOOL_RESULT":
      return { status: "done", output: event.output };
    case "ERROR":
      return { status: "failed", error: event.message };
    default:
      return state;
  }
}
```

**题纲去重补充（基于截图）**

> 去重说明：截图中的前 5 题与你本文件 `Q1~Q5` 已高度重合，以下仅补充“未覆盖/覆盖不完整”的高频追问，避免重复刷题。

#### QA-TS-1：联合类型（Union）与交叉类型（Intersection），哪个更适合多模态 AI 输出？

**短答（先说结论）：**
- **多模态“二选一/多选一”形态优先 Union**，因为文本/图片/音频是“互斥分支”。
- **Intersection 用于“叠加能力”**，比如任意模态都要带 `traceId`、`latencyMs`、`safety` 等公共元数据。

**展开答法：**
- 建模输出内容时，用可辨识字段（如 `type`）做 Union，便于运行时缩窄。
- 横切字段不要散落在每个分支里，抽成 `CommonMeta` 后用 `&` 合并，减少重复定义。
- 面试里可强调：Union 解决“是什么”，Intersection 解决“还具备什么”。

```ts
type CommonMeta = {
  traceId: string;
  latencyMs: number;
  safety: { level: "low" | "medium" | "high" };
};

type TextOutput = { type: "text"; text: string };
type ImageOutput = { type: "image"; url: string; width: number; height: number };
type AudioOutput = { type: "audio"; url: string; durationSec: number };

// 多模态主体：Union（互斥）
type MultiModalOutput = TextOutput | ImageOutput | AudioOutput;
// 横切能力：Intersection（叠加）
type ModelResponse = MultiModalOutput & CommonMeta;

function renderOutput(output: ModelResponse): string {
  switch (output.type) {
    case "text":
      return output.text;
    case "image":
      return `image:${output.url} (${output.width}x${output.height})`;
    case "audio":
      return `audio:${output.url} (${output.durationSec}s)`;
    default: {
      const exhaustive: never = output;
      return exhaustive;
    }
  }
}
```

**追问可答：什么时候会“混用”？**
- 一条消息里可能同时有文字和图片预览，这时常用 `parts: MultiModalOutput[]`；数组元素仍是 Union，消息对象可再 `& CommonMeta`。

---

#### QA-TS-2：如何声明一个支持流式 Chunk 与错误处理的泛型接口，并兼容 SSE / WebSocket？

**短答（先说结论）：**
- 抽象“传输层”和“事件层”：SSE/WebSocket 只负责把字节流转成统一事件。
- 统一事件协议建议至少包含 `chunk / error / done` 三类。
- 业务层只消费 `AsyncIterable<StreamEvent<TChunk, TErr>>`，不感知底层协议细节。

```ts
type StreamChunk<T> = {
  kind: "chunk";
  seq: number;
  data: T;
};

type StreamError<TErr = { code: string; message: string }> = {
  kind: "error";
  recoverable: boolean;
  error: TErr;
};

type StreamDone = {
  kind: "done";
  usage?: { inputTokens: number; outputTokens: number };
};

type StreamEvent<TChunk, TErr = { code: string; message: string }> =
  | StreamChunk<TChunk>
  | StreamError<TErr>
  | StreamDone;

interface StreamTransport<TChunk, TErr = { code: string; message: string }> {
  connect(signal?: AbortSignal): AsyncIterable<StreamEvent<TChunk, TErr>>;
  close(): void;
}

class SSETransport<TChunk> implements StreamTransport<TChunk> {
  constructor(private url: string) {}
  async *connect(_signal?: AbortSignal): AsyncIterable<StreamEvent<TChunk>> {
    // 示例：真实项目中可把 EventSource 回调桥接到 async generator
    yield { kind: "chunk", seq: 1, data: JSON.parse('{"text":"hello"}') as TChunk };
    yield { kind: "done", usage: { inputTokens: 12, outputTokens: 34 } };
  }
  close() {}
}

class WSTransport<TChunk> implements StreamTransport<TChunk> {
  constructor(private url: string) {}
  async *connect(_signal?: AbortSignal): AsyncIterable<StreamEvent<TChunk>> {
    yield { kind: "chunk", seq: 1, data: JSON.parse('{"text":"hello from ws"}') as TChunk };
    yield { kind: "done" };
  }
  close() {}
}

async function consumeStream<T>(transport: StreamTransport<T>) {
  for await (const event of transport.connect()) {
    if (event.kind === "chunk") console.log("chunk", event.seq, event.data);
    if (event.kind === "error") console.error("stream error", event.error);
    if (event.kind === "done") console.log("done", event.usage);
  }
}
```

**追问可答：**
- 去重：依赖 `seq` + 幂等渲染。
- 断点续传：SSE 用 `Last-Event-ID`，WS 需要自定义 ack + replay。
- 背压：前端可通过批量提交 state、分帧渲染、暂停消费来降低主线程压力。

---

#### QA-TS-3：当 AI 返回递归结构（如对话树）时，如何做类型建模与安全遍历？

**短答（先说结论）：**
- 类型层面用递归类型表达树结构。
- 运行时层面必须做“环检测”，避免异常数据导致死循环。
- 渲染层使用“扁平化视图模型”，避免 UI 直接递归渲染造成性能抖动。

```ts
type Role = "system" | "user" | "assistant" | "tool";

type ConversationNode = {
  id: string;
  role: Role;
  content: string;
  children: ConversationNode[];
};

function flattenConversationTree(root: ConversationNode): Array<{ id: string; depth: number; content: string }> {
  const result: Array<{ id: string; depth: number; content: string }> = [];
  const visited = new Set<string>();

  function dfs(node: ConversationNode, depth: number) {
    if (visited.has(node.id)) return; // 防止异常数据形成环
    visited.add(node.id);
    result.push({ id: node.id, depth, content: node.content });
    for (const child of node.children) dfs(child, depth + 1);
  }

  dfs(root, 0);
  return result;
}
```

**发散追问：如果是“图（DAG）”而不是树怎么办？**
- 把 `children` 改成 `childIds: string[]`，节点集中存放在 `Record<string, Node>`。
- 遍历时用 `visited + recursionStack` 区分“已访问”和“当前路径访问”，可检测环并报错。

---

#### QA-TS-4：如何把“工具调用（Tool Call）”做成完全类型安全？

**短答（先说结论）：**
- 维护一份 `ToolRegistry` 作为“类型真源”。
- 通过索引访问类型 `ToolRegistry[K]["args"]` / `ToolRegistry[K]["result"]` 自动推导。
- 好处是新增工具时，调用点和处理器会自动获得类型提示，不再靠字符串约定。

```ts
type ToolRegistry = {
  searchDocs: {
    args: { query: string; topK?: number };
    result: { hits: Array<{ id: string; score: number }> };
  };
  getWeather: {
    args: { city: string };
    result: { city: string; tempC: number; condition: string };
  };
};

type ToolName = keyof ToolRegistry;

async function callTool<K extends ToolName>(
  name: K,
  args: ToolRegistry[K]["args"]
): Promise<ToolRegistry[K]["result"]> {
  // 示例：真实项目中这里会走 RPC / HTTP
  return {} as ToolRegistry[K]["result"];
}

async function demo() {
  const weather = await callTool("getWeather", { city: "Shanghai" });
  // weather 自动推导为 { city: string; tempC: number; condition: string }
  console.log(weather.tempC);
}
```

**面试加分点：**
- 结合运行时校验库（如 zod）可实现“编译期 + 运行时”双保险。
- AI 场景中工具参数来自模型输出，运行时校验几乎是必选项。

---

## 二、流式处理与实时通信

### Q6：如何实现“断线重连 + 去重”的 SSE 客户端？

**答法：**
- 用 `Last-Event-ID` 或服务端下发 `seq` 做断点续传。
- 客户端维护 `seenSeq` 去重，避免重连后重复渲染。
- 指数退避重连，区分可重试错误（网络/5xx）与不可重试错误（4xx）。

```ts
type StreamEvent = { seq: number; content: string };

class SSEClient {
  private es: EventSource | null = null;
  private seen = new Set<number>();
  private retry = 0;

  constructor(private url: string, private onData: (e: StreamEvent) => void) {}

  connect() {
    this.es = new EventSource(this.url);
    this.es.onmessage = (evt) => {
      const data = JSON.parse(evt.data) as StreamEvent;
      if (this.seen.has(data.seq)) return;
      this.seen.add(data.seq);
      this.onData(data);
    };
    this.es.onerror = () => {
      this.es?.close();
      const delay = Math.min(1000 * 2 ** this.retry, 15000);
      this.retry += 1;
      setTimeout(() => this.connect(), delay);
    };
  }
}
```

---

### Q7：流式 Markdown 渲染如何避免“半截代码块”？

**答法：**
- 做“增量解析 + 尾部缓冲”：只渲染闭合片段，未闭合片段暂存。
- 通过 `requestAnimationFrame` 合并 UI 更新，避免频繁 setState。

```ts
type ParseResult = { safeHtml: string; rest: string };

function parseIncrementalMarkdown(buffer: string): ParseResult {
  const fenceCount = (buffer.match(/```/g) ?? []).length;
  if (fenceCount % 2 === 0) return { safeHtml: sanitize(buffer), rest: "" };

  const cut = buffer.lastIndexOf("```");
  return { safeHtml: sanitize(buffer.slice(0, cut)), rest: buffer.slice(cut) };
}

function sanitize(md: string): string {
  // 可接 DOMPurify + markdown-it
  return md;
}
```

---

### Q8：如何设计 Chunk 合并算法保证片段完整性？

**要点：**
- 每个 chunk 带 `messageId + partIndex + checksum`。
- 维护“窗口缓存”，按 `partIndex` 拼接；缺片时等待或超时补偿。
- 合并完成后校验总哈希，失败则触发补拉。

```ts
type Chunk = { messageId: string; partIndex: number; total: number; text: string };

function mergeChunks(chunks: Chunk[]): string | null {
  const ordered = [...chunks].sort((a, b) => a.partIndex - b.partIndex);
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i].partIndex !== i) return null; // 缺片
  }
  return ordered.map((c) => c.text).join("");
}
```

---

### Q9：如何实现“流式请求优先级队列”？

```ts
type TaskPriority = 1 | 2 | 3; // 1 最高
type StreamTask = { id: string; priority: TaskPriority; run: (signal: AbortSignal) => Promise<void> };

class PriorityScheduler {
  private queue: StreamTask[] = [];
  private current: { controller: AbortController; task: StreamTask } | null = null;

  enqueue(task: StreamTask) {
    this.queue.push(task);
    this.queue.sort((a, b) => a.priority - b.priority);
    this.maybePreempt();
    this.next();
  }

  private maybePreempt() {
    if (!this.current || this.queue.length === 0) return;
    const top = this.queue[0];
    if (top.priority < this.current.task.priority) this.current.controller.abort();
  }

  private async next() {
    if (this.current || this.queue.length === 0) return;
    const task = this.queue.shift()!;
    const controller = new AbortController();
    this.current = { task, controller };
    try {
      await task.run(controller.signal);
    } finally {
      this.current = null;
      this.next();
    }
  }
}
```

---

### Q10：在 React 18 中如何降低流式渲染卡顿？

**答法：**
- 高频 token 更新放普通状态；复杂 Markdown/高亮计算放 `useDeferredValue`。
- 非关键 UI（统计信息、侧边推荐）用 `startTransition` 低优先级更新。
- 分层渲染：只重渲染“最后一条流式消息”。

---

**流式题纲去重补充（基于截图）**

> 去重说明：截图中的 1~5 题与本文件 `Q6~Q10` 已覆盖，以下补充截图里未展开的 6~11 题。

#### QA-Stream-1：如何设计“流式数据缓存”到 IndexedDB，支持离线续写与历史回放？

**短答（先说结论）：**
- 以 `conversationId + seq` 为主键写入 chunk，避免全量覆盖。
- 用“已确认游标（ackSeq）”标记可回放边界，断线重连后从游标继续。
- 回放时按 `seq` 顺序流式重放，UI 不区分“在线流”还是“离线回放流”。

```ts
type CachedChunk = {
  conversationId: string;
  seq: number;
  text: string;
  createdAt: number;
};

class StreamCacheStore {
  private dbName = "ai-stream-cache";
  private storeName = "chunks";

  // 示例：真实项目可替换为 idb 库
  async putChunk(chunk: CachedChunk): Promise<void> {
    const key = `${chunk.conversationId}:${chunk.seq}`;
    localStorage.setItem(`idxdb:${key}`, JSON.stringify(chunk));
  }

  async listChunks(conversationId: string): Promise<CachedChunk[]> {
    const prefix = `idxdb:${conversationId}:`;
    const rows: CachedChunk[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(prefix)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      rows.push(JSON.parse(raw) as CachedChunk);
    }
    return rows.sort((a, b) => a.seq - b.seq);
  }
}
```

**追问可答：**
- 存储上限控制：按会话 LRU 清理，保留最近 N 天。
- 一致性策略：先写缓存再渲染，避免刷新后 UI 与缓存不一致。

---

#### QA-Stream-2：如何用 Web Worker 并行处理多个流式响应，并实现跨线程状态同步？

**短答（先说结论）：**
- 主线程只做展示，Worker 做解析/摘要/分词等 CPU 密集任务。
- 通过“事件协议 + 版本号”同步状态，避免乱序覆盖。
- 每个流任务带 `taskId`，结果回传时按 `taskId` 聚合。

```ts
type WorkerReq =
  | { type: "PROCESS_CHUNK"; taskId: string; seq: number; text: string }
  | { type: "CANCEL_TASK"; taskId: string };

type WorkerRes =
  | { type: "PARTIAL_RESULT"; taskId: string; seq: number; summary: string; version: number }
  | { type: "TASK_DONE"; taskId: string; version: number };

type TaskState = { version: number; summary: string };
const taskStore = new Map<string, TaskState>();

function onWorkerMessage(msg: WorkerRes) {
  const prev = taskStore.get(msg.taskId) ?? { version: -1, summary: "" };
  if (msg.version < prev.version) return; // 丢弃过期消息
  if (msg.type === "PARTIAL_RESULT") {
    taskStore.set(msg.taskId, { version: msg.version, summary: msg.summary });
  }
}
```

**追问可答：**
- 大文本可用 `Transferable`（如 `ArrayBuffer`）减少拷贝开销。
- Worker 崩溃恢复：主线程记录未完成任务并重建 Worker 重放。

---

#### QA-Stream-3：服务端流中有 `[DONE]`、`[ERROR]` 这类自定义事件，前端怎么解析更稳？

**短答（先说结论）：**
- 不要只按字符串拼接判断结束，改为“事件协议层”先归一化。
- 解析层输出标准事件：`chunk | done | error`，业务层只订阅标准事件。
- 对 `error` 事件保留 `recoverable` 字段，区分可重试与不可重试。

```ts
type RawLine = string;
type NormalizedEvent =
  | { kind: "chunk"; text: string }
  | { kind: "done" }
  | { kind: "error"; code: string; message: string; recoverable: boolean };

function parseLine(line: RawLine): NormalizedEvent | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed === "[DONE]") return { kind: "done" };
  if (trimmed.startsWith("[ERROR]")) {
    const message = trimmed.replace("[ERROR]", "").trim() || "unknown error";
    return { kind: "error", code: "STREAM_ERROR", message, recoverable: true };
  }
  return { kind: "chunk", text: trimmed };
}
```

---

#### QA-Stream-4：如何实现“流式进度估算”，根据 token 数与速率预测剩余时间？

**短答（先说结论）：**
- 进度估算本质是 `ETA = remainingTokens / tokensPerSecond`。
- `tokensPerSecond` 用滑动窗口平滑，避免短时波动导致 ETA 抖动。
- 对未知总量场景，提供“区间估计”而非绝对秒数。

```ts
class EtaEstimator {
  private history: Array<{ ts: number; tokens: number }> = [];

  push(tokensSoFar: number) {
    this.history.push({ ts: Date.now(), tokens: tokensSoFar });
    if (this.history.length > 20) this.history.shift();
  }

  estimate(totalTokens: number): { tps: number; etaSec: number } | null {
    if (this.history.length < 2) return null;
    const first = this.history[0];
    const last = this.history[this.history.length - 1];
    const dt = (last.ts - first.ts) / 1000;
    if (dt <= 0) return null;
    const dTokens = last.tokens - first.tokens;
    const tps = dTokens / dt;
    if (tps <= 0) return null;
    const etaSec = Math.max(0, (totalTokens - last.tokens) / tps);
    return { tps, etaSec };
  }
}
```

---

#### QA-Stream-5：AI 流式输出做“语音同步朗读（TTS）”，如何保证字音对齐并支持暂停/跳过？

**短答（先说结论）：**
- 不要“整段播报”，应按标点/短句切片入队。
- 每片段记录 `segmentId + textRange`，实现“文本高亮随读”。
- 控制器需支持 `pause/resume/skip(segmentId)`，并可清空尾部队列。

```ts
type TtsSegment = { segmentId: string; text: string; start: number; end: number };

class TtsQueue {
  private queue: TtsSegment[] = [];
  private paused = false;

  enqueue(seg: TtsSegment) {
    this.queue.push(seg);
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this.playNext();
  }

  skip(segmentId: string) {
    this.queue = this.queue.filter((s) => s.segmentId !== segmentId);
  }

  async playNext(): Promise<void> {
    if (this.paused) return;
    const seg = this.queue.shift();
    if (!seg) return;
    await fakeSpeak(seg.text); // 真实项目替换为 Web Speech / 云 TTS SDK
    await this.playNext();
  }
}

async function fakeSpeak(_text: string): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 80));
}
```

---

#### QA-Stream-6：微前端场景下，多个子应用如何共享同一条 AI 流连接，避免重复请求？

**短答（先说结论）：**
- 在主应用维护“连接单例 + 发布订阅总线”，子应用只订阅事件。
- 用 `refCount` 管理订阅数量，最后一个订阅者退出后自动断连。
- 对同一 `conversationId` 做请求去重，避免多个子应用各自拉流。

```ts
type StreamPayload = { conversationId: string; seq: number; text: string };
type Listener = (payload: StreamPayload) => void;

class SharedStreamManager {
  private listeners = new Set<Listener>();
  private refCount = 0;
  private connected = false;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.refCount += 1;
    if (!this.connected) this.connect();
    return () => {
      this.listeners.delete(listener);
      this.refCount -= 1;
      if (this.refCount <= 0) this.disconnect();
    };
  }

  emit(payload: StreamPayload) {
    for (const listener of this.listeners) listener(payload);
  }

  private connect() {
    this.connected = true;
  }

  private disconnect() {
    this.connected = false;
  }
}
```

**追问可答：**
- 跨子应用通信可用 `BroadcastChannel` 或主应用事件总线。
- 可靠性上可叠加“最近 N 条事件缓存”，新订阅者先补快照再追实时流。

---

## 三、前端状态管理与数据流

### Q11：大模型应用状态复杂，Zustand 和 Redux Toolkit 怎么选？

**答法：**
- Zustand：轻、快、样板少，适合中小团队快速迭代。
- Redux Toolkit：规范强、可追踪性好、生态完善，适合复杂协作和审计要求。
- 企业项目常见做法：全局关键状态 RTK，本地和临时状态 Zustand。

---

### Q12：如何设计“状态快照系统”支持恢复会话？

```ts
type Snapshot = {
  version: number;
  conversationId: string;
  messages: Array<{ id: string; role: "user" | "assistant"; text: string }>;
  createdAt: number;
};

class SnapshotStore {
  private key = "ai:snapshots";

  save(s: Snapshot) {
    const raw = localStorage.getItem(this.key);
    const list = raw ? (JSON.parse(raw) as Snapshot[]) : [];
    list.push(s);
    localStorage.setItem(this.key, JSON.stringify(list));
  }

  load(conversationId: string): Snapshot | null {
    const raw = localStorage.getItem(this.key);
    if (!raw) return null;
    const list = JSON.parse(raw) as Snapshot[];
    return list.find((x) => x.conversationId === conversationId) ?? null;
  }
}
```

**追问加分点：**
- 快照要带 `version`，用于后续 schema 迁移。
- 大数据建议 IndexedDB，而非 localStorage。

---

### Q13：如何用状态机建模 Agent 工作流？

**答法：**
- 把“工具调用、条件分支、错误处理”显式化，避免 if-else 蔓延。
- 每个状态定义可接收事件与副作用边界。
- 便于可视化调试和故障复盘。

---

### Q14：如何做 AI 请求的“乐观更新”？

```ts
type Msg = { id: string; role: "user" | "assistant"; text: string; optimistic?: boolean };

function optimisticSend(messages: Msg[], userText: string): Msg[] {
  const userMsg: Msg = { id: crypto.randomUUID(), role: "user", text: userText };
  const placeholder: Msg = {
    id: crypto.randomUUID(),
    role: "assistant",
    text: "思考中...",
    optimistic: true,
  };
  return [...messages, userMsg, placeholder];
}

function resolveOptimistic(messages: Msg[], placeholderId: string, realText: string): Msg[] {
  return messages.map((m) => (m.id === placeholderId ? { ...m, text: realText, optimistic: false } : m));
}
```

**注意：**
- 失败时要回滚并给解释性提示（不是只弹一个“失败”）。

---

### Q15：离线优先场景，如何同步本地缓存与网络状态？

**答法：**
- 前台写入先落本地（IndexedDB），后台异步同步云端。
- 使用“变更日志 + 重放”而不是全量覆盖。
- 冲突策略：按时间戳、字段优先级或 CRDT（复杂协作场景）。

---

## 四、性能优化与渲染

### Q16：万条对话如何做到毫秒级搜索？

**答法：**
- 建立倒排索引（关键词 -> messageId[]）。
- 时间、模型类型建二级索引并做交集。
- 搜索过程搬到 Web Worker，避免阻塞主线程。

```ts
type MsgIndex = Map<string, Set<string>>;

function buildInvertedIndex(messages: Array<{ id: string; text: string }>): MsgIndex {
  const idx: MsgIndex = new Map();
  for (const m of messages) {
    const words = m.text.toLowerCase().split(/\s+/);
    for (const w of words) {
      if (!idx.has(w)) idx.set(w, new Set());
      idx.get(w)!.add(m.id);
    }
  }
  return idx;
}
```

---

### Q17：超长 AI 生成内容如何虚拟化渲染？

**答法：**
- “消息级虚拟化 + 段落级懒渲染”组合。
- 给每段维护高度缓存，滚动时按锚点修正。
- 跳转定位时先粗定位，再精确滚动到段落。

---

### Q18：多模态输出如何分阶段渲染提速首屏？

**答法：**
- Phase 1：文本骨架 + 占位图立即显示（提升感知速度）。
- Phase 2：表格、图像、代码高亮按优先级异步加载。
- Phase 3：低优先装饰性内容（缩略图、推荐等）延后。

---

### Q19：如何做图片懒加载 + 失败重试？

```ts
type RetryImg = { url: string; retry: number };

async function loadWithRetry(load: () => Promise<void>, maxRetry = 2) {
  let attempt = 0;
  while (attempt <= maxRetry) {
    try {
      await load();
      return;
    } catch {
      if (attempt === maxRetry) throw new Error("image load failed");
      await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
      attempt += 1;
    }
  }
}
```

---

### Q20：如何避免 AI 消息列表全量重渲染？

**答法：**
- 消息项组件 `React.memo`，并保证 props 引用稳定。
- 回调 `useCallback`，昂贵派生数据 `useMemo`。
- 状态分片：输入框状态不要挂在消息列表同一层。

---

## 五、前端 AI 架构设计

### Q21：如何设计“微前端 + 模块联邦”的 AI 应用架构？

**答法：**
- 主应用负责路由、鉴权、全局配置、埋点。
- 子应用按领域拆分：聊天、知识库、工作流、可视化。
- 共享层抽出：`auth-sdk`、`ai-client`、`types-contract`、`design-system`。

**追问可答：**
- 风险：共享依赖版本漂移、跨应用状态一致性、首屏体积。
- 解决：共享依赖白名单 + 版本策略 + 运行时健康检查。

---

### Q22：Monorepo 如何管理 AI 前端 + Node 中间层？

```ts
// packages/contracts/src/chat.ts
export interface StreamRequest {
  conversationId: string;
  prompt: string;
  model: string;
}

export interface StreamChunk {
  conversationId: string;
  seq: number;
  delta: string;
  done: boolean;
}
```

**答法：**
- `apps/web`、`apps/bff`、`packages/contracts`、`packages/eslint-config` 分层。
- 前后端共享 contracts，避免“接口文档和实现不一致”。

---

### Q23：如何设计“插件化” AI 前端框架？

**答法：**
- 插件三要素：`manifest`、`lifecycle`、`permission`。
- 能力按域拆分：模型接入插件、工具调用插件、UI 扩展插件。
- 安全边界：沙箱运行 + 权限声明 + 审计日志。

```ts
type Plugin = {
  name: string;
  setup: (ctx: { registerTool: (n: string, fn: Function) => void }) => void;
};

class PluginHost {
  private plugins: Plugin[] = [];
  use(plugin: Plugin) {
    this.plugins.push(plugin);
  }
  start() {
    const tools = new Map<string, Function>();
    const ctx = { registerTool: (n: string, fn: Function) => tools.set(n, fn) };
    this.plugins.forEach((p) => p.setup(ctx));
    return tools;
  }
}
```

---

### Q24：如何做配置驱动的 AI 工作流引擎（JSON/YAML）？

**答法：**
- DSL 定义节点类型（LLM、Tool、Condition、Merge）。
- 编排器把配置编译成 DAG，执行器按依赖调度。
- 前端负责可视化与参数编辑，执行可放后端更安全。

---

### Q25：可观测性体系怎么搭？

**建议指标：**
- 体验：TTFT、首屏时间、输入到首 token 时延。
- 质量：流中断率、重连成功率、错误率（按错误类型分桶）。
- 成本：token 消耗、重试带来的额外调用量。
- 稳定性：主线程长任务比例、内存峰值、崩溃率。

---

## 六、AI 特性与前端工程实践

### Q26：Agent 循环里如何管理工具调用超时与结果合并？

```ts
async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function runTools(tools: Array<() => Promise<string>>): Promise<string[]> {
  const settled = await Promise.allSettled(tools.map((t) => withTimeout(t(), 3000)));
  return settled.map((r) => (r.status === "fulfilled" ? r.value : "[TOOL_ERROR]"));
}
```

**答法：**
- 并行工具调用用 `allSettled`，不要“一错全挂”。
- 结果合并保留来源与置信度，便于模型二次推理。

---

### Q27：前端本地向量检索系统如何设计？

**答法：**
- 离线预处理：文本分块、向量化、写入 IndexedDB。
- 查询时：用户输入向量化 -> 近邻检索 -> 返回 topK 片段。
- 小规模可前端完成；大规模建议服务端向量库。

---

### Q28：如何在前端处理 AI 幻觉（Hallucination）？

**答法：**
- 交互层给“置信提示”：引用来源、时间戳、可验证链接。
- 高风险场景（法律/医疗/财务）加入“二次确认”与免责声明。
- 支持用户一键纠错反馈，反哺模型或规则。

---

### Q29：如何做本地敏感词与内容安全初筛？

```ts
const SENSITIVE = ["身份证号", "银行卡", "政治敏感词示例"];

function containsSensitive(text: string): boolean {
  return SENSITIVE.some((w) => text.includes(w));
}

function preflightCheck(input: string): { ok: boolean; reason?: string } {
  if (containsSensitive(input)) return { ok: false, reason: "命中敏感词，禁止发送" };
  if (input.length > 10000) return { ok: false, reason: "输入过长，请分段发送" };
  return { ok: true };
}
```

**面试补充：**
- 本地初筛不是最终审核，服务端仍需权威审计链路。

---

### Q30：多轮对话上下文窗口如何管理？

**答法：**
- 策略是“滑动窗口 + 关键事实提取 + 历史摘要”。
- 把系统指令、用户偏好、最近上下文拆层管理。
- token 预算超限时，优先保留“任务约束”和“关键事实”。

```ts
type Message = { role: "system" | "user" | "assistant"; content: string; tokens: number; pinned?: boolean };

function buildContext(messages: Message[], budget: number): Message[] {
  const pinned = messages.filter((m) => m.pinned);
  const rest = [...messages.filter((m) => !m.pinned)].reverse();
  const result = [...pinned];
  let used = pinned.reduce((s, m) => s + m.tokens, 0);

  for (const m of rest) {
    if (used + m.tokens > budget) break;
    result.push(m);
    used += m.tokens;
  }
  return result;
}
```

---

## 高频发散追问（可直接背）

### 1）SSE 和 WebSocket 怎么选？
- **单向流式生成优先 SSE**（简单、天然重连、HTTP 友好）。
- **双向实时协作选 WebSocket**（客户端也要高频推送时更合适）。

### 2）为什么 AI 场景常说“只更新最后一条消息”？
- 因为流式期间只有最后一条在变化，历史消息应冻结，能显著减少渲染开销。

### 3）如何定位“卡顿是网络慢还是渲染慢”？
- 打点拆分：请求发出时间、首 token 时间、每批 chunk 处理时长、commit 时长、长任务占比。

### 4）如何避免串流（A 会话内容进 B 会话）？
- 所有 chunk 强绑定 `conversationId + requestId`，消费前做一致性校验，不一致直接丢弃。

### 5）如何向面试官证明你有工程化思维？
- 主动说监控闭环：指标、告警、回放、归因、优化复盘。

---

## 面试收尾话术（简版）

如果你要在最后 20 秒收束，可以这样说：

“这类 AI 前端题我一般按四层回答：协议与流控、状态建模、渲染性能、可观测性。我的经验是先保证正确性（不丢不串不重复），再做体验（首 token、流畅度），最后做成本和稳定性优化（重试、降级、指标闭环）。”

