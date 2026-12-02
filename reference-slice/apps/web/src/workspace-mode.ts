export type WorkspaceMode = "personal" | "exercise";
export const EXERCISE_DATABASE_NAME = "green-core-exercise-v1";
export const EXERCISE_SESSION_LOCK = "green-core:exercise-session-v1";
export function workspaceMode(search: string): WorkspaceMode {
  // The explicit training flag cannot be overridden by a duplicate parameter.
  return new URLSearchParams(search).getAll("gc-workspace").includes("exercise") ? "exercise" : "personal";
}
export const isExerciseDatabase = (name: string) => name === EXERCISE_DATABASE_NAME;
export const workspaceDbName = (mode: WorkspaceMode) => mode === "exercise" ? EXERCISE_DATABASE_NAME : "green-core";
// Keep the previously released personal journal keys byte-for-byte compatible.
export const journalNamespace = (mode: WorkspaceMode, scope: string) => mode === "exercise" ? "exercise-v1:" + scope : scope;
export function workspaceModeUrl(href: string, mode: WorkspaceMode): string {
  const url = new URL(href);
  if (mode === "exercise") url.searchParams.set("gc-workspace", "exercise");
  else url.searchParams.delete("gc-workspace");
  return url.href;
}
