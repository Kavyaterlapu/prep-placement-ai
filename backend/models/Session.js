import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  company: {
    type: String,
    required: [true, 'Company name is required'],
  },
  questions: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
    // Array of { id, text, type, difficulty, hint, expectedApproach }
  },
  answers: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
    // { q1: "answer text", q2: "answer text", ... }
  },
  evaluation: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
    // { overallScore, readinessTier, sectionScores, feedback: [{ questionId, score, feedback, improvedAnswer }], strengths, weaknesses, roadmap }
  },
  status: {
    type: String,
    enum: ['in-progress', 'completed'],
    default: 'in-progress',
  },
}, {
  timestamps: true,
});

const Session = mongoose.model('Session', sessionSchema);
export default Session;
