import { Router } from 'express';
import { createHealthRouter } from './health.routes.js';
import { createDemoAccessMiddleware } from '../middleware/demoAccess.js';
import projectRoutes from './project.routes.js';
import serviceRoutes from './service.routes.js';
import dependencyRoutes from './dependency.routes.js';
import changeRequestRoutes from './changeRequest.routes.js';

export function createApiRouter({ environment = 'development', demoAccessKey = '' } = {}) {
  const router = Router();
  const accessProtected = Boolean(typeof demoAccessKey === 'string' && demoAccessKey.trim());

  // Health check stays unauthenticated for container liveness/readiness probes.
  router.use('/health', createHealthRouter({ environment, accessProtected }));

  // Protect all data-bearing and writable API routes when DEMO_ACCESS_KEY is configured.
  router.use(createDemoAccessMiddleware({ demoAccessKey }));
  router.use('/projects', projectRoutes);
  router.use('/services', serviceRoutes);
  router.use('/dependencies', dependencyRoutes);
  router.use('/changes', changeRequestRoutes);

  return router;
}
