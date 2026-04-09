import User from '../models/User.js';
import { parseResumeFile, validateResumeFile as aiValidateResumeFile } from '../services/aiService.js';
import { extractTextFromDocument } from '../utils/documentExtractor.js';

// POST /api/resume/validate  (public — no auth required, used during signup)
export const validateResumeFile = async (req, res) => {
  try {
    console.log('Resume validation request received');
    
    // Check if file was uploaded
    if (!req.file) {
      console.log('No file uploaded');
      return res.status(400).json({
        isResume: false,
        error: 'No file uploaded. Please upload a PDF or Word document.'
      });
    }

    const { mimetype, buffer, originalname } = req.file;
    console.log('File received:', { filename: originalname, mimetype, size: buffer.length });

    // Only accept PDF or Word files
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
    if (!allowedTypes.includes(mimetype)) {
      console.log('Invalid file type:', mimetype);
      return res.status(400).json({
        isResume: false,
        error: 'Only PDF or Word resumes are accepted. Please upload a .pdf or .docx file.'
      });
    }

    // Check file size (max 10MB)
    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({
        isResume: false,
        error: 'File is too large. Maximum file size is 10MB.'
      });
    }

    // Extract text from the document
    let extractedText;
    try {
      console.log('Extracting text from', mimetype);
      extractedText = await extractTextFromDocument(buffer, mimetype);
      console.log('Text extracted, length:', extractedText.length);
    } catch (extractError) {
      console.error('Document extraction failed:', extractError.message);
      console.error('Full error:', extractError);
      return res.status(400).json({
        isResume: false,
        error: extractError.message || 'Failed to read the document. Please ensure it is a valid PDF or Word file.'
      });
    }

    // Send extracted text to OpenRouter for validation
    let result;
    try {
      result = await aiValidateResumeFile(extractedText);
      console.log('AI validation result:', result);
    } catch (aiError) {
      console.error('AI validation error:', aiError.message);
      return res.status(500).json({
        isResume: false,
        error: 'AI validation service error. Please try again: ' + (aiError.message || 'Unknown error')
      });
    }
    
    if (!result || !result.isResume || result.confidence < 40) {
      return res.status(400).json({
        isResume: false,
        confidence: result?.confidence || 0,
        error: result?.reason || 'Not a valid resume. Please upload a professional resume file.'
      });
    }

    res.json({
      isResume: true,
      confidence: result.confidence,
      reason: result.reason || 'Resume accepted! Skills and projects will be extracted.'
    });
  } catch (error) {
    console.error('Resume validation error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ isResume: false, error: 'Validation failed. Please try again.' });
  }
};

// POST /api/resume/parse
export const parseAndSaveResume = async (req, res) => {
  try {
    console.log('Resume parse request received');
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please upload a PDF or Word document.' });
    }

    const { buffer, mimetype, originalname } = req.file;
    console.log('File received for parsing:', { filename: originalname, mimetype, size: buffer.length });

    // Extract text from the document
    let extractedText;
    try {
      console.log('Extracting text from', mimetype);
      extractedText = await extractTextFromDocument(buffer, mimetype);
      console.log('Text extracted, length:', extractedText.length);
    } catch (extractError) {
      console.error('Document extraction failed:', extractError.message);
      return res.status(400).json({
        error: extractError.message || 'Failed to read the document. Please ensure it is a valid PDF or Word file.'
      });
    }

    if (!extractedText || extractedText.trim().length < 20) {
      return res.status(400).json({ error: 'Could not extract meaningful text from the document. Please upload a text-based resume.' });
    }

    // Use AI to parse the extracted text
    let parsedData;
    try {
      parsedData = await parseResumeFile(extractedText);
      console.log('Parsed resume data:', { skills: parsedData.skills?.length, projects: parsedData.projects?.length });
    } catch (err) {
      console.error('AI parse error:', err.message);
      return res.status(400).json({ error: err.message || 'Failed to parse resume. Please ensure it is a valid professional resume.' });
    }

    if (!parsedData || typeof parsedData !== 'object') {
      return res.status(500).json({ error: 'AI returned invalid data. Please try again.' });
    }

    // Extract skills and projects from parsed data
    const skills = Array.isArray(parsedData.skills) ? parsedData.skills : [];
    const projects = Array.isArray(parsedData.projects)
      ? parsedData.projects.map(p => ({
          name: p.name || '',
          description: p.description || '',
          technologies: Array.isArray(p.technologies) ? p.technologies : [],
        }))
      : [];

    // Save resume + extracted skills & projects to MongoDB
    let user;
    try {
      user = await User.findByIdAndUpdate(
        req.user._id,
        {
          resume: parsedData,
          skills,
          projects,
        },
        { new: true }
      ).select('-password');
    } catch (dbErr) {
      console.error('MongoDB save error:', dbErr.message);
      return res.status(500).json({ error: 'Failed to save resume data. Please try again.' });
    }

    res.json({ resume: parsedData, skills, projects, user });
  } catch (error) {
    console.error('Resume parse error:', error);
    // Defensive: never let an unhandled error crash the server
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to parse resume. ' + (error.message || '') });
    }
  }
};

// POST /api/resume/save  (save already-parsed resume data directly)
export const saveResume = async (req, res) => {
  try {
    const { resumeData } = req.body;
    if (!resumeData) {
      return res.status(400).json({ error: 'Resume data is required.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { resume: resumeData },
      { new: true }
    ).select('-password');

    res.json({ resume: resumeData, user });
  } catch (error) {
    console.error('Resume save error:', error);
    res.status(500).json({ error: 'Failed to save resume.' });
  }
};

// GET /api/resume
export const getResume = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('resume');
    res.json({ resume: user?.resume || null });
  } catch (error) {
    console.error('Get resume error:', error);
    res.status(500).json({ error: 'Failed to get resume.' });
  }
};
