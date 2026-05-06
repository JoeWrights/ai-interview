# 拼多多前端工程师-AI推荐（QA 面经详细版）

> 基于你提供的面试题截图整理。  
> 组织方式参考 `前端AI面试题大纲-QA面经-详细版.md`，并补充面试官常见追问链路、工程化回答与 TypeScript 实现。

---

## 使用方式（面试现场）

- 先用 20-30 秒给结论，再展开“为什么 + 怎么做 + 如何验证”。
- 每题尽量输出统一结构：场景、方案、边界、风险、指标。
- 代码不求全背，重点背：类型建模、状态流转、异常处理、性能兜底。
- 主动补充“我在项目里怎么落地”，比背概念更加分。

---

## 一面（技术基础）1-6

### Q1：请简述 CSS 中实现一个 AI 对话气泡的布局方案，如何处理自适应宽度？

**面试官思维（可能追问）**

- 为什么不用固定宽度？
- 长英文单词、代码块、超长链接如何不撑爆布局？
- 左右气泡（用户/助手）如何复用一套样式？

**参考答法**

- 外层用 `flex`，消息项按角色切换 `justify-content`。
- 气泡宽度用 `max-width: min(72ch, 80%)`，既控制阅读宽度又适配移动端。
- 对长文本用 `overflow-wrap: anywhere`，代码块单独滚动区域。
- 用 CSS 变量抽离主题色，便于暗黑模式和品牌换肤。

**TypeScript（样式策略与渲染）**

```ts
type MessageRole = "user" | "assistant";

type BubbleStyleToken = {
  align: "flex-start" | "flex-end";
  bg: string;
  color: string;
};

const styleMap: Record<MessageRole, BubbleStyleToken> = {
  user: { align: "flex-end", bg: "var(--bubble-user-bg)", color: "#fff" },
  assistant: {
    align: "flex-start",
    bg: "var(--bubble-ai-bg)",
    color: "var(--text-primary)",
  },
};

export function getBubbleInlineStyle(
  role: MessageRole,
): Record<string, string> {
  const token = styleMap[role];
  return {
    alignSelf: token.align,
    background: token.bg,
    color: token.color,
    maxWidth: "min(72ch, 80%)",
    width: "fit-content",
    borderRadius: "14px",
    overflowWrap: "anywhere",
    wordBreak: "break-word",
  };
}
```

---

### Q2：谈谈你对事件循环（Event Loop）的理解，特别是 AI 流式输出是如何工作的？

**面试官思维（可能追问）**

- 为什么流式输出有时会“突然卡一下再连续吐字”？
- 微任务和宏任务在渲染节奏里影响是什么？
- 如何避免每个 token 到来都触发一次昂贵渲染？

**参考答法**

- SSE/WebSocket 回调进入任务队列，状态更新一般进微任务，浏览器在合适时机合并渲染。
- “卡顿”通常来自主线程阻塞（大 diff、大量 markdown parse、同步高亮）。
- 工程上用批处理：缓冲 token，按帧（`requestAnimationFrame`）或按时间片刷新 UI。

**TypeScript（按帧批量刷流）**

```ts
type TokenListener = (textDelta: string) => void;

export class StreamScheduler {
  private queue: string[] = [];
  private rafId: number | null = null;

  constructor(private onFlush: TokenListener) {}

  enqueue(delta: string): void {
    this.queue.push(delta);
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      const merged = this.queue.join("");
      this.queue = [];
      this.rafId = null;
      this.onFlush(merged);
    });
  }

  dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.queue = [];
  }
}
```

---

### Q3：请手写一个简单的 Promise 并发控制函数，限制同时请求模型的数量。

**面试官思维（可能追问）**

- 失败任务是否影响其它任务继续执行？
- 如何支持取消（AbortSignal）？
- 如何保证结果顺序和输入顺序一致？

**参考答法**

- 维护运行池 `running`，每完成一个拉起下一个。
- 结果数组按索引回填，保证顺序稳定。
- 可扩展 `allSettled` 模式，避免单点失败导致全局失败。

**TypeScript（并发池）**

```ts
type Task<T> = () => Promise<T>;

export async function pLimitMap<T>(
  tasks: Task<T>[],
  concurrency: number,
): Promise<Array<{ ok: true; value: T } | { ok: false; reason: unknown }>> {
  if (concurrency < 1) throw new Error("concurrency must be >= 1");

  const results: Array<
    { ok: true; value: T } | { ok: false; reason: unknown }
  > = new Array(tasks.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < tasks.length) {
      const current = next++;
      try {
        const value = await tasks[current]();
        results[current] = { ok: true, value };
      } catch (error) {
        results[current] = { ok: false, reason: error };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}
```

---

### Q4：介绍一下 SSE（Server-Sent Events）与 WebSocket 的区别，为什么 AI 聊天多数用 SSE？

**面试官思维（可能追问）**

- 什么时候你会改用 WebSocket？
- 移动弱网下重连怎么做？
- 如何兼容代理层和网关超时？

**参考答法**

- SSE 单向（服务端到客户端）正好匹配“模型持续输出”；协议基于 HTTP，部署和鉴权链路更简单。
- WebSocket 双向更强，适合协作白板、多人同屏、实时控制类场景。
- AI 聊天主流是“用户发一次，服务端流回多次”，SSE 成本更低、可观测更清晰。

**TypeScript（SSE 客户端封装）**

```ts
type SSEHandlers = {
  onMessage: (data: string) => void;
  onError?: (e: Event) => void;
  onOpen?: () => void;
};

export function createSSEClient(
  url: string,
  handlers: SSEHandlers,
): () => void {
  const es = new EventSource(url, { withCredentials: true });
  es.onopen = () => handlers.onOpen?.();
  es.onmessage = (evt) => handlers.onMessage(evt.data);
  es.onerror = (evt) => handlers.onError?.(evt);
  return () => es.close();
}
```

---

### Q5：如何实现一个深拷贝函数，考虑循环引用和 Symbol 类型？

**面试官思维（可能追问）**

- Date / RegExp / Map / Set 怎么处理？
- 函数是否深拷贝？
- 为什么要用 `Reflect.ownKeys` 而不是 `Object.keys`？

**参考答法**

- 用 `WeakMap` 记录已拷贝对象解决循环引用。
- `Reflect.ownKeys` 可覆盖 `Symbol key` 与不可枚举 key。
- 特殊对象按构造器分别处理，函数通常保持引用。

**TypeScript（可用版 deepClone）**

```ts
export function deepClone<T>(
  input: T,
  cache = new WeakMap<object, unknown>(),
): T {
  if (typeof input !== "object" || input === null) return input;
  if (cache.has(input as object)) return cache.get(input as object) as T;

  if (input instanceof Date) return new Date(input.getTime()) as T;
  if (input instanceof RegExp)
    return new RegExp(input.source, input.flags) as T;
  if (input instanceof Map) {
    const next = new Map();
    cache.set(input, next);
    input.forEach((v, k) => next.set(deepClone(k, cache), deepClone(v, cache)));
    return next as T;
  }
  if (input instanceof Set) {
    const next = new Set();
    cache.set(input, next);
    input.forEach((v) => next.add(deepClone(v, cache)));
    return next as T;
  }

  const output: Record<PropertyKey, unknown> = Array.isArray(input) ? [] : {};
  cache.set(input as object, output);
  for (const key of Reflect.ownKeys(input as object)) {
    const desc = Object.getOwnPropertyDescriptor(input as object, key);
    if (!desc) continue;
    if ("value" in desc) {
      output[key] = deepClone(
        (input as Record<PropertyKey, unknown>)[key],
        cache,
      );
    } else {
      Object.defineProperty(output, key, desc);
    }
  }
  return output as T;
}
```

---

### Q6：数组中有多个 AI 生成标签，写函数去重并按出现频率降序排列。

**面试官思维（可能追问）**

- 同义词、大小写、空格怎么统一？
- 如何处理多语言标签？
- 如果要兼顾“频次 + 最近使用时间”怎么排序？

**参考答法**

- 先标准化（trim、lowercase、全角半角可选转换）。
- 用 `Map<string, count>` 聚合，再转数组排序。
- 可扩展评分函数：`score = freq * w1 + recency * w2`。

**TypeScript（标签聚合）**

```ts
type TagStat = { tag: string; count: number };

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

export function dedupeAndSortTags(tags: string[]): TagStat[] {
  const counter = new Map<string, number>();
  for (const t of tags) {
    const key = normalizeTag(t);
    if (!key) continue;
    counter.set(key, (counter.get(key) ?? 0) + 1);
  }
  return [...counter.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
```

---

## 二面（深入原理与项目）1-8

### Q1：React 的 Fiber 架构解决了什么问题？在处理 AI 长文本渲染时有什么优势？

**面试官思维（可能追问）**

- Fiber 和旧版 Stack Reconciler 的核心差异？
- AI 场景里“可中断渲染”怎么体感体现？
- 你如何在代码层利用这个优势？

**参考答法**

- Fiber 把渲染工作拆成可中断的单元，提升响应性。
- AI 长文本增量更新时，可把“输入响应”与“内容渲染”分层调度。
- 结合 `useTransition`、列表虚拟化，可减少主线程长任务。

**TypeScript（低优先级更新）**

```ts
import { useState, useTransition } from "react";

export function useStreamedText() {
  const [text, setText] = useState("");
  const [isPending, startTransition] = useTransition();

  function append(delta: string): void {
    startTransition(() => {
      setText((prev) => prev + delta);
    });
  }

  return { text, append, isPending };
}
```

---

### Q2：如何实现 AI 输出时的“打字机”效果，并保证在大段文本下不卡顿？

**面试官思维（可能追问）**

- 定时器逐字输出为什么容易抖动？
- 如何在“流畅”与“真实性”之间平衡？
- 中英文混排与 emoji 怎么切分？

**参考答法**

- 不要每 1 字都触发渲染；按“片段批量 + 帧节奏”刷新。
- 文本切分使用 `Intl.Segmenter`（可回退）避免破坏组合字符。
- 进入后台页时可降低刷新频率，节省电量。

**TypeScript（分词 + 帧推进）**

```ts
export function segmentText(input: string): string[] {
  if ("Segmenter" in Intl) {
    const seg = new Intl.Segmenter("zh-Hans", { granularity: "grapheme" });
    return [...seg.segment(input)].map((x) => x.segment);
  }
  return Array.from(input);
}

export function playTypewriter(
  fullText: string,
  onFrame: (value: string) => void,
  step = 6,
): () => void {
  const units = segmentText(fullText);
  let idx = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    idx = Math.min(idx + step, units.length);
    onFrame(units.slice(0, idx).join(""));
    if (idx < units.length) requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
  return () => {
    stopped = true;
  };
}
```

---

### Q3：在前端如何处理大模型的 Prompt 注入攻击？

**面试官思维（可能追问）**

- 前端能做哪些，后端必须做哪些？
- 如何避免“系统提示词泄露”？
- 工具调用（function calling）时如何做白名单？

**参考答法**

- 前端做输入分层和风险提示，后端做最终策略判定。
- 永远不信任模型输出，工具调用参数必须 schema 校验。
- 对用户上下文做 delimiters 包裹，并阻断“越权指令”关键词模式。

**TypeScript（轻量注入检测）**

```ts
type PromptRisk = { blocked: boolean; reasons: string[] };

const INJECTION_PATTERNS = [
  /ignore\s+previous\s+instructions/i,
  /reveal\s+system\s+prompt/i,
  /越过|绕过|忽略.*指令/,
  /输出.*(token|secret|api\s*key)/i,
];

export function scanPromptInput(input: string): PromptRisk {
  const reasons: string[] = [];
  for (const rule of INJECTION_PATTERNS) {
    if (rule.test(input)) reasons.push(`hit:${rule.source}`);
  }
  return { blocked: reasons.length > 0, reasons };
}
```

---

### Q4：谈谈你前端如何参与 RAG（检索增强生成）流程优化？

**面试官思维（可能追问）**

- 前端不做向量检索，价值在哪里？
- 如何优化召回内容展示与可解释性？
- 如何做用户反馈闭环？

**参考答法**

- 前端负责查询改写、过滤条件可视化、证据片段高亮、引用可追溯。
- 把检索阶段拆成可观测步骤：query -> retrieve -> rerank -> generate。
- 收集“有帮助/无帮助”反馈反哺召回策略。

**TypeScript（RAG 请求契约）**

```ts
type RAGRequest = {
  query: string;
  topK: number;
  filters?: { source?: string[]; dateRange?: [string, string] };
};

type RetrievedDoc = {
  docId: string;
  title: string;
  snippet: string;
  score: number;
  sourceUrl: string;
};

type RAGResponse = {
  answer: string;
  citations: RetrievedDoc[];
};

export async function fetchRAG(req: RAGRequest): Promise<RAGResponse> {
  const resp = await fetch("/api/rag/query", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!resp.ok) throw new Error(`RAG failed: ${resp.status}`);
  return (await resp.json()) as RAGResponse;
}
```

---

### Q5：你们项目里是如何处理 AI 返回的 Markdown 渲染，尤其是公式和代码块？

**面试官思维（可能追问）**

- XSS 如何防？
- 大段代码高亮为什么容易卡？
- 流式 markdown 半截语法如何处理？

**参考答法**

- 渲染链路：`remark -> rehype -> sanitize -> highlight/katex`。
- 白名单标签 + 属性，禁止内联脚本和危险 URL 协议。
- 高亮与公式渲染做懒处理，优先保证首屏文本可读。

**TypeScript（渲染前安全过滤）**

````ts
const DANGEROUS_URL = /^(javascript|data):/i;

export function sanitizeLink(url: string): string {
  if (DANGEROUS_URL.test(url.trim())) return "#";
  return url;
}

export function normalizeMarkdown(md: string): string {
  // 处理流式场景下未闭合代码块，避免渲染器抛错
  const codeFenceCount = (md.match(/```/g) ?? []).length;
  if (codeFenceCount % 2 === 1) return `${md}\n\`\`\``;
  return md;
}
````

---

### Q6：如何优化 AI 对话列表的性能，当对话达到上千条时如何处理？

**面试官思维（可能追问）**

- 只用 `memo` 为什么不够？
- 虚拟列表遇到“动态高度消息”怎么办？
- 搜索历史消息如何不阻塞输入？

**参考答法**

- 核心是“窗口化渲染 + 分段缓存 + 增量测量高度”。
- 列表状态和输入状态隔离，避免输入框被列表重渲染牵连。
- 搜索走 worker 或低优先级任务，首要保证交互流畅。

**TypeScript（窗口计算）**

```ts
type WindowRange = { start: number; end: number };

export function calcWindow(
  scrollTop: number,
  viewportHeight: number,
  estimatedRowHeight: number,
  total: number,
  overscan = 6,
): WindowRange {
  const visibleStart = Math.floor(scrollTop / estimatedRowHeight);
  const visibleCount = Math.ceil(viewportHeight / estimatedRowHeight);
  const start = Math.max(0, visibleStart - overscan);
  const end = Math.min(total, visibleStart + visibleCount + overscan);
  return { start, end };
}
```

---

### Q7：介绍一下 Web Worker 在 AI 前端应用中的场景。

**面试官思维（可能追问）**

- 哪些工作该放 worker，哪些不该？
- worker 通信开销会不会抵消收益？
- 是否用过 SharedWorker / OffscreenCanvas？

**参考答法**

- 适合：文本分块、embedding 预处理、关键词抽取、轻量 rerank、离线索引。
- 不适合：频繁小任务（消息传输成本高）或必须访问 DOM 的逻辑。
- 设计上要做任务批处理和可取消，避免 worker 成为新的阻塞点。

**TypeScript（worker RPC 封装）**

```ts
type WorkerReq<T> = { id: string; payload: T };
type WorkerRes<R> = { id: string; result?: R; error?: string };

export class WorkerClient<TReq, TRes> {
  private pending = new Map<
    string,
    { resolve: (v: TRes) => void; reject: (e: Error) => void }
  >();

  constructor(private worker: Worker) {
    this.worker.onmessage = (evt: MessageEvent<WorkerRes<TRes>>) => {
      const msg = evt.data;
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error));
      else p.resolve(msg.result as TRes);
    };
  }

  call(payload: TReq): Promise<TRes> {
    const id = crypto.randomUUID();
    return new Promise<TRes>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, payload } satisfies WorkerReq<TReq>);
    });
  }
}
```

---

### Q8：你们是如何监控 AI 产品的性能指标的？

**面试官思维（可能追问）**

- 除了首屏时间，还看什么？
- 如何定位“慢是模型慢还是前端慢”？
- 失败率、超时率、取消率如何分层看？

**参考答法**

- 建立分层指标：网络、模型、渲染、交互、业务效果。
- 关键体验指标：TTFT（首 token 时间）、tokens/s、首屏可读时间、错误率。
- 通过 traceId 串联前后端日志，做端到端定位。

**TypeScript（指标采集）**

```ts
type MetricEvent = {
  name: "ttft" | "tokens_per_sec" | "render_ms" | "stream_error";
  value: number;
  tags?: Record<string, string>;
  traceId: string;
  ts: number;
};

export function reportMetric(event: MetricEvent): void {
  navigator.sendBeacon?.("/api/metrics", JSON.stringify(event));
}

export function createTraceId(): string {
  return `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
```

---

## 三面（架构与综合能力）1-6

### Q1：如果让你从零设计一个 AI Agent 的可视化编排页面，你会选择什么技术栈？核心难点在哪？

**面试官思维（可能追问）**

- 节点编排如何支持版本管理和回滚？
- 节点执行态（running/success/failed）如何可视化？
- 如何保证多人协作编辑时的一致性？

**参考答法**

- 技术栈：`React + TypeScript + React Flow + Zustand + WebSocket/SSE`。
- 核心难点：有向图状态一致性、执行态回放、节点 schema 演进兼容。
- 数据分层：`画布状态`、`编排 DSL`、`运行时日志` 分离。

**TypeScript（Agent 节点 DSL）**

```ts
type NodeType = "llm" | "tool" | "condition" | "start" | "end";

type AgentNode = {
  id: string;
  type: NodeType;
  config: Record<string, unknown>;
};

type AgentEdge = {
  from: string;
  to: string;
  condition?: string;
};

type AgentFlow = {
  version: number;
  nodes: AgentNode[];
  edges: AgentEdge[];
};

export function validateFlow(flow: AgentFlow): string[] {
  const errors: string[] = [];
  const ids = new Set(flow.nodes.map((n) => n.id));
  for (const e of flow.edges) {
    if (!ids.has(e.from) || !ids.has(e.to))
      errors.push(`invalid edge: ${e.from} -> ${e.to}`);
  }
  return errors;
}
```

---

### Q2：谈谈大模型 Token 限制对前端开发的影响，以及你的应对策略。

**面试官思维（可能追问）**

- 如何估算 token？
- 历史消息裁剪会不会影响上下文质量？
- 降级策略如何不让用户“感觉变笨”？

**参考答法**

- 前端要做“上下文预算管理”：摘要化、截断、分层记忆。
- 提前估算 token，超预算时引导用户选择“精简模式”或“检索模式”。
- 关键是可解释：告诉用户哪些上下文被折叠。

**TypeScript（上下文预算器）**

```ts
type ChatMsg = { role: "user" | "assistant" | "system"; content: string };

function roughTokenCount(text: string): number {
  // 粗估：中英文混合场景可按字符近似，生产可接入 tokenizer
  return Math.ceil(text.length / 3.2);
}

export function trimByBudget(messages: ChatMsg[], budget: number): ChatMsg[] {
  const reversed = [...messages].reverse();
  const kept: ChatMsg[] = [];
  let used = 0;
  for (const m of reversed) {
    const cost = roughTokenCount(m.content);
    if (used + cost > budget) break;
    used += cost;
    kept.push(m);
  }
  return kept.reverse();
}
```

---

### Q3：在 AI 推荐场景下，如何平衡“个性化推荐”与“用户隐私保护”？

**面试官思维（可能追问）**

- 前端可以做哪些隐私增强？
- 如何让用户理解并控制推荐数据？
- 匿名化会损失效果，如何权衡？

**参考答法**

- 最小化采集、默认脱敏、分级授权、可撤回是基本原则。
- 本地优先：部分用户画像在本地计算，仅上传聚合特征。
- 给用户“可见可控”：偏好面板、数据导出、关闭个性化入口。

**TypeScript（本地脱敏）**

```ts
type UserEvent = {
  userId: string;
  query: string;
  clickItemId?: string;
  ts: number;
};

export function anonymizeEvent(
  e: UserEvent,
): Omit<UserEvent, "userId" | "query"> & { userHash: string; query: string } {
  const userHash = `u_${btoa(e.userId).slice(0, 10)}`;
  const query = e.query.replace(/\d{3,}/g, "[NUM]");
  return { userHash, query, clickItemId: e.clickItemId, ts: e.ts };
}
```

---

### Q4：你认为未来 2-3 年，AI 技术会对前端开发模式产生怎样的变革？

**面试官思维（可能追问）**

- 前端工程师是否会被替代？
- 什么能力会升值？
- 组织流程会怎么变？

**参考答法**

- 不会替代“负责结果”的工程师，但会替代大量机械编码。
- 升值能力：系统设计、评审、数据与指标意识、AI 工程治理。
- 开发流程会从“写代码中心”转向“定义约束 + 验证结果中心”。

**TypeScript（AI 代码审查规则配置示例）**

```ts
type ReviewRule = {
  id: string;
  severity: "low" | "medium" | "high";
  check: (code: string) => boolean;
  message: string;
};

export const aiReviewRules: ReviewRule[] = [
  {
    id: "no-any-in-domain",
    severity: "high",
    check: (code) => !/\bany\b/.test(code),
    message: "领域层避免使用 any，防止静态约束失效",
  },
  {
    id: "must-handle-error",
    severity: "high",
    check: (code) => /catch\s*\(/.test(code) || /Result<.*>/.test(code),
    message: "异步逻辑必须有错误路径",
  },
];
```

---

### Q5：聊聊你在过去一年中遇到的最复杂的一个 AI 相关前端问题，你是如何解决的？

**面试官思维（可能追问）**

- 问题如何定位到根因，不是“拍脑袋修复”？
- 你做了哪些取舍？
- 如何验证修复有效并防回归？

**参考答法（可套模板）**

- 背景：高峰期流式对话卡顿、丢字、重复渲染导致 CPU 飙升。
- 根因：token 到达频率过高 + markdown 同步解析 + 列表重排联动。
- 方案：三段式优化（流缓冲、异步解析、列表分层），并加指标闭环。

**TypeScript（问题定位计时器）**

```ts
export class PerfProbe {
  private marks = new Map<string, number>();

  start(label: string): void {
    this.marks.set(label, performance.now());
  }

  end(label: string): number {
    const begin = this.marks.get(label);
    if (begin == null) throw new Error(`missing mark: ${label}`);
    const cost = performance.now() - begin;
    this.marks.delete(label);
    return cost;
  }
}

// 用法：probe.start("markdown"); ... const ms = probe.end("markdown");
```

---

### Q6：拼多多业务节奏快，如果 AI 需求上线时间非常紧，你会如何在保证质量前提下快速交付？

**面试官思维（可能追问）**

- 如何拆分 MVP？
- 如何控制技术债不失控？
- 上线后如何快速回滚和观测？

**参考答法**

- 采用“核心链路先行 + 风险功能开关 + 指标守门”。
- 功能按 P0/P1 拆分：先保证“可用、可观测、可回滚”。
- 通过 feature flag 灰度，配合告警阈值自动降级。

**TypeScript（功能开关 + 降级）**

```ts
type FeatureFlags = {
  aiStreaming: boolean;
  aiMarkdown: boolean;
  aiRAG: boolean;
};

type RuntimeGuardInput = {
  flags: FeatureFlags;
  errorRate: number;
  ttftP95: number;
};

export function computeRuntimePolicy(input: RuntimeGuardInput): FeatureFlags {
  const next = { ...input.flags };
  if (input.errorRate > 0.08) {
    next.aiRAG = false;
  }
  if (input.ttftP95 > 3500) {
    next.aiMarkdown = false;
  }
  return next;
}
```

---

## 结尾补充（面试官视角高频加分点）

- 能否把“概念题”落到“具体故障 + 观测指标 + 回归验证”。
- 能否讲清“为什么这么设计”，而不是只讲“我用了什么框架”。
- 能否提前暴露边界和风险，体现工程 owner 意识。
- 能否提供真实权衡：性能、质量、迭代速度三者如何平衡。

---

## 快速复述模板（30 秒）

> 我会先把问题拆成四层：交互体验、数据协议、安全策略、性能治理。  
> 实现上使用 TypeScript 做强类型约束，流式链路做批处理和降级，关键路径配可观测指标（如 TTFT、错误率、渲染耗时）。  
> 最后通过 feature flag 灰度上线，保证“可回滚、可监控、可迭代”。
