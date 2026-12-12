import { Pool, PoolClient, PoolConfig, QueryResult, QueryResultRow } from 'pg';

export type Queryable = Pick<Pool, 'query'> | Pick<PoolClient, 'query'>;

/**
 * Builds PostgreSQL pool options, enabling TLS for hosted/remote databases while keeping
 * local development and test databases unencrypted by default.
 */
export function buildPoolConfig(connectionString: string): PoolConfig {
  const sslEnv = process.env.DATABASE_SSL?.trim().toLowerCase();
  let useSsl: boolean | undefined;

  if (sslEnv === 'true' || sslEnv === '1' || sslEnv === 'require') {
    useSsl = true;
  } else if (sslEnv === 'false' || sslEnv === '0' || sslEnv === 'disable') {
    useSsl = false;
  }

  let normalizedConnectionString = connectionString;
  let ssl: PoolConfig['ssl'] = undefined;

  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    const sslParam = parsed.searchParams.get('ssl')?.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1';

    if (useSsl === undefined) {
      if (sslMode === 'disable' || sslParam === 'false' || sslParam === '0') {
        useSsl = false;
      } else if (
        sslMode === 'require' ||
        sslMode === 'verify-ca' ||
        sslMode === 'verify-full' ||
        sslMode === 'no-verify' ||
        sslParam === 'true' ||
        sslParam === '1' ||
        hostname.endsWith('.render.com') ||
        (process.env.NODE_ENV === 'production' && !isLocalHost)
      ) {
        useSsl = true;
      }
    }

    if (useSsl !== undefined) {
      // Strip URL SSL query params so pg-connection-string does not override explicit ssl options.
      parsed.searchParams.delete('sslmode');
      parsed.searchParams.delete('ssl');
      parsed.searchParams.delete('uselibpqcompat');
      normalizedConnectionString = parsed.toString();
      ssl = useSsl ? { rejectUnauthorized: false } : false;
    }
  } catch {
    if (useSsl === true) {
      ssl = { rejectUnauthorized: false };
    } else if (useSsl === false) {
      ssl = false;
    }
  }

  return {
    connectionString: normalizedConnectionString,
    ...(ssl !== undefined ? { ssl } : {}),
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

/**
 * Creates a configured PostgreSQL connection pool for application or test usage.
 */
export function createPool(connectionString: string): Pool {
  return new Pool(buildPoolConfig(connectionString));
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
