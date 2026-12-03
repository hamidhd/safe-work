// Initial seed data is managed on the server in server/db.ts via src/data/initialData.ts.
export async function importSeedIfNeeded(): Promise<void> {
  // No-op on client: SQLite server initializes seed records automatically
}
