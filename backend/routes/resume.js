import express from 'express';
import multer from 'multer';
import { validateResumeFile, parseAndSaveResume, saveResume, getResume } from '../controllers/resumeController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

// Configure multer for file uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and Word documents are allowed'));
    }
  }
});

router.post('/validate', upload.single('file'), validateResumeFile);          // Public — validate file is a real resume
router.post('/parse', auth, upload.single('file'), parseAndSaveResume);       // Auth — AI parse + save to MongoDB
router.post('/save', auth, saveResume);                // Auth — save pre-parsed data
router.get('/', auth, getResume);                      // Auth — get user's resume

export default router;
