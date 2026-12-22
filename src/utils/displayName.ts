// Keep account IDs stable for sessions, votes and saved drafts.
export function displayName(id: string) {
  return id === 'Marcel' ? 'Marcelino' : id;
}
