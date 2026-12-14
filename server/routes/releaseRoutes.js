import { Router } from 'express';
import multer from 'multer';
import {
  listReleases,
  createRelease,
  getRelease,
  updateRelease,
  deleteRelease,
  analyzeRelease,
  previewReport,
  importReport,
} from '../controllers/releaseController.js';
import { requireAuth } from '../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      const err = new Error('Only .csv files are allowed.');
      err.statusCode = 400;
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    cb(null, true);
  },
});

const router = Router();
router.use(requireAuth);

router.get('/', listReleases);
router.post('/', createRelease);
router.get('/:id', getRelease);
router.put('/:id', updateRelease);
router.delete('/:id', deleteRelease);
router.post('/:id/analyze', analyzeRelease);
router.post('/:id/report-preview', upload.single('file'), previewReport);
router.post('/:id/import-report', upload.single('file'), importReport);

export default router;
