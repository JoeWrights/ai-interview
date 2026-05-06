# AI Demo Monorepo

基于 `turbo` 的 monorepo，包含两个应用：

- `apps/server`: NestJS API 服务
- `apps/fe`: React + Rsbuild + TypeScript 前端可视化页面

## 启动

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会自动选择一个空闲后端端口，并自动注入前端代理；前端端口也由 Rsbuild 自动选择可用端口（启动日志会打印最终地址）。

## 单独运行

```bash
pnpm --filter @demo/server dev
pnpm --filter @demo/fe dev
```

如果单独运行前端并希望代理到指定后端端口，可这样启动：

```bash
SERVER_PORT=3008 pnpm --filter @demo/fe dev
```

## 构建

```bash
pnpm build
```
