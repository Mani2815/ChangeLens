import { Router } from 'express';
import { validateRequest } from '../middleware/validate.js';
import * as dependencyController from '../controllers/dependency.controller.js';
import { dependencyIdParamSchema } from '../validators/common.validator.js';

const router = Router();

router.delete(
  '/:dependencyId',
  validateRequest({ params: dependencyIdParamSchema }),
  dependencyController.deleteDependency
);

export default router;
