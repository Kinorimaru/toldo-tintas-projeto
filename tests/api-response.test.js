import test from "node:test";
import assert from "node:assert/strict";
import { readJson } from "../lib/api-response.js";

function streamedJson(parts) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part));
      controller.close();
    }
  });
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: stream,
    duplex: "half"
  });
}

test("aceita JSON em fluxo sem Content-Length dentro do limite", async () => {
  const request = streamedJson(['{"name":', '"Toldo Tintas"}']);
  assert.deepEqual(await readJson(request, 64), { name: "Toldo Tintas" });
});

test("interrompe JSON em fluxo que ultrapassa o limite real", async () => {
  const request = streamedJson(['{"value":"', "12345678901234567890", '"}']);
  await assert.rejects(
    () => readJson(request, 16),
    error => error?.status === 413
  );
});

test("rejeita JSON malformado sem expor erro interno", async () => {
  const request = streamedJson(['{"incompleto":']);
  await assert.rejects(
    () => readJson(request, 64),
    error => error?.status === 400
  );
});
