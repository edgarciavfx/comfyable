import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Outputs, collectOutputFiles } from "@comfyable/assets";
import { Client, ComfyExecutionError } from "@comfyable/client";
import { Execution } from "@comfyable/execution";
import { Queue } from "@comfyable/queue";
import type { ComfyPrompt } from "@comfyable/types";

const here = dirname(fileURLToPath(import.meta.url));
const defaultPromptPath = resolve(here, "../fixtures/text-to-image.json");

const baseUrl = process.env["COMFY_URL"] ?? "http://127.0.0.1:8188";
const promptPath = process.env["COMFY_PROMPT"] ?? defaultPromptPath;
const outDir = resolve(process.env["COMFY_OUT"] ?? "./out");

const client = new Client({ baseUrl });

const stats = await client.systemStats();
console.log(
  "connected:",
  stats.system?.os ?? "unknown",
  "· devices:",
  stats.devices?.length ?? 0,
);

const ws = await client.connect();
console.log("ws open (clientId:", client.clientId, ")");

const prompt = JSON.parse(await readFile(promptPath, "utf-8")) as ComfyPrompt;
console.log("prompt:", promptPath);

const queue = new Queue(client);
const submission = await queue.submit(prompt);
console.log("submitted:", submission.promptId, "· number:", submission.number);

const execution = new Execution(ws, submission.promptId);
execution.on("executing", (m) => {
  console.log("  executing:", m.data.node ?? "(done)");
});
execution.on("progress", (m) => {
  console.log(`  progress: ${m.data.value}/${m.data.max}`);
});
execution.on("cached", (m) => {
  console.log("  cached:", m.data.nodes.join(", "));
});

const shutdown = async (): Promise<void> => {
  try {
    await queue.interrupt();
  } catch {
    // best-effort
  }
  await ws.close();
  process.exit(130);
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

try {
  const result = await execution.done();
  const outputNodes = Object.keys(result.outputs);
  console.log("done:", outputNodes.length, "output node(s)");

  const files = collectOutputFiles({
    prompt: null,
    outputs: result.outputs,
  });
  if (files.length > 0) {
    await mkdir(outDir, { recursive: true });
    const outputs = new Outputs(client);
    for (const file of files) {
      const bytes = await outputs.download(file);
      const path = join(outDir, file.filename);
      await writeFile(path, bytes);
      console.log("wrote:", path, `(${bytes.length} bytes)`);
    }
  }
} catch (err) {
  if (err instanceof ComfyExecutionError) {
    console.error(
      err.interrupted ? "interrupted:" : "execution failed:",
      err.nodeId,
      err.nodeType,
      "-",
      err.exceptionMessage,
    );
    process.exitCode = 1;
  } else {
    throw err;
  }
} finally {
  await ws.close();
}
