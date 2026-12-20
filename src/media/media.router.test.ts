import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created in this order, so the newest is last.
  async function createItems(
    items: { title: string; status?: string; rating?: number }[],
  ): Promise<void> {
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  }

  async function titles(url: string): Promise<string[]> {
    const res = await agent.get(url);
    expect(res.status).toBe(200);
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  const mixedItems = [
    { title: "Three", status: "completed", rating: 3 },
    { title: "Planned", status: "planned" },
    { title: "Five", status: "completed", rating: 5 },
    { title: "Unrated", status: "completed" },
    { title: "One", status: "completed", rating: 1 },
  ];

  it("puts the highest ratings first when no order is given", async () => {
    await createItems(mixedItems);

    expect(await titles("/media?sort=rating")).toEqual([
      "Five",
      "Three",
      "One",
      "Unrated",
      "Planned",
    ]);
  });

  it("puts the highest ratings first with order=desc", async () => {
    await createItems(mixedItems);

    expect(await titles("/media?sort=rating&order=desc")).toEqual([
      "Five",
      "Three",
      "One",
      "Unrated",
      "Planned",
    ]);
  });

  it("puts the lowest ratings first with order=asc and unrated items last", async () => {
    await createItems(mixedItems);

    expect(await titles("/media?sort=rating&order=asc")).toEqual([
      "One",
      "Three",
      "Five",
      "Unrated",
      "Planned",
    ]);
  });

  it("orders items with the same rating newest first in both directions", async () => {
    await createItems([
      { title: "Old four", status: "completed", rating: 4 },
      { title: "Old unrated" },
      { title: "New four", status: "completed", rating: 4 },
      { title: "New unrated" },
    ]);

    const expected = ["New four", "Old four", "New unrated", "Old unrated"];
    expect(await titles("/media?sort=rating&order=desc")).toEqual(expected);
    expect(await titles("/media?sort=rating&order=asc")).toEqual(expected);
  });

  it("keeps the default order when no item has a rating", async () => {
    await createItems([
      { title: "First" },
      { title: "Second", status: "in_progress" },
      { title: "Third", status: "completed" },
    ]);

    expect(await titles("/media?sort=rating")).toEqual(await titles("/media"));
  });

  it("sorts only the items the status filter picks", async () => {
    await createItems(mixedItems);

    const res = await agent.get("/media?status=completed&sort=rating");

    expect(res.body).toMatchObject({
      items: [
        { title: "Five" },
        { title: "Three" },
        { title: "One" },
        { title: "Unrated" },
      ],
      totalItems: 4,
    });
  });

  it("cuts pages from the sorted list with the same totals", async () => {
    await createItems(mixedItems);

    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        agent.get(`/media?sort=rating&page=${page}&perPage=2`),
      ),
    );
    const unsorted = await agent.get("/media?page=1&perPage=2");

    expect(pages[1]?.body).toMatchObject({
      items: [{ title: "One" }, { title: "Unrated" }],
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
    });
    for (const res of pages) {
      expect(res.body).toMatchObject({
        totalItems: (unsorted.body as { totalItems: number }).totalItems,
        totalPages: (unsorted.body as { totalPages: number }).totalPages,
      });
    }
    const allTitles = pages.flatMap((res) =>
      (res.body as { items: { title: string }[] }).items.map((i) => i.title),
    );
    expect(allTitles).toEqual(await titles("/media?sort=rating"));
  });

  it("moves an item that leaves completed into the unrated tail", async () => {
    await createItems(mixedItems);
    const five = await prisma.mediaItem.findFirstOrThrow({
      where: { title: "Five" },
    });

    await agent.patch(`/media/${five.id}`).send({ status: "in_progress" });

    expect(await titles("/media?sort=rating")).toEqual([
      "Three",
      "One",
      "Unrated",
      "Five",
      "Planned",
    ]);
  });

  it("rejects an unknown sort field", async () => {
    const res = await agent.get("/media?sort=title");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.sort");
  });

  it("rejects an unknown order", async () => {
    const res = await agent.get("/media?sort=rating&order=up");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.order");
  });

  it("rejects order without sort", async () => {
    const res = await agent.get("/media?order=asc");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.order");
  });
});

describe("GET /media filtered by type", () => {
  // Created in this order, so the newest is last.
  const mixedItems = [
    { title: "Dune", type: "book", status: "completed", rating: 4 },
    { title: "Alien", type: "movie", status: "completed", rating: 3 },
    { title: "Heat", type: "movie", status: "planned" },
    { title: "Fargo", type: "series", status: "in_progress" },
    { title: "Up", type: "movie", status: "completed" },
    { title: "Hades", type: "game", status: "planned" },
    { title: "Jaws", type: "movie", status: "completed", rating: 5 },
    { title: "Rocky", type: "movie", status: "completed" },
  ];

  async function createItems(): Promise<void> {
    for (const item of mixedItems) {
      await agent.post("/media").send(item);
    }
  }

  async function titles(url: string): Promise<string[]> {
    const res = await agent.get(url);
    expect(res.status).toBe(200);
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("returns only the items of the requested type", async () => {
    await createItems();

    const res = await agent.get("/media?type=movie");

    expect(res.body).toMatchObject({
      items: [
        { title: "Rocky", type: "movie" },
        { title: "Jaws", type: "movie" },
        { title: "Up", type: "movie" },
        { title: "Heat", type: "movie" },
        { title: "Alien", type: "movie" },
      ],
      page: 1,
      perPage: 20,
      totalItems: 5,
      totalPages: 1,
    });
  });

  it("returns every type without the parameter", async () => {
    await createItems();

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 8 });
  });

  it("applies type and status together", async () => {
    await createItems();

    expect(await titles("/media?type=movie&status=completed")).toEqual([
      "Rocky",
      "Jaws",
      "Up",
      "Alien",
    ]);
  });

  it("sorts the filtered items by rating with the unrated ones newest first", async () => {
    await createItems();

    expect(
      await titles("/media?type=movie&status=completed&sort=rating"),
    ).toEqual(["Jaws", "Alien", "Rocky", "Up"]);
  });

  it("cuts pages from the filtered list and counts only matching items", async () => {
    await createItems();

    const res = await agent.get("/media?type=movie&page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "Up" }, { title: "Heat" }],
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
    });
  });

  it("returns an empty page for a type the user has no items of", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=game");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("returns empty items for a page past the last one", async () => {
    await createItems();

    const res = await agent.get("/media?type=movie&page=9");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 5 });
  });

  it("moves an item whose type changes to the other type's list", async () => {
    await createItems();
    const dune = await prisma.mediaItem.findFirstOrThrow({
      where: { title: "Dune" },
    });

    await agent.patch(`/media/${dune.id}`).send({ type: "movie" });

    expect(await titles("/media?type=book")).toEqual([]);
    expect(await titles("/media?type=movie")).toContain("Dune");
  });

  it.each([
    ["an unknown value", "type=podcast"],
    ["an empty value", "type="],
    ["a value in another letter case", "type=Movie"],
    ["a repeated parameter", "type=movie&type=book"],
  ])("rejects %s", async (_case, query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.type");
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when sorted by rating", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?sort=rating");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when filtered by type", async () => {
    await agent.post("/media").send({ title: "Doom", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Doom" }],
      totalItems: 1,
    });
  });
});
