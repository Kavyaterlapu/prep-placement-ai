import Session from '../models/Session.js';
import User from '../models/User.js';
import { generateQuestions as aiGenerateQuestions, evaluateAnswers as aiEvaluateAnswers, generateRoadmap as aiGenerateRoadmap } from '../services/aiService.js';

// POST /api/sessions  — generate questions + create session
export const createSession = async (req, res) => {
  try {
    const company = typeof req.body.company === 'string' ? req.body.company.trim() : '';

    if (!company) {
      return res.status(400).json({ error: 'Company name is required.' });
    }

    // Get user's skills & projects from DB
    const user = await User.findById(req.user._id);
    if (!user?.skills || user.skills.length === 0) {
      return res.status(400).json({ error: 'Please upload your resume first. We need your skills to generate questions.' });
    }

    // Build profile from dedicated DB fields for question generation
    const candidateProfile = {
      skills: user.skills,
      projects: user.projects || [],
      experience: user.resume?.experience || [],
    };

    // Use AI to generate a 10-question mixed interview based on skills, projects & company
    const questions = await aiGenerateQuestions(candidateProfile, company);

    // Create session in MongoDB
    const session = await Session.create({
      userId: req.user._id,
      company,
      questions,
      status: 'in-progress',
    });

    res.status(201).json({ session });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ error: 'Failed to create session. ' + error.message });
  }
};

// GET /api/sessions  — list all sessions for current user
export const getSessions = async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ sessions });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ error: 'Failed to get sessions.' });
  }
};

// GET /api/sessions/:id
export const getSession = async (req, res) => {
  try {
    const session = await Session.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    res.json({ session });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({ error: 'Failed to get session.' });
  }
};

// PUT /api/sessions/:id/submit  — submit answers, evaluate, generate roadmap
export const submitSession = async (req, res) => {
  try {
    const { answers } = req.body;

    const session = await Session.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    // Get user data for evaluation context
    const user = await User.findById(req.user._id);

    // Build profile from dedicated DB fields
    const candidateProfile = {
      skills: user.skills || [],
      projects: user.projects || [],
      experience: user.resume?.experience || [],
    };

    // Step 1: Evaluate answers with AI
    const evaluation = await aiEvaluateAnswers(
      session.questions,
      answers,
      session.company,
      candidateProfile
    );

    // Step 2: Generate personalized roadmap with AI
    const roadmap = await aiGenerateRoadmap(
      evaluation,
      user.resume,
      user.yearOfStudy || 'Not specified',
      session.company
    );

    // Combine evaluation + roadmap
    evaluation.roadmap = roadmap;

    // Step 3: Save everything to MongoDB
    session.answers = answers;
    session.evaluation = evaluation;
    session.status = 'completed';
    await session.save();

    res.json({ session });
  } catch (error) {
    console.error('Submit session error:', error);
    res.status(500).json({ error: 'Failed to evaluate. ' + error.message });
  }
};
