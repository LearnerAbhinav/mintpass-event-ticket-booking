import { Queryable } from '../db/pool.js';
import { UserRole } from '../middleware/auth.js';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

/** Strips `password_hash` and formats dates before returning user data in API responses. */
export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

/** Data-access repository for the `users` table using parameterized SQL queries. */
export class UserRepository {
  constructor(private readonly db: Queryable) {}

  async findByEmail(email: string): Promise<UserRow | null> {
    const result = await this.db.query<UserRow>(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );
    return result.rows[0] ?? null;
  }

  async createUser(params: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRow> {
    const result = await this.db.query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, password_hash, role, created_at`,
      [params.name, params.email.toLowerCase(), params.passwordHash]
    );
    const created = result.rows[0];
    if (!created) {
      throw new Error('Failed to create user.');
    }
    return created;
  }

  async findOrCreateDemoUser(params: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<UserRow> {
    await this.db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [params.name, params.email.toLowerCase(), params.passwordHash, params.role]
    );
    const user = await this.findByEmail(params.email);
    if (!user) {
      throw new Error('Failed to load demo user.');
    }
    return user;
  }
}
