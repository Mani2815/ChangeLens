import { Router } from 'express';
import { createHealthRouter } from './health.routes.js';
import { createDemoAccessMiddleware } from '../middleware/demoAccess.js';
import projectRoutes from './project.routes.js';
import serviceRoutes from './service.routes.js';
import dependencyRoutes from './dependency.routes.js';
import changeRequestRoutes from './changeRequest.routes.js';

export function createApiRouter({
  environment = 'development',
  demoAccessKey = '',
  publicDemoMode = false,
} = {}) {
  const router = Router();
  const effectiveAccessKey = publicDemoMode ? '' : demoAccessKey;
  const accessProtected = Boolean(
    typeof effectiveAccessKey === 'string' && effectiveAccessKey.trim()
  );

  // Health check stays unauthenticated for container liveness/readiness probes.
  router.use('/health', createHealthRouter({ environment, accessProtected, publicDemoMode }));

  // Protect data-bearing and writable routes when not in explicit public demo mode and a key is set.
  router.use(createDemoAccessMiddleware({ demoAccessKey: effectiveAccessKey }));
  router.use('/projects', projectRoutes);
  router.use('/services', serviceRoutes);
  router.use('/dependencies', dependencyRoutes);
  router.use('/changes', changeRequestRoutes);

  return router;
}
