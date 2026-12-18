import { readFileSync } from "node:fs";
import { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { z } from "zod";
import { app } from "../app.ts";

// The only routes left out of the description: the ones that serve it.
const UNDOCUMENTED_ROUTES = ["GET /docs", "GET /docs/openapi.yaml"];

// Every operation key of an OpenAPI path item.
const HTTP_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
];

const openApiSchema = z.object({
  openapi: z.string(),
  paths: z.record(z.string(), z.record(z.string(), z.unknown())),
});

// Express 5 keeps its routing table in internal fields; parse them so that
// a change in Express fails this test instead of silently finding nothing.
const layerSchema = z.object({
  rawPath: z.unknown(),
  route: z
    .object({ path: z.string(), methods: z.record(z.string(), z.boolean()) })
    .optional(),
  handle: z.unknown(),
});

// A router is a function with a `stack` of layers.
function stackOf(router: unknown): unknown[] | undefined {
  if (typeof router !== "function" || !("stack" in router)) {
    return undefined;
  }
  return Array.isArray(router.stack) ? (router.stack as unknown[]) : undefined;
}

function joinPath(prefix: string, path: string): string {
  const joined = `${prefix}${path === "/" ? "" : path}`;
  return joined === "" ? "/" : joined;
}

function collectRoutes(stack: unknown[], prefix: string): string[] {
  return stack.flatMap((item) => {
    const layer = layerSchema.parse(item);
    if (layer.route !== undefined) {
      const path = joinPath(prefix, layer.route.path).replace(
        /:(\w+)/g,
        "{$1}",
      );
      const methods = Object.keys(layer.route.methods);
      // A route for every method cannot be compared with the description.
      if (methods.includes("_all")) {
        throw new Error(`Route ${path} uses all(); list its methods instead`);
      }
      return methods.map((method) => `${method.toUpperCase()} ${path}`);
    }
    const nested = stackOf(layer.handle);
    if (nested !== undefined) {
      if (typeof layer.rawPath !== "string") {
        throw new Error(
          `A router is mounted at a path that is not a string: ${String(layer.rawPath)}`,
        );
      }
      return collectRoutes(nested, joinPath(prefix, layer.rawPath));
    }
    return [];
  });
}

function appRoutes(): string[] {
  const stack = stackOf(app.router);
  if (stack === undefined) {
    throw new Error("The app's router has no stack");
  }
  return collectRoutes(stack, "").sort();
}

function documentedRoutes(): string[] {
  const doc = openApiSchema.parse(
    parse(
      readFileSync(new URL("../../docs/openapi.yaml", import.meta.url), "utf8"),
    ),
  );
  return Object.entries(doc.paths)
    .flatMap(([path, item]) =>
      Object.keys(item)
        .filter((key) => HTTP_METHODS.includes(key))
        .map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
}

describe("collectRoutes", () => {
  it("rejects a route for all methods instead of skipping it", () => {
    const router = Router();
    router.all("/export", (_req, res) => res.end());

    expect(() => collectRoutes(router.stack, "")).toThrow("all()");
  });

  it("rejects a router mounted at several paths instead of skipping it", () => {
    const nested = Router();
    nested.get("/", (_req, res) => res.end());
    const router = Router();
    router.use(["/v1", "/v2"], nested);

    expect(() => collectRoutes(router.stack, "")).toThrow("not a string");
  });
});

describe("docs/openapi.yaml", () => {
  it("finds the app's routes", () => {
    expect(appRoutes()).toEqual(
      expect.arrayContaining(["GET /auth/me", "PATCH /media/{id}"]),
    );
  });

  it("describes every route of the app", () => {
    const documented = documentedRoutes();
    const missing = appRoutes().filter(
      (route) =>
        !UNDOCUMENTED_ROUTES.includes(route) && !documented.includes(route),
    );
    expect(missing).toEqual([]);
  });

  it("describes only routes the app has", () => {
    const routes = appRoutes();
    const extra = documentedRoutes().filter((route) => !routes.includes(route));
    expect(extra).toEqual([]);
  });

  it("leaves out the routes that serve the description", () => {
    const routes = appRoutes();
    const documented = documentedRoutes();
    for (const route of UNDOCUMENTED_ROUTES) {
      expect(routes).toContain(route);
      expect(documented).not.toContain(route);
    }
  });
});

describe("GET /docs", () => {
  it("returns the Swagger UI page without a session", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("swagger-ui-bundle.js");
  });

  it("serves the Swagger UI assets", async () => {
    const res = await request(app).get("/docs/swagger-ui-init.js");

    expect(res.status).toBe(200);
    expect(res.text).toContain("/docs/openapi.yaml");
  });
});

describe("GET /docs/openapi.yaml", () => {
  it("returns the description without a session", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.type).toBe("application/yaml");
    expect(openApiSchema.parse(parse(res.text)).openapi).toMatch(/^3\./);
  });
});
