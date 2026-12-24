import { Router } from 'express';
import { createHealthRouter } from './health.routes.js';
import projectRoutes from './project.routes.js';
import serviceRoutes from './service.routes.js';
import dependencyRoutes from './dependency.routes.js';
import changeRequestRoutes from './changeRequest.routes.js';

export function createApiRouter({ environment = 'development' } = {}) {
  const router = Router();

  router.use('/health', createHealthRouter({ environment }));
  router.use('/projects', projectRoutes);
  router.use('/services', serviceRoutes);
  router.use('/dependencies', dependencyRoutes);
  router.use('/changes', changeRequestRoutes);

  return router;
}
