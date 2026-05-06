import net from "node:net";
import { spawn } from "node:child_process";

function pickFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("failed to resolve free port")));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

async function main() {
  const serverPort = await pickFreePort();
  console.log(`[dev-orchestrator] selected backend port: ${serverPort}`);

  const child = spawn("pnpm", ["turbo", "run", "dev"], {
    stdio: "inherit",
    env: {
      ...process.env,
      SERVER_PORT: String(serverPort)
    }
  });

  const forwardSignal = (signal) => {
    if (!child.killed) child.kill(signal);
  };

  process.on("SIGINT", forwardSignal);
  process.on("SIGTERM", forwardSignal);

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error("[dev-orchestrator] failed:", error);
  process.exit(1);
});
