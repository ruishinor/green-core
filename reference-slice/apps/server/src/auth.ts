// Invite-only authentication with better-auth. Sign-up succeeds only for an email
// that has a pending, unexpired invitation. Accepted invitations become memberships.
import { betterAuth } from "better-auth";
import pg from "pg";
import { config } from "./config.ts";

// Runs entirely as gc_app. Invitation checks go through SECURITY DEFINER functions
// gc_has_invitation / gc_accept_invitations (migration 001), not owner credentials.
const authPool = new pg.Pool({ connectionString: config.appDatabaseUrl, max: 5 });

export const auth = betterAuth({
  database: authPool,
  secret: config.authSecret,
  baseURL: config.baseUrl,
  trustedOrigins: [config.baseUrl, "http://localhost:5173", "http://localhost:4173"],
  emailAndPassword: { enabled: true, minPasswordLength: 12, autoSignIn: true },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (process.env.GC_BOOTSTRAP_OWNER_EMAIL && user.email === process.env.GC_BOOTSTRAP_OWNER_EMAIL) return;
          const r = await authPool.query("select gc_has_invitation($1) as ok", [user.email]);
          if (!r.rows[0].ok) return false; // not invited: refuse to create the account
        },
        after: async (user) => {
          await authPool.query("select gc_accept_invitations($1, $2)", [user.email, user.id]);
        },
      },
    },
  },
});
export async function closeAuth() { await authPool.end(); }
