import { Router } from 'express';
import { validateRequest } from '../middleware/validate.js';
import * as projectController from '../controllers/project.controller.js';
import * as serviceController from '../controllers/service.controller.js';
import * as dependencyController from '../controllers/dependency.controller.js';
import * as changeController from '../controllers/changeRequest.controller.js';
import { emptyQuerySchema, projectIdParamSchema } from '../validators/common.validator.js';
import {
  createProjectBodySchema,
  listProjectsQuerySchema,
  updateProjectBodySchema,
} from '../validators/project.validator.js';
import {
  createServiceBodySchema,
  listServicesQuerySchema,
} from '../validators/service.validator.js';
import {
  createDependencyBodySchema,
  listDependenciesQuerySchema,
} from '../validators/dependency.validator.js';
import {
  createChangeBodySchema,
  listChangesQuerySchema,
} from '../validators/changeRequest.validator.js';

const router = Router();

router.get(
  '/',
  validateRequest({ query: listProjectsQuerySchema }),
  projectController.listProjects
);
router.post(
  '/',
  validateRequest({ body: createProjectBodySchema }),
  projectController.createProject
);

router.get(
  '/:projectId',
  validateRequest({ params: projectIdParamSchema }),
  projectController.getProject
);
router.patch(
  '/:projectId',
  validateRequest({ params: projectIdParamSchema, body: updateProjectBodySchema }),
  projectController.updateProject
);
router.delete(
  '/:projectId',
  validateRequest({ params: projectIdParamSchema }),
  projectController.deleteProject
);

router.get(
  '/:projectId/dashboard',
  validateRequest({ params: projectIdParamSchema, query: emptyQuerySchema }),
  projectController.getProjectDashboard
);

router.get(
  '/:projectId/services',
  validateRequest({ params: projectIdParamSchema, query: listServicesQuerySchema }),
  serviceController.listProjectServices
);
router.post(
  '/:projectId/services',
  validateRequest({ params: projectIdParamSchema, body: createServiceBodySchema }),
  serviceController.createService
);

router.get(
  '/:projectId/dependencies',
  validateRequest({ params: projectIdParamSchema, query: listDependenciesQuerySchema }),
  dependencyController.listProjectDependencies
);
router.post(
  '/:projectId/dependencies',
  validateRequest({ params: projectIdParamSchema, body: createDependencyBodySchema }),
  dependencyController.createDependency
);

router.get(
  '/:projectId/changes',
  validateRequest({ params: projectIdParamSchema, query: listChangesQuerySchema }),
  changeController.listProjectChanges
);
router.post(
  '/:projectId/changes',
  validateRequest({ params: projectIdParamSchema, body: createChangeBodySchema }),
  changeController.createChange
);

export default router;
