export async function drainLibraryQueue({ state, canSync, save, acknowledge }) {
  const blockedEntities = new Set()
  let rejected = null

  while (canSync()) {
    const operation = state.pending.find(item => !blockedEntities.has(item.entity))
    if (!operation) break

    let saved
    try {
      saved = await save(operation)
    } catch (error) {
      // A discrete data or permissions rejection can be local to this record.
      // Connection failures still pause the entire queue for a later retry.
      if (!/^(22|23)|^42501$/.test(error?.code || '')) throw error
      blockedEntities.add(operation.entity)
      rejected ||= error
      continue
    }
    state = await acknowledge(operation, saved)
  }

  return { state, rejected }
}
