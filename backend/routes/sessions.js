import express from 'express';
import { createSession, getSessions, getSession, submitSession } from '../controllers/sessionController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.post('/', auth, createSession);               // Generate questions + create session
router.get('/', auth, getSessions);                   // List all sessions
router.get('/:id', auth, getSession);                 // Get single session
router.put('/:id/submit', auth, submitSession);       // Submit answers → evaluate → roadmap

export default router;
