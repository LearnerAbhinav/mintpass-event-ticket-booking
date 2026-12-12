import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';

export function createAuthRouter(controller: AuthController): Router {
  const router = Router();
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.post('/demo', controller.demo);
  return router;
}
