import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { conflict, unauthorized } from '../middleware/errorHandler.js';
import { PublicUser, toPublicUser, UserRepository, UserRow } from '../repositories/user.repository.js';
import { LoginInput, RegisterInput } from '../validators/auth.validators.js';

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
