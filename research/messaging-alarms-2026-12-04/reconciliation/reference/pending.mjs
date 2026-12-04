// One outstanding user-confirmed command per signed-in account and workspace.
// Storage is an adapter so the lab can test reload and response loss.
export function pendingQueue(storage, scope) {
  const key = 'gc-lab-pending:' + scope.actor + ':' + scope.workspace
  const get = () => JSON.parse(storage.getItem(key) ?? 'null')
  const clear = () => storage.removeItem(key)
  return {
    get, clear,
    save(cmd, until) {
      if (cmd.actor !== scope.actor || cmd.workspace !== scope.workspace) throw new Error('Scope changed')
      if (get()) throw new Error('Check the existing attempt first')
      storage.setItem(key, JSON.stringify({ cmd, until }))
    },
    async retry({ now, send, lookup }) {
      const row = get()
      if (!row) return { code: 'empty' }
      try {
        if (now >= row.until) {
          const found = await lookup(row.cmd.op)
          if (found?.code === 'accepted') { clear(); return found }
          return { code: 'unknown_expired' }
        }
        const response = await send(row.cmd)
        clear()
        return response
      } catch {
        return { code: 'unknown' }
      }
    },
  }
}
