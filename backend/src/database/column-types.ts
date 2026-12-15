/** SQLite (in-memory e2e) vs Postgres production column types */
export const timestampColumnType =
  process.env.NODE_ENV === 'test'
    ? ('datetime' as const)
    : ('timestamptz' as const);

/** JSON columns: sqlite has no jsonb type, so e2e uses simple-json. */
export const jsonColumnType =
  process.env.NODE_ENV === 'test'
    ? ('simple-json' as const)
    : ('jsonb' as const);
