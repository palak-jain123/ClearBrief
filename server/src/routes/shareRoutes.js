import { Router } from 'express';
import {
  getPublicShare,
  submitPublicShare,
  submitShareAnswersSchema,
} from '../controllers/shareController.js';
import { validateBody } from '../middleware/validate.js';
import { shareLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.get('/:token', shareLimiter, getPublicShare);
router.post('/:token/submit', shareLimiter, validateBody(submitShareAnswersSchema), submitPublicShare);

export default router;
