import { Router } from 'express';
import {
  listProjects,
  getStats,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  reanalyzeProject,
  createProjectSchema,
  updateProjectSchema,
} from '../controllers/projectController.js';
import {
  createShareLink,
  listShareLinks,
  revokeShareLink,
  createShareSchema,
} from '../controllers/shareController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.use(requireAuth);

router.get('/stats', getStats);
router.get('/', listProjects);
router.post('/', validateBody(createProjectSchema), createProject);
router.get('/:id', getProject);
router.put('/:id', validateBody(updateProjectSchema), updateProject);
router.delete('/:id', deleteProject);
router.post('/:id/reanalyze', aiLimiter, reanalyzeProject);

// Shareable client clarification links
router.post('/:id/share', validateBody(createShareSchema), createShareLink);
router.get('/:id/shares', listShareLinks);
router.post('/:id/shares/:shareId/revoke', revokeShareLink);

export default router;
