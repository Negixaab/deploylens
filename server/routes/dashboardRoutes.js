import { Router } from 'express';
import { getDashboardStats, getRecentReleases } from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/stats', getDashboardStats);
router.get('/recent-releases', getRecentReleases);

export default router;
