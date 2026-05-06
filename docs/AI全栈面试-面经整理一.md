# AI 全栈工程师面试面经整理（含口述稿、追问树与影石360专项）

> 来源：微钉科技 AI 全栈岗位题纲 + 影石360 Web前端 AI 题图 + 扩展问答 + 「SSE 流式聊天」「分片上传」深度口述稿 + 同场过渡话术  
> 整理日期：2026-05-04

---

## 目录

- [一面：技术基础与 AI 应用初探](#一面技术基础与-ai-应用初探)
- [二面：深入原理与项目实践](#二面深入原理与项目实践)
- [三面：架构、综合与技术视野](#三面架构综合与技术视野)
- [附：高频发散题速记](#附高频发散题速记)
- [专题一：SSE + React 流式聊天（口述稿 + 追问树）](#专题一sse--react-流式聊天口述稿--追问树)
- [专题二：分片上传实现要点（口述稿 + 追问树）](#专题二分片上传实现要点口述稿--追问树)
- [专题三：同一场面试中从 SSE 自然过渡到上传的话术](#专题三同一场面试中从-sse-自然过渡到上传的话术)
- [专题四：影石360 题图专项 Q/A（含 TypeScript 示例）](#专题四影石360-题图专项-qa含-typescript-示例)
- [专题五：口语化面试回答稿（可直接说）](#专题五口语化面试回答稿可直接说)

---

## 一面：技术基础与 AI 应用初探

### Q1：前端常见异步方式？`Promise` 与 `async/await` 区别？

**答：**  
常见：回调、`Promise`、`async/await`、事件、`requestAnimationFrame`、定时器等；工程里主要是 Promise 链与 async/await。

**区别：** `async/await` 是基于 Promise 的语法糖，`async` 函数总返回 Promise；`await` 暂停当前 async 函数（不阻塞主线程），错误可用 `try/catch`；并发用 `Promise.all` / `allSettled` 等。

**发散：** `await` 非 Promise 会按 `Promise.resolve` 包装；跨异步边界注意错误栈。

**示例代码（TypeScript）：**
```ts
async function fetchProfileAndSettings(userId: string) {
  const [profile, settings] = await Promise.all([
    fetch(`/api/profile/${userId}`).then((r) => r.json()),
    fetch(`/api/settings/${userId}`).then((r) => r.json()),
  ]);
  return { profile, settings };
}
```

---

### Q2：AI 对话长文本流式输出如何做「打字机效果」？

**答：**  
服务端 SSE/WebSocket/chunked；前端按 chunk 追加。注意：合并更新（`rAF`/短节流）降渲染频率；Markdown/代码块注意半标签与安全（sanitize）；滚动用「是否贴底」判断避免打扰用户回看。

**发散：** 虚拟列表 + 仅最后一条流式更新；禁止未消毒的 `dangerouslySetInnerHTML`。

**示例代码（TypeScript）：**
```ts
let pending = "";
const flush = () => {
  setAssistantText((prev) => prev + pending);
  pending = "";
};

function onChunk(chunk: string) {
  pending += chunk;
  requestAnimationFrame(flush);
}
```

---

### Q3：CSS 盒模型与 `box-sizing`？

**答：**  
标准模型：`width/height` 为 content；`border-box`：`width/height` 含 padding+border（不含 margin）。现代 UI 常用全局 `border-box`。

**示例代码（TypeScript）：**
```ts
type BoxSizing = "content-box" | "border-box";

function calcRenderedWidth(contentWidth: number, padding: number, border: number, boxSizing: BoxSizing) {
  return boxSizing === "border-box" ? contentWidth : contentWidth + padding * 2 + border * 2;
}
```

---

### Q4：手写 `debounce` 与在 AI 搜索联想中的用途？

**答：**  
输入停顿后再请求检索/补全，降 QPS、降成本、减抖动。实现要点：`timer` + `clearTimeout`；可选 leading/trailing。

```ts
type DebounceOptions = { leading?: boolean; trailing?: boolean };

function debounce<T extends (...args: any[]) => void>(fn: T, wait: number, options: DebounceOptions = {}) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const { leading = false, trailing = true } = options;

  return function (this: ThisParameterType<T>, ...args: Parameters<T>) {
    const callNow = leading && !timer;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (trailing) fn.apply(this, args);
    }, wait);
    if (callNow) fn.apply(this, args);
  };
}
```

**发散：** `throttle` 适合滚动；`AbortController` 取消上一次请求防竞态。

---

### Q5：跨域？前端直连 AI API？

**答：**  
跨域是浏览器同源策略对 JS 读跨源响应的限制。生产不把密钥放浏览器；**BFF/网关代理** + 正确 CORS；开发用 devServer proxy。Cookie 场景注意 `credentials` 与白名单。

**示例代码（TypeScript）：**
```ts
async function callAIViaBFF(prompt: string, signal?: AbortSignal) {
  const resp = await fetch("/bff/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ prompt }),
    signal,
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}
```

---

### Q6：事件循环里微任务与宏任务顺序？

**答：**  
执行一个宏任务 → 清空微任务队列（直到空）→ 渲染（视浏览器）→ 下一个宏任务。`Promise.then`、`queueMicrotask` 等属微任务。

**示例代码（TypeScript）：**
```ts
console.log("macro-1");
setTimeout(() => console.log("macro-2"), 0);
Promise.resolve().then(() => console.log("micro-1"));
queueMicrotask(() => console.log("micro-2"));
// 输出顺序：macro-1 -> micro-1 -> micro-2 -> macro-2
```

---

## 二面：深入原理与项目实践

### Q7：SSE vs WebSocket？LLM 聊天为何常用 SSE？

| 维度 | SSE | WebSocket |
|------|-----|-----------|
| 方向 | 服务端→客户端为主 | 全双工 |
| 协议 | HTTP | 需升级 |
| 重连 | `EventSource` 较省事 | 自研心跳/重连 |
| 适用 | 单向流式输出 | 强双向、高频上行 |

**偏好 SSE：** 聊天多为服务端推 chunk；HTTP 生态与运维友好；实现成本低。  
**WebSocket：** 协同、游戏、语音等强双向。

**发散：** Nginx `proxy_buffering`、长连接超时导致「假流式」。

**示例代码（TypeScript）：**
```ts
function connectSSE(url: string, onChunk: (text: string) => void) {
  const es = new EventSource(url, { withCredentials: true });
  es.onmessage = (e) => onChunk(e.data);
  es.onerror = () => es.close();
  return () => es.close();
}
```

---

### Q8：React/Vue 中长聊天记录高效渲染？

**答：**  
稳定 `id`/`key`；虚拟列表；流式只更新最后一条；历史 `memo`；分页/游标加载；富文本按需高亮。

**示例代码（TypeScript）：**
```ts
type Message = { id: string; role: "user" | "assistant"; content: string };

function patchLastAssistant(messages: Message[], delta: string): Message[] {
  if (messages.length === 0) return messages;
  const next = [...messages];
  const last = next[next.length - 1];
  if (last.role === "assistant") next[next.length - 1] = { ...last, content: last.content + delta };
  return next;
}
```

---

### Q9：RAG 流程与前端角色？

**答：**  
提问 →（可选）query 改写 → 检索 → 组装上下文 → LLM 生成 → 流式返回 → 展示引用。前端：上传/选库、引用与溯源 UI、权限与配额、埋点、安全展示。

**示例代码（TypeScript）：**
```ts
type Citation = { docId: string; title: string; snippet: string };
type RAGAnswer = { answer: string; citations: Citation[] };

function renderRAGResult(result: RAGAnswer) {
  setAnswer(result.answer);
  setCitations(result.citations);
}
```

---

### Q10：Prompt 工程在前端的封装？

**答：**  
模板化 + 版本化；配置中心/远端下发；与代码分离；关键 prompt 快照/单测回归；防注入与敏感信息泄露。

**示例代码（TypeScript）：**
```ts
type PromptTemplate = { key: string; version: string; template: string };

function fillPrompt(tpl: PromptTemplate, params: Record<string, string>) {
  return Object.entries(params).reduce(
    (acc, [k, v]) => acc.replaceAll(`{{${k}}}`, v),
    tpl.template,
  );
}
```

---

### Q11：AI 接口慢的前端优化？

**答：**  
流式降等待感；`AbortController`；缓存（注意隐私）；骨架与渐进披露；预取/并行；降级小模型；减字段与压缩。

**示例代码（TypeScript）：**
```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 12_000); // 超时取消

async function chatWithTimeout(prompt: string) {
  const resp = await fetch("/bff/ai/chat", {
    method: "POST",
    body: JSON.stringify({ prompt }),
    signal: controller.signal,
  });
  return resp.json();
}
```

---

### Q12：Web Worker 与 AI 场景？

**答：**  
后台线程不卡 UI；大 JSON 解析、hash、WASM 小推理、tokenizer、分片计算等。注意：不碰 DOM；通信拷贝成本。

**示例代码（TypeScript）：**
```ts
// main thread
const worker = new Worker(new URL("./heavy.worker.ts", import.meta.url), { type: "module" });
worker.postMessage({ type: "PARSE", payload: rawText });
worker.onmessage = (e: MessageEvent<{ tokens: number }>) => setTokenCount(e.data.tokens);
```

---

### Q13：AI Agent 与多步骤进度 UI？

**答：**  
模型 + 工具循环 + 记忆约束。前端：状态机、SSE 分事件展示步骤、工具卡片（脱敏）、人在回路确认、可恢复与重试幂等。

**示例代码（TypeScript）：**
```ts
type AgentStep = "thinking" | "tool_call" | "tool_result" | "done" | "error";

interface StepEvent {
  step: AgentStep;
  payload?: string;
}

function reduceStepLog(log: StepEvent[], event: StepEvent) {
  return [...log, event];
}
```

---

### Q14：移动端键盘挡住输入框？

**答：**  
`visualViewport` 调整底部内边距/fixed；`scrollIntoView`；`dvh`/`env(safe-area)`；WebView 特例可能要壳能力。

**示例代码（TypeScript）：**
```ts
function bindKeyboardAdapt(container: HTMLElement) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  const onResize = () => {
    const keyboardHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    container.style.paddingBottom = `${keyboardHeight}px`;
  };
  vv.addEventListener("resize", onResize);
  return () => vv.removeEventListener("resize", onResize);
}
```

---

## 三面：架构、综合与技术视野

### Q15：企业级 AI 全栈前后端分工与栈？

**答：**  
前端：交互、流式体验、监控、上传 UI。BFF：鉴权、限流、密钥、审计。后端：RAG、向量库、队列、Agent 编排。选型看团队、合规、实时性、运维成本。

**示例代码（TypeScript）：**
```ts
type Layer = "frontend" | "bff" | "backend";
const responsibility: Record<Layer, string[]> = {
  frontend: ["流式展示", "上传交互", "埋点监控"],
  bff: ["鉴权", "限流", "审计"],
  backend: ["检索", "推理", "任务编排"],
};
```

---

### Q16：AI 时代前端核心竞争力？

**答：**  
闭环与体验（流式、成本/token 意识）、评测与灰度、安全合规、与检索/Agent 协议协作；基础能力仍关键：性能、a11y、设计系统。

**示例代码（TypeScript）：**
```ts
interface FrontendSkillScore {
  streamingUX: number;
  performance: number;
  observability: number;
  security: number;
}

const baseline: FrontendSkillScore = { streamingUX: 8, performance: 8, observability: 7, security: 8 };
```

---

### Q17：超大知识库上传优化？

**答：**  
分片、断点续传、并发控制、退避重试、Worker 算 hash、STS 直传、进度与后台任务、失败分片单独重传、服务端校验（魔数/扫描）。

**示例代码（TypeScript）：**
```ts
async function uploadInChunks(file: File, chunkSize = 2 * 1024 * 1024) {
  const chunks = Math.ceil(file.size / chunkSize);
  for (let i = 0; i < chunks; i++) {
    const part = file.slice(i * chunkSize, (i + 1) * chunkSize);
    await fetch(`/upload/part?index=${i}`, { method: "PUT", body: part });
  }
  await fetch("/upload/complete", { method: "POST" });
}
```

---

### Q18：最难 AI 问题（STAR）？

**答：**  
用真实项目套 STAR；无经历则诚实迁移到类似技术点，避免编造精细数据。

**示例代码（TypeScript）：**
```ts
type STAR = {
  situation: string;
  task: string;
  action: string[];
  result: string;
};

const starExample: STAR = {
  situation: "流式聊天首屏慢，用户流失高",
  task: "把 TTFT 从 3s 降到 1s 内",
  action: ["改为 SSE 增量输出", "前端 rAF 合并渲染", "接入超时与重试"],
  result: "TTFT P95 下降至 900ms，完成率提升 12%",
};
```

---

### Q19：上线评估指标？

**答：**  
体验：TTFT、卡顿、错误率；业务：完成率、留存；质量：引用点击、点踩、幻觉投诉；成本：token/检索费用；安全：越权与拦截率。

**示例代码（TypeScript）：**
```ts
type KPIEvent = {
  ttftMs: number;
  success: boolean;
  tokens: number;
  model: string;
};

function reportKPI(event: KPIEvent) {
  navigator.sendBeacon("/metrics/ai-chat", JSON.stringify(event));
}
```

---

### Q20：如何持续学习并落地？

**答：**  
Release notes + 权威源 + PoC；指标门禁灰度回滚；模型/提示词配置化；团队 radar 与评测集沉淀。

**示例代码（TypeScript）：**
```ts
type ExperimentGate = { feature: string; enabled: boolean; rollout: number };

function canaryEnabled(gate: ExperimentGate, userHash: number) {
  return gate.enabled && userHash % 100 < gate.rollout;
}
```

---

## 附：高频发散题速记

- SSE 断线：`Last-Event-ID`、退避重连  
- 竞态：requestId、取消旧请求  
- Markdown 流式：半闭合代码块策略  
- 安全：CSP、sanitize、上传 MIME 不可信  
- i18n：RTL、断行与流式排版  

---

## 专题一：SSE + React 流式聊天（口述稿 + 追问树）

### A. 30～60 秒电梯口述稿

我会用 **HTTP 单向流** 推 token/chunk，常见 **SSE（`text/event-stream`）**，`EventSource` 或 `fetch + ReadableStream`。原因是聊天主要是 **服务端推、客户端展示**，SSE **简单、可观测、贴近 HTTP 网关与鉴权**。  
React 用 hook/store 维护 `messages`，**只对最后一条 assistant 增量 append**；用 **`rAF`/短节流** 合并更新降渲染。同时处理 **断线重连、取消、竞态**，以及 **中间层缓冲** 的「假流式」。Markdown/代码块注意 **流式解析与安全**。

### B. 2～3 分钟展开口述稿

1. **协议：** SSE 适合逐段吐字；WebSocket 偏强双向。  
2. **消费：** `EventSource` 简单、自动重连但 Header 受限；`fetch` stream + POST 更灵活，自管解码与重连。  
3. **解析：** `event`/`data`/空行；多行 `data` 拼接；`id` 续传。  
4. **React：** 稳定 `key`、历史 `memo`、虚拟列表；合并 `setState`。  
5. **可靠性：** `AbortController`、requestId 防竞态、退避重连。  
6. **安全体验：** sanitize、工具返回脱敏；TTFT/断流/帧耗时打点。

### C. 追问树（主问 → 子问 → 得分点）

1. **为何不用 WebSocket？**  
   - 子问：SSE 缺点？→ 单向为主、二进制不便、代理缓冲/超时。  
   - 子问：何时 WebSocket？→ 强双向、高频上行。  

2. **`EventSource` vs `fetch` stream？**  
   - 鉴权？→ Cookie 同域、BFF 代理、谨慎 query token。  
   - POST SSE？→ `EventSource` 仅 GET；POST 用 fetch stream。  

3. **chunk 是否等于 token？**  
   - 缓冲合并；用抓包/网关配置验证。  

4. **React 如何避免每 chunk 卡？**  
   - `rAF` flush；selector 缩小订阅；慎用 `flushSync`。  

5. **虚拟列表 + 流式最后一条？**  
   - `ResizeObserver`、动态高度；`isPinnedToBottom` 自动滚动策略。  

6. **流一半失败？**  
   - 网络 vs 正常结束；重试与去重；消息 `id` 与持久化。  

7. **工具调用/JSON 与流式？**  
   - 状态机 + buffer；或服务端分事件类型。  

8. **Markdown 安全？**  
   - sanitize、CSP、可信高亮链。  

9. **观测？**  
   - TTFT、chunk 间隔、重连率、Stop 率等。

### D. 加压死角预演

- **合并更新 vs 复制不完整？** → 合并的是渲染频率，canonical 内容不丢。  
- **移动端后台断 SSE？** → `visibilitychange` + 续传策略。  
- **HTTPS 页请求 HTTP？** → 混合内容拦截。

### E. 反问面试官

「SSE 是直连网关还是 BFF？Ingress/Nginx 是否有过 **缓冲导致不流式** 的案例？」

### F. 可直接背的核心 TS 片段（SSE 消费器）

```ts
type SSEHandler = {
  onMessage: (text: string) => void;
  onError?: (err: Error) => void;
  onDone?: () => void;
};

export async function consumeSSE(url: string, handler: SSEHandler, signal?: AbortSignal) {
  const resp = await fetch(url, {
    method: "GET",
    headers: { Accept: "text/event-stream" },
    credentials: "include",
    signal,
  });
  if (!resp.ok || !resp.body) throw new Error(`SSE 连接失败: ${resp.status}`);

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const dataLines = frame
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart());
        if (dataLines.length > 0) handler.onMessage(dataLines.join("\n"));
      }
    }
    handler.onDone?.();
  } catch (err) {
    handler.onError?.(err instanceof Error ? err : new Error("SSE 消费异常"));
  } finally {
    reader.releaseLock();
  }
}
```

---

## 专题二：分片上传实现要点（口述稿 + 追问树）

### A. 30～60 秒电梯口述稿

大文件用 **分片**，带 **序号与校验**（整文件/分片 hash 看业务），**受控并发**上传，失败 **退避重试**，齐片后 **合并/完成回调** 触发对象落地或向量化。生产常用 **STS/预签名直传对象存储**，服务端做 **签名、鉴权、合并、落库**。  
断点续传：**客户端持久化进度 + 服务端 list parts 为真相源**。幂等：**`uploadId`/`partNumber`** + 业务 **`Idempotency-Key`**，防重复合并与重复任务。

### B. 2～3 分钟展开口述稿

1. **为何分片：** 超时、弱网、网关 body 限制、内存。  
2. **片大小：** 常见 1～8MB；平衡 QPS 与重传成本；注意云厂商 **最大分片数**。  
3. **hash：** 整文件 hash 支持秒传/去重，大文件 **Worker** 计算；分片 hash 偏损坏检测；能说清用途差异。  
4. **并发：** 并发池、动态降并发；完成判定是 **集合是否齐** 与顺序无关。  
5. **STS 直传：** 创建上传会话 → 临时凭证/预签名 → 直传 → complete；注意 **凭证刷新、CORS、最小权限路径前缀**。  
6. **合并回调：** 以服务端 `CompleteMultipartUpload` 与业务元数据为准；异步向量化 + 前端任务进度。  
7. **断点续传：** `uploadId`、已完成 part 列表；刷新后以服务端为准。  
8. **重试幂等：** 5xx/网络可退避；4xx 分类处理；合并/入库幂等键。  
9. **安全：** MIME 不可信、魔数校验、配额审计、敏感加密策略视合规。

### C. 追问树

1. **片大小约束？** → 过小 QPS/限流；过大重传贵；厂商上限反推。  
2. **并发依据？** → RTT、错误率、HTTP/2；网关限流。  
3. **整文件 MD5 慢？** → Worker、抽样/分段策略、秒传接口。  
4. **STS 风险？** → 过期刷新、路径篡改防护、CORS 与 credentials。  
5. **合并失败？** → 重试 complete；孤儿 multipart 生命周期回收。  
6. **断点只靠 localStorage？** → 不可靠；服务端 list parts。  
7. **哪些可重试？** → 同 `uploadId+partNumber` 覆盖；403/412 先刷新凭证。  
8. **防重复向量化？** → 幂等键、任务表唯一约束、队列去重。  
9. **MIME 校验？** → 服务端魔数、扫描异步。

### D. 加压死角预演

- **多 tab 同文件？** → BroadcastChannel 互斥或服务端会话去重。  
- **上传完任务丢？** → 完成态≠处理态；可查询状态机 + 告警。  
- **预签名泄露？** → 短 TTL、最小权限、随机路径。

### E. 反问面试官

「multipart 还是自建切片？向量化 **同步触发还是队列**？未完成 multipart **自动回收**与 **重复完成** 如何防？」

### F. 可直接背的核心 TS 片段（分片上传并发池）

```ts
type UploadPart = { index: number; blob: Blob };
type UploadCtx = { uploadId: string; file: File };

async function uploadPart(ctx: UploadCtx, part: UploadPart): Promise<void> {
  const resp = await fetch(`/upload/part?uploadId=${ctx.uploadId}&partNumber=${part.index + 1}`, {
    method: "PUT",
    body: part.blob,
  });
  if (!resp.ok) throw new Error(`分片上传失败: part=${part.index}, status=${resp.status}`);
}

export async function uploadWithPool(ctx: UploadCtx, chunkSize = 2 * 1024 * 1024, concurrency = 4) {
  const parts: UploadPart[] = [];
  const total = Math.ceil(ctx.file.size / chunkSize);
  for (let i = 0; i < total; i++) {
    parts.push({ index: i, blob: ctx.file.slice(i * chunkSize, (i + 1) * chunkSize) });
  }

  let cursor = 0;
  const worker = async () => {
    while (cursor < parts.length) {
      const current = parts[cursor++];
      let retries = 2;
      while (true) {
        try {
          await uploadPart(ctx, current);
          break;
        } catch (err) {
          if (retries-- <= 0) throw err;
          await new Promise((r) => setTimeout(r, 300 * (2 - retries))); // 简单退避
        }
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, parts.length) }, () => worker()));
  await fetch("/upload/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uploadId: ctx.uploadId }),
  });
}
```

---

## 专题三：同一场面试中从 SSE 自然过渡到上传的话术

### 1. 面试官常见钩子

- 「流式你清楚了，那大文件/知识库上传怎么做？」

### 2. 过渡桥梁句（选一种练熟）

**版本 A（业务链路）**  
我前面讲流式，是解决 **模型输出怎么持续、可靠到前端**；上传是镜像问题：**用户大输入怎么持续、可靠到后端/存储**。所以按 HTTP 大流量做分片、并发、可恢复，以及服务端确认完成——和 SSE 一样要关注 **网关超时、代理缓冲、失败可观测与重试**。

**版本 B（工程同类）**  
SSE 关注 **长连接、分块到达、UI 合并更新**；上传也是 **分段到达 + 状态机**，方向相反。两者都要 **可取消、可重试、服务端真相源**。

**版本 C（短平快）**  
流式是读路径持续交付；上传是写路径持续交付——**分片 + 可恢复会话**，完成后再异步向量化，用任务状态补齐体验。

### 3. 连贯对话示例

1. 先完整答 **SSE + React**。收束一句：「整体是 **连接管理 + 增量状态 + 合并渲染**。」  
2. 面试官追问上传时，接：「这和流式是同一条链路的另一半：**输出要稳定，知识输入也要稳定**。」再展开分片、STS、complete、异步任务与打点。

### 4. 反背题：用「回扣」代替「分六点」

| 上一段关键词 | 下一段回扣 |
|--------------|------------|
| 合并更新 / 节流 | 上传合并的是「齐片条件」，不是渲染帧 |
| `AbortController` | 切会话断 SSE；上传也要取消，少孤儿分片 |
| 网关缓冲假流式 | 上传也要防超时与 body 限制 → 分片 |
| 服务端真相源 | 流式以事件为准；完成以服务端 complete 为准 |

### 5. 防守反击（为何两件事一起讲）

同屏场景常见：**一边流式对话，一边上传知识库等处理**。架构上两套模块，共享习惯：**可取消、可重试、可观测、完成态定义清晰**。

### 6. 中段小结（30 秒）

聊天流式解决 **增量输出的体验与性能**；上传解决 **增量写入的可靠与成本**。两者都把 **完成态** 定义清楚，避免 UI 假成功。

### 7. 反问（共建讨论）

「上传是 **直传对象存储** 还是 **经 BFF**？向量化是 **同步触发** 还是 **队列异步**？」——决定进度展示与失败补偿。

### 8. 可直接背的核心 TS 片段（流式状态机）

```ts
type ChatFlowState =
  | "idle"
  | "stream_connecting"
  | "streaming"
  | "stream_error"
  | "upload_pending"
  | "uploading"
  | "upload_done"
  | "done";

type ChatFlowEvent =
  | "START_STREAM"
  | "STREAM_CHUNK"
  | "STREAM_FAIL"
  | "ASK_UPLOAD"
  | "UPLOAD_START"
  | "UPLOAD_SUCCESS"
  | "FINISH";

const transitions: Record<ChatFlowState, Partial<Record<ChatFlowEvent, ChatFlowState>>> = {
  idle: { START_STREAM: "stream_connecting" },
  stream_connecting: { STREAM_CHUNK: "streaming", STREAM_FAIL: "stream_error" },
  streaming: { ASK_UPLOAD: "upload_pending", FINISH: "done", STREAM_FAIL: "stream_error" },
  stream_error: { START_STREAM: "stream_connecting" },
  upload_pending: { UPLOAD_START: "uploading", FINISH: "done" },
  uploading: { UPLOAD_SUCCESS: "upload_done", STREAM_FAIL: "stream_error" },
  upload_done: { FINISH: "done" },
  done: {},
};

function transit(state: ChatFlowState, event: ChatFlowEvent): ChatFlowState {
  return transitions[state][event] ?? state;
}
```

---

## 专题四：影石360 题图专项 Q/A（含 TypeScript 示例）

> 这一部分与前文统一为 Q/A 风格，便于按题抽背。

### Q21：如何在前端实现「流式 Markdown 解析器」，并避免标签截断？

**答：**  
我会做 **增量解析 + 不完整缓存 + 安全渲染**。每次 chunk 到达后先拼到 buffer，只解析「已闭合结构」，比如完整段落、闭合代码块；未闭合部分留在 `pendingBuffer`。渲染层使用 `requestAnimationFrame` 合并更新，避免每个字符都触发重渲染。最后统一做 sanitize，防止 XSS。

```ts
type StreamParseResult = {
  safeHtml: string;
  restBuffer: string;
};

export function parseMarkdownIncrementally(input: string): StreamParseResult {
  const fenceCount = (input.match(/```/g) ?? []).length;
  const hasUnclosedFence = fenceCount % 2 === 1;
  if (!hasUnclosedFence) {
    return { safeHtml: sanitizeHtml(markdownToHtml(input)), restBuffer: "" };
  }
  const lastFence = input.lastIndexOf("```");
  return {
    safeHtml: sanitizeHtml(markdownToHtml(input.slice(0, lastFence))),
    restBuffer: input.slice(lastFence),
  };
}

function markdownToHtml(md: string): string {
  return md;
}

function sanitizeHtml(html: string): string {
  return html;
}
```

---

### Q22：如何用 Web Worker 并行处理多个 AI 流式响应，并做跨线程状态同步？

**答：**  
主线程做 UI 与状态聚合，Worker 做 CPU 密集计算（摘要压缩、关键词抽取、结构化处理）。消息协议统一带 `requestId + channel + seq`，避免串流。状态由主线程作为单一真相源，Worker 只回传计算结果。

```ts
type WorkerResp = {
  requestId: string;
  channel: "body" | "summary";
  processed: string;
};

const worker = new Worker(new URL("./stream.worker.ts", import.meta.url), { type: "module" });
const state = new Map<string, { body: string; summary: string }>();

worker.onmessage = (e: MessageEvent<WorkerResp>) => {
  const { requestId, channel, processed } = e.data;
  const prev = state.get(requestId) ?? { body: "", summary: "" };
  prev[channel] += processed;
  state.set(requestId, prev);
  renderUI(prev);
};
```

---

### Q23：低代码平台里，如何设计 AI 驱动的流式 UI 生成器？

**答：**  
用 **Schema 驱动 + 组件白名单注册表 + 版本化协议**。AI 只返回受控 JSON，不直接下发可执行脚本。前端做 schema 校验，失败降级到兜底组件；表达式能力也要受限，避免执行任意代码。

```ts
type UISchema =
  | { type: "form"; fields: Array<{ key: string; label: string; widget: "input" | "select" }> }
  | { type: "chart"; chartType: "line" | "bar"; data: Array<Record<string, number | string>> };

function renderBySchema(schema: UISchema) {
  switch (schema.type) {
    case "form":
      return renderForm(schema.fields);
    case "chart":
      return renderChart(schema.chartType, schema.data);
    default:
      return renderFallback("暂不支持的组件类型");
  }
}
```

---

### Q24：微前端下多个 AI 子应用如何共享“当前模型版本”状态？

**答：**  
同域可先用 `BroadcastChannel`；复杂场景再上主应用事件总线或配置中心。状态建议包含 `modelId/modelVersion/updatedAt`，并带版本戳防止旧状态覆盖新状态。

```ts
type ModelState = {
  modelId: string;
  modelVersion: string;
  updatedAt: number;
};

const channel = new BroadcastChannel("ai-model-state");

export function publishModelState(state: ModelState) {
  channel.postMessage({ type: "MODEL_STATE_UPDATE", payload: state });
}
```

---

### Q25：请设计 AI 聊天的“乐观更新”策略。

**答：**  
用户提交后立即插入一条 `assistant-pending` 占位消息，流式到达后按 `requestId` 绑定并替换内容，失败则切换 `error` 态并提供重试。状态机建议：`pending -> streaming -> done | error`。

```ts
type MsgStatus = "pending" | "streaming" | "done" | "error";
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: MsgStatus;
}
```

---

### Q26：万条级对话历史如何做毫秒级搜索与过滤？

**答：**  
不要只在前端全量 `filter`。服务端做倒排索引与组合查询（关键词+时间+模型），前端只做当前页二次筛选。输入防抖 + `AbortController` 取消旧请求 + 游标分页，避免深分页性能劣化。

---

### Q27：如何设计超长 AI 文档（数万 Token）虚拟化渲染与快速定位？

**答：**  
文档按块切分，构建块索引与高度缓存；视口仅渲染可见区 + overscan。定位时按标题/关键词映射到块 id，再滚动到 `offsetTop`。动态高度通过 `ResizeObserver` 回填。

```ts
interface BlockMeta {
  id: string;
  estHeight: number;
  realHeight?: number;
  offsetTop: number;
}

function locateByBlockId(blocks: BlockMeta[], blockId: string): number {
  return blocks.find((b) => b.id === blockId)?.offsetTop ?? 0;
}
```

---

### Q28：如何用 WebGL/Canvas 做 AI 图像高性能实时预览（缩放、拖拽、滤镜）？

**答：**  
简单场景用 Canvas2D，复杂滤镜和多图层优先 WebGL。性能上配合 `OffscreenCanvas`、DPR 控制、拖拽中的降采样与节流重绘；画质上使用缩略图优先展示，原图延迟加载。

---

### Q29：AI 多模态输出（文本+图像+表格）如何分阶段渲染提首屏？

**答：**  
按优先级拆三阶段：先文本骨架，再缩略图/低精表格，最后高清资源和复杂交互。数据端配合优先级分片返回，前端模块化 suspense，首屏模块优先占用主线程预算。

---

### Q30：AI 应用打开时如何做“资源预加载”？

**答：**  
资源分层：强依赖（模型配置、权限、开关）优先加载；高频资源（热门 Prompt）次之；冷资源按需加载。配合 ETag/版本号避免脏缓存，并给关键预加载加超时兜底。

```ts
async function preloadCriticalResources(signal: AbortSignal) {
  return Promise.allSettled([
    fetch("/api/model-config", { signal }),
    fetch("/api/prompt-templates?scope=hot", { signal }),
    fetch("/api/feature-flags", { signal }),
  ]);
}
```

---

### Q31：如何用 WASM 加速本地 AI 推理并与 JS 无缝交互？

**答：**  
核心计算下沉 WASM，前端 JS 负责调度与 UI。优化重点是减少跨边界调用次数、使用 `TypedArray`、放进 Worker 防主线程阻塞。

```ts
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}
```

---

### Q32：实时语音转文字场景，如何用 WebAudio API 降 CPU/内存占用？

**答：**  
优先 `AudioWorklet`，统一采样率，按 20ms/40ms 分帧上传，并加 VAD 静音检测减少无效数据。内部用环形缓冲区减少频繁内存分配，页面不可见时主动降频省电。

---

### Q33：如何用 TypeScript 抽象兼容 SSE/WebSocket 的流式接口？

**答：**  
提炼统一事件模型：`onOpen/onChunk/onError/onDone`。不同传输实现适配同一个 `StreamTransport<TChunk, TErr>` 即可，业务侧零感知切换。

```ts
export interface StreamHandler<TChunk, TErr = Error> {
  onOpen?: () => void;
  onChunk: (chunk: TChunk) => void;
  onError?: (err: TErr) => void;
  onDone?: () => void;
}

export interface StreamTransport<TChunk, TErr = Error> {
  connect(handler: StreamHandler<TChunk, TErr>): Promise<void>;
  close(): void;
}
```

---

### Q34：递归对话树如何定义 TS 类型，避免循环引用导致类型爆炸？

**答：**  
采用“节点实体字典 + childrenIds 引用”模式，不要深层嵌套对象。这样既好做归一化存储，也能避免递归类型无限展开。

```ts
type NodeId = string;

interface ChatNode {
  id: NodeId;
  parentId?: NodeId;
  childrenIds: NodeId[];
  role: "user" | "assistant";
  content: string;
}

interface ChatTreeStore {
  rootId: NodeId;
  nodes: Record<NodeId, ChatNode>;
}
```

---

### Q35～Q40：影石360题可发散追问（速记）

**答：**  
- Q35 串流问题如何防？→ `requestId` + 会话校验 + 切换即取消旧请求  
- Q36 错误重试分级？→ 5xx/超时可退避重试；鉴权/配额错误不重试  
- Q37 SSE vs WS 一句话？→ 单向流式优先 SSE，强双向优先 WS  
- Q38 流式渲染安全？→ sanitize + CSP + 链接安全属性  
- Q39 关键监控指标？→ TTFT、流中断率、错误率、重试成功率、token 成本  
- Q40 生命周期建模？→ 状态机管理 `pending/streaming/done/error/cancelled`

---

## 专题五：口语化面试回答稿（可直接说）

> 用法：每题先说 20～30 秒短答，再看面试官反应决定是否展开到 1～2 分钟。

### 1）流式 Markdown 解析（短答稿）

我在流式渲染里一般不会每个 chunk 全量 parse，而是维护一个 `pendingBuffer`，只消费能闭合的 Markdown 结构，像没闭合的代码块会先缓存，等下一段来了再一起解析。这样能避免页面抖动和半截标签。渲染层我会用 `requestAnimationFrame` 合并更新，同时做 sanitize，避免 XSS。

### 2）Web Worker 并行流（短答稿）

如果要同时生成正文和摘要，我会把文本处理放 Worker，主线程只做状态聚合和 UI。消息里统一带 `requestId + channel + seq`，避免串流。主线程是单一真相源，这样跨线程同步会稳定很多。

### 3）低代码 + AI 动态渲染（短答稿）

我不会让 AI 直接返回 JSX，而是返回受控 JSON Schema。前端通过组件注册表做白名单映射，先校验 schema 再渲染，不通过就降级兜底。这样在安全性和可控性上都更稳。

### 4）微前端共享模型版本（短答稿）

同域场景我优先 `BroadcastChannel` 做轻量同步，复杂点就主应用统一托管模型配置。消息带版本和时间戳，防止旧状态覆盖新状态。这样多个子应用切模型时能保持一致。

### 5）乐观更新（短答稿）

用户发消息后我会先插入一条 assistant 占位消息，状态是 pending，流式数据来了再渐进替换；如果失败，切成 error 并给重试按钮。关键是 `requestId` 绑定和状态机清晰，避免并发下错绑内容。

### 6）万条历史搜索（短答稿）

毫秒级搜索我会把主搜索放服务端索引，前端只做当前页轻筛。输入加防抖，查询切换用 `AbortController` 取消旧请求，再配游标分页，整体延迟和资源占用都会更可控。

### 7）超长文档虚拟化（短答稿）

我会把文档按块切分，做虚拟列表，只渲染可见区和少量预渲染区域。再配一个块索引支持快速定位到章节/关键词。动态高度用 `ResizeObserver` 回填，滚动体验会比较稳。

### 8）WebGL/Canvas 图像预览（短答稿）

简单编辑我用 Canvas2D，复杂滤镜和多图层会用 WebGL。性能上会做 DPR 控制、拖拽中降采样、节流重绘，必要时用 `OffscreenCanvas`。先展示缩略图，原图异步补齐，首屏会更快。

### 9）多模态分阶段渲染（短答稿）

我会按优先级分三段：先文字可读，再低精图片和表格占位，最后再上高清和复杂交互。这样用户很快“有内容可看”，体感会比一次性全量渲染好很多。

### 10）资源预加载（短答稿）

我会按资源重要性分层预加载：模型配置和权限是必须，热门 Prompt 是高频，其他冷资源按需。关键请求配超时兜底和版本校验，避免缓存命中旧配置导致线上问题。

### 11）WASM 加速（短答稿）

我会把相似度计算这类高频数值逻辑放 WASM，JS 负责调度。优化重点是批量调用、`TypedArray` 传参、Worker 隔离。这样既能提性能，也不容易卡主线程。

### 12）实时语音转文字（短答稿）

我会用 `AudioWorklet` 做音频处理，统一采样率，按固定帧上传，再配 VAD 减少静音片段。内部用环形缓冲减少 GC 抖动，页面后台时降频，CPU 和电量表现会更好。

### 13）TS 泛型流式接口（短答稿）

我会先抽一个统一的流接口，比如 `onOpen/onChunk/onError/onDone`，然后让 SSE 和 WebSocket 都实现同一个 transport。这样业务层不感知底层协议，后期切换成本低。

### 14）递归引用与类型爆炸（短答稿）

对话树我一般不做深度嵌套对象，而是用节点字典加 `childrenIds` 引用。这样类型不会无限展开，状态管理也更适合做归一化和增量更新。

---

## 文档结尾

你现在这份文档可以这样用：

- 「一面～三面」做基础题库扫盲；  
- 「专题一～三」做深度项目口述；  
- 「专题四」专攻影石360同类 AI 前端工程题；  
- 「专题五」用于现场即答（短答 -> 追问展开）。

如果你愿意，我下一步可以继续把「专题五」再压缩成 **一页 A4 速记版（每题 3 句）**，适合面试前 10 分钟快速过一遍。
