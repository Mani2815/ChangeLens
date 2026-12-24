import { Router } from 'express';
import { validateRequest } from '../middleware/validate.js';
import * as changeController from '../controllers/changeRequest.controller.js';
import { changeIdParamSchema, checkIdParamSchema } from '../validators/common.validator.js';
import {
  createCheckBodySchema,
  emptyBodySchema,
  updateChangeBodySchema,
  updateCheckBodySchema,
} from '../validators/changeRequest.validator.js';

const router = Router();

router.get(
  '/:changeId',
  validateRequest({ params: changeIdParamSchema }),
  changeController.getChange
);
router.patch(
  '/:changeId',
  validateRequest({ params: changeIdParamSchema, body: updateChangeBodySchema }),
  changeController.updateChange
);
router.delete(
  '/:changeId',
  validateRequest({ params: changeIdParamSchema }),
  changeController.deleteChange
);

router.post(
  '/:changeId/analyze',
  validateRequest({ params: changeIdParamSchema, body: emptyBodySchema }),
  changeController.analyzeChange
);
router.get(
  '/:changeId/readiness',
  validateRequest({ params: changeIdParamSchema }),
  changeController.getReadiness
);
router.post(
  '/:changeId/approve',
  validateRequest({ params: changeIdParamSchema, body: emptyBodySchema }),
  changeController.approveChange
);

router.get(
  '/:changeId/checks',
  validateRequest({ params: changeIdParamSchema }),
  changeController.listChecks
);
router.post(
  '/:changeId/checks',
  validateRequest({ params: changeIdParamSchema, body: createCheckBodySchema }),
  changeController.createCheck
);
router.patch(
  '/:changeId/checks/:checkId',
  validateRequest({ params: checkIdParamSchema, body: updateCheckBodySchema }),
  changeController.updateCheck
);
router.delete(
  '/:changeId/checks/:checkId',
  validateRequest({ params: checkIdParamSchema }),
  changeController.deleteCheck
);

export default router;
