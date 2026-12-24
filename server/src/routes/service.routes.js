import { Router } from 'express';
import { validateRequest } from '../middleware/validate.js';
import * as serviceController from '../controllers/service.controller.js';
import { serviceIdParamSchema } from '../validators/common.validator.js';
import { updateServiceBodySchema } from '../validators/service.validator.js';

const router = Router();

router.get(
  '/:serviceId',
  validateRequest({ params: serviceIdParamSchema }),
  serviceController.getService
);
router.patch(
  '/:serviceId',
  validateRequest({ params: serviceIdParamSchema, body: updateServiceBodySchema }),
  serviceController.updateService
);
router.delete(
  '/:serviceId',
  validateRequest({ params: serviceIdParamSchema }),
  serviceController.deleteService
);

export default router;
