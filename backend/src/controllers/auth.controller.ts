import { NextFunction, Request, Response } from 'express';
import { forbidden } from '../middleware/errorHandler.js';
import { AuthService } from '../services/auth.service.js';
import { demoLoginSchema, loginSchema, registerSchema } from '../validators/auth.validators.js';

/** Translates HTTP authentication requests into validated `AuthService` calls. */
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly allowDemoLogin: boolean = true
  ) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = registerSchema.parse(req.body);
      const result = await this.authService.register(input);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = loginSchema.parse(req.body);
      const result = await this.authService.login(input);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  demo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.allowDemoLogin) {
        next(forbidden('Demo login is disabled in this environment.'));
        return;
      }
      const { role } = demoLoginSchema.parse(req.body);
      const result = await this.authService.loginDemo(role);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
