import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { UserRole } from '../middleware/auth.js';
import { conflict, forbidden, unauthorized } from '../middleware/errorHandler.js';
import { PublicUser, toPublicUser, UserRepository, UserRow } from '../repositories/user.repository.js';
import { LoginInput, RegisterInput } from '../validators/auth.validators.js';

export const DEMO_ACCOUNTS: Record<UserRole, { name: string; email: string }> = {
  user: { name: 'Demo Guest', email: 'demo@mintpass.app' },
  admin: { name: 'Demo Admin', email: 'demo-admin@mintpass.app' },
};

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

/**
 * Handles user registration, credential verification, and JWT issuance.
 */
export class AuthService {
  private readonly users: UserRepository;

  constructor(
    pool: Pool,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string
  ) {
    this.users = new UserRepository(pool);
  }

  /**
   * Registers a standard `'user'` account; public registration never accepts elevated roles.
   */
  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw conflict('An account with this email already exists.', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const created = await this.users.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    return {
      token: this.signToken(created),
      user: toPublicUser(created),
    };
  }

  /** Verifies email/password credentials and returns a signed JWT access token. */
  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.users.findByEmail(input.email);
    if (!user) {
      throw unauthorized('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.password_hash);
    if (!passwordMatches) {
      throw unauthorized('Invalid email or password.');
    }

    return {
      token: this.signToken(user),
      user: toPublicUser(user),
    };
  }

  /** Signs in as the requested demo account (`user` or `admin`), creating it safely on first use. */
  async loginDemo(role: UserRole = 'user'): Promise<AuthResponse> {
    const account = DEMO_ACCOUNTS[role];
    let user = await this.users.findByEmail(account.email);
    if (!user) {
      const randomPassword = crypto.randomBytes(24).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, 12);
      user = await this.users.findOrCreateDemoUser({
        name: account.name,
        email: account.email,
        passwordHash,
        role,
      });
    }

    if (user.role !== role) {
      throw forbidden(`Demo account role mismatch for ${account.email}.`);
    }

    return {
      token: this.signToken(user),
      user: toPublicUser(user),
    };
  }

  private signToken(user: UserRow): string {
    return jwt.sign(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      this.jwtSecret,
      {
        expiresIn: this.jwtExpiresIn as jwt.SignOptions['expiresIn'],
      }
    );
  }
}
