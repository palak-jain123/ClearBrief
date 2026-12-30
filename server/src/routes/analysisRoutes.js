import { Router } from 'express';
import { analyze, getAiStatus, analyzeSchema } from '../controllers/analysisController.js';
import { validateBody } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.get('/status', getAiStatus);
router.post('/', aiLimiter, validateBody(analyzeSchema), analyze);

export default router;
