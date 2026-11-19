/** SQLite (in-memory e2e) vs Postgres production column types */
export const timestampColumnType =
  process.env.NODE_ENV === 'test'
    ? ('datetime' as const)
    : ('timestamptz' as const);
