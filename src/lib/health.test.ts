import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkHealth } from "./health";

let server: Server | undefined;

async function listen(handler: RequestListener) {
  const created = createServer(handler);
  server = created;
  await new Promise<void>((resolve) =>
    created.listen(0, "127.0.0.1", () => resolve()),
  );
  return `http://127.0.0.1:${(created.address() as AddressInfo).port}`;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

const degraded = { status: "degraded", app: "ok", database: "unreachable" };

describe("checkHealth", () => {
  it("is ok when the database answers true", async () => {
    let path: string | undefined;
    const url = await listen((req, res) => {
      path = req.url;
      res.setHeader("content-type", "application/json").end("true");
    });
    expect(await checkHealth(url, "key")).toEqual({
      status: "ok",
      app: "ok",
      database: "ok",
    });
    expect(path).toBe("/rest/v1/rpc/health_check");
  });

  it("is degraded when the function is missing", async () => {
    const url = await listen((_req, res) => {
      res.statusCode = 404;
      res
        .setHeader("content-type", "application/json")
        .end('{"message":"not found"}');
    });
    expect(await checkHealth(url, "key")).toEqual(degraded);
  });

  it("is degraded when nothing is listening", async () => {
    const url = await listen(() => {});
    server?.close();
    expect(await checkHealth(url, "key", 3_000)).toEqual(degraded);
  });

  it("gives up when the database hangs", async () => {
    const url = await listen(() => {});
    expect(await checkHealth(url, "key", 200)).toEqual(degraded);
  });
});
