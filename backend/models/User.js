import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
  },
  photoURL: {
    type: String,
    default: null,
  },
  yearOfStudy: {
    type: String,
    default: '',
    // e.g. "1st Year", "2nd Year", "3rd Year", "4th Year", "Graduate", "Working Professional"
  },
  resume: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
    // Full parsed resume JSON backup
  },
  skills: {
    type: [String],
    default: [],
    // Extracted from resume: ["JavaScript", "React", "Node.js", ...]
  },
  projects: {
    type: [{
      name: { type: String },
      description: { type: String },
      technologies: { type: [String], default: [] },
    }],
    default: [],
    // Extracted from resume
  },
}, {
  timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

const User = mongoose.model('User', userSchema);
export default User;
