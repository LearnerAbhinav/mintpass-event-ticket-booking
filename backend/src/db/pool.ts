import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

export type Queryable = Pick<Pool, 'query'> | Pick<PoolClient, 'query'>;

/**
 * Creates a configured PostgreSQL connection pool for application or test usage.
 */
export function createPool(connectionString: string): Pool {
  return new Pool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

/**
 * Executes a callback inside an explicit database transaction (`BEGIN` / `COMMIT`),
 * rolling back automatically if any statement or domain check throws.
 */
export async function withTransaction<T>(
  pool: Pool,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {
      // Ignore rollback errors so the original error surfaces
    });
    throw error;
  } finally {
    client.release();
  }
}

export async function queryRows<T extends QueryResultRow>(
  db: Queryable,
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result: QueryResult<T> = await db.query<T>(text, params);
  return result.rows;
}
