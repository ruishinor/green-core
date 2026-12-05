import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID, SHAREABLE_FIELDS } from "@gc/domain";
import { GreenCoreDB, type LocalItem } from "../apps/web/src/local-db.ts";
import { createAccountDatabase } from "../apps/web/src/account-db.ts";
import { createSharedCopies } from "../apps/web/src/repo.ts";
import { copyFields, personalValues, shareToGroup, shareable } from "../apps/web/src/share.ts";
import { pruneGroups, purgeGroup, storedGroups, purgeGroupJournal, groupJournal, rememberAccess, rememberedAccess, forgetAccess } from "../apps/web/src/group-cache.ts";
import { classifySync, deleteHold, DELETE_HOLD_MS } from "../apps/web/src/group-sync.ts";
import { dismissRecovery } from "../apps/web/src/recovery-choice.ts";
import { groupFromUrl, groupUrl } from "../apps/web/src/workspace-context.ts";

const time = "2026-12-05T10:00:00.000Z";
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
function personal(overrides: Partial<LocalItem> = {}): LocalItem {
  return { ...newItemFields("task", { type: "Point", coordinates: [11.05, 59.95] }), id: crypto.randomUUID(), workspaceId: PERSONAL_WORKSPACE_ID,
    version: 0, deleted: false, createdBy: "local-user", createdAt: time, updatedBy: "local-user", updatedAt: time, syncState: "local",
    title: "Ta med kart", note: "Ligger i skuffen", priority: "high", dueAt: "2026-12-06T08:00:00.000Z", referenceName: "Skuff 2",
    locationLabel: "Hjemme", sortKey: "a0", ...overrides } as LocalItem;
}
/** A server that applies every push and returns its own rows on pull. */
function server(status: "applied" | "rejected" | 404 | "offline" = "applied") {
  const pushed: any[] = [];
  const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    if (status === "offline") throw new TypeError("Failed to fetch");
    if (status === 404) return json({ error: "not found" }, 404);
    if (String(url).includes("/push")) {
      const ops = JSON.parse(String(init!.body)).ops;
      pushed.push(...ops);
      return json({ results: ops.map((op: any) => status === "applied" ? { opId: op.opId, status: "applied", version: 1, seq: 1 } : { opId: op.opId, status: "rejected", reason: "role cannot write" }) });
    }
    return json({ items: [], cursor: 0, more: false });
  }) as typeof globalThis.fetch;
  return { pushed, deps: { baseUrl: "https://example.test", fetch } };
}

describe("sharing copies with a group", () => {
  it("copies only shareable fields to new identities and leaves the personal original untouched", async () => {
    const item = personal();
    expect(personalValues(item).sort()).toEqual(["dueAt", "locationLabel", "priority", "referenceName"]);
    const [fields] = copyFields([item]);
    expect(Object.keys(fields!).sort()).toEqual([...SHAREABLE_FIELDS].filter(k => k in item).sort());
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
    try {
      await expect(createSharedCopies(db, { workspaceId: PERSONAL_WORKSPACE_ID, actor: db.accountId }, [fields!])).rejects.toThrow(/group/);
      await expect(createSharedCopies(db, { workspaceId: group, actor: db.accountId }, [{ ...fields!, priority: "high" } as never])).rejects.toThrow(/Personal fields/);
      const { pushed, deps } = server();
      expect(await shareToGroup(db, group, [item], deps)).toEqual({ state: "shared", count: 1 });
      expect(pushed).toHaveLength(1);
      expect(pushed[0].type).toBe("create");
      expect(pushed[0].itemId).not.toBe(item.id);
      expect(pushed[0].fields).toEqual(fields);
      expect(JSON.stringify(pushed)).not.toMatch(/Skuff 2|Hjemme|2026-12-06T08/);
      const [copy] = await db.items.where("workspaceId").equals(group).toArray();
      expect(copy).toMatchObject({ title: "Ta med kart", createdBy: db.accountId, version: 1 });
      expect(copy!.priority).toBeUndefined();
      expect(item.priority).toBe("high");
    } finally { await db.delete(); }
  });

  it("makes independent copies for two groups and skips deleted or other-map items", async () => {
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), a = crypto.randomUUID(), b = crypto.randomUUID();
    const live = personal({ title: "Møteplass" }), gone = personal({ title: "Slettet", deleted: true }), other = personal({ title: "Annet kart", workspaceId: a });
    expect(shareable([live, gone, other]).map(i => i.title)).toEqual(["Møteplass"]);
    try {
      await shareToGroup(db, a, [live, gone, other], server().deps);
      await shareToGroup(db, b, [live], server().deps);
      const [ca] = await db.items.where("workspaceId").equals(a).toArray(), [cb] = await db.items.where("workspaceId").equals(b).toArray();
      expect(ca!.id).not.toBe(cb!.id);
      expect(await db.items.count()).toBe(2);
    } finally { await db.delete(); }
  });

  it("reports queued while offline, and keeps nothing the group refused or after removal", async () => {
    const item = personal();
    for (const [status, expected, left] of [["offline", "queued", 1], ["rejected", "failed", 0], [404, "failed", 0]] as const) {
      const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
      try {
        const outcome = await shareToGroup(db, group, [item], server(status).deps);
        expect(outcome.state).toBe(expected);
        expect(await db.items.count()).toBe(left);
        expect(await db.outbox.count()).toBe(left);
        expect(await db.recovery.count()).toBe(0);
      } finally { await db.delete(); }
    }
  });
});

describe("leaving or losing a group", () => {
  it("removes everything stored for a group the account is no longer in, and nothing else", async () => {
    const account = "acc-" + crypto.randomUUID(), keep = crypto.randomUUID(), gone = crypto.randomUUID();
    const db = createAccountDatabase(account);
    try {
      for (const ws of [keep, gone]) {
        await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
        await db.drafts.put({ key: `${ws}:x`, workspaceId: ws, recordId: crypto.randomUUID(), isNew: true, kind: "note", baseUpdatedAt: null, base: {}, fields: { title: "utkast" }, savedAt: time, tabId: "t" } as never);
        await db.meta.put({ key: `cursor:${ws}`, value: 3 });
      }
      expect((await storedGroups(db)).sort()).toEqual([keep, gone].sort());
      expect(await pruneGroups(account, [keep], () => createAccountDatabase(account))).toEqual([gone]);
      const check = createAccountDatabase(account);
      try {
        for (const table of [check.items, check.outbox, check.drafts]) expect(await table.where("workspaceId").equals(gone).count()).toBe(0);
        expect(await check.items.where("workspaceId").equals(keep).count()).toBe(1);
        expect(await check.meta.get(`cursor:${gone}`)).toBeUndefined();
        expect((await check.meta.get(`cursor:${keep}`))?.value).toBe(3);
      } finally { check.close(); }
    } finally { await db.delete(); }
  });

  it("never touches the personal database", async () => {
    const personalDb = new GreenCoreDB("personal-" + crypto.randomUUID());
    try {
      await personalDb.items.add(personal());
      await purgeGroup(personalDb, crypto.randomUUID());
      expect(await personalDb.items.count()).toBe(1);
    } finally { await personalDb.delete(); }
  });

  it("clears unsaved drawings and the remembered access", () => {
    const store = new Map<string, string>();
    const storage = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null, getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() } as Storage;
    const ws = crypto.randomUUID(), other = crypto.randomUUID();
    storage.setItem(`gc-draft-v1:${groupJournal("acc", ws)}:completed-drawing:1`, "x");
    storage.setItem(`gc-draft-v1:${groupJournal("acc", other)}:completed-drawing:1`, "y");
    purgeGroupJournal(storage, "acc", ws);
    expect([...store.keys()]).toEqual([`gc-draft-v1:${groupJournal("acc", other)}:completed-drawing:1`]);
    rememberAccess(storage, { accountId: "acc", groups: [{ id: ws, name: "Familie", icon: "home", role: "member" }] });
    expect(rememberedAccess(storage)?.groups[0]?.name).toBe("Familie");
    forgetAccess(storage);
    expect(rememberedAccess(storage)).toBeNull();
  });

  it("closes a refused new item and removes its local copy", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
      const report = await (await import("../apps/web/src/sync-client.ts")).syncOnce(db, ws, server("rejected").deps);
      expect(report.rejected).toBe(1);
      const [entry] = await db.recovery.toArray();
      await expect(dismissRecovery(db, "someone-else", ws, entry!.opId)).rejects.toThrow(/Wrong account/);
      expect(await dismissRecovery(db, account, ws, entry!.opId)).toEqual({ kind: "dismissed", version: 0 });
      expect(await db.items.count()).toBe(0);
      expect(await db.recovery.count()).toBe(1);
      await expect(dismissRecovery(db, account, ws, entry!.opId)).rejects.toThrow(/already/);
    } finally { await db.delete(); }
  });
});

describe("the group map address and sync outcomes", () => {
  it("accepts exactly one valid group id", () => {
    const id = crypto.randomUUID();
    expect(groupFromUrl(`?gc-group=${id.toUpperCase()}`)).toBe(id);
    expect(groupFromUrl(`?gc-group=${id}&gc-group=${crypto.randomUUID()}`)).toBeNull();
    expect(groupFromUrl("?gc-group=../../x")).toBeNull();
    expect(groupUrl(`https://x.test/?a=1&gc-group=${id}`, null)).toBe("https://x.test/?a=1");
  });
  it("maps a removed membership, another account and a lost connection to what the person sees", () => {
    const base = { pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0 };
    expect(classifySync(base)).toBe("ok");
    expect(classifySync({ ...base, error: "pull HTTP 404" })).toBe("removed");
    expect(classifySync({ ...base, error: "push HTTP 409" })).toBe("account");
    expect(classifySync({ ...base, error: "pull HTTP 401" })).toBe("account");
    expect(classifySync({ ...base, error: "TypeError: Failed to fetch" })).toBe("offline");
    expect(classifySync({ ...base, error: "push HTTP 500" })).toBe("failed");
  });
  it("holds a fresh deletion back for the Undo window", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      const now = Date.now();
      await db.outbox.add({ opId: crypto.randomUUID(), workspaceId: ws, createdAt: new Date(now - 1000).toISOString(), attempts: 0,
        op: { type: "delete", opId: crypto.randomUUID(), itemId: crypto.randomUUID(), baseVersion: 1, clientTime: time } } as never);
      expect(await deleteHold(db, ws, now)).toBe(DELETE_HOLD_MS - 1000);
      expect(await deleteHold(db, ws, now + DELETE_HOLD_MS)).toBe(0);
    } finally { await db.delete(); }
  });
});
