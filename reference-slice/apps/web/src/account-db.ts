// A shared cache is deliberately separate from the existing personal database.
// The caller must obtain the opaque user ID from the authenticated server
// session, not from an email address, URL parameter or previous session.
import Dexie from "dexie";
import { GreenCoreDB } from "./local-db.ts";

function accountDatabaseName(accountId: string): string {
  if (typeof accountId !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(accountId))
    throw new Error("Invalid account identifier");
  return "green-core-account-v1:" + accountId;
}

/** A separate namespace, not an origin-level access-control mechanism. */
export class AccountGreenCoreDB extends GreenCoreDB {
  constructor(readonly accountId: string) { super(accountDatabaseName(accountId)); }
}

export function createAccountDatabase(accountId: string): AccountGreenCoreDB {
  return new AccountGreenCoreDB(accountId);
}

/**
 * Explicit local cache deletion for one account, including items, outbox,
 * cursor/replica metadata and recovery records. Stop shared activity and close
 * account handles in all tabs before calling. Never call on ordinary logout
 * without an explicit retention decision: pending intentions would be lost.
 * Does not delete exports, server records, backups or other browser stores.
 */
export async function eraseAccountDatabase(accountId: string): Promise<void> {
  await Dexie.delete(accountDatabaseName(accountId));
}
