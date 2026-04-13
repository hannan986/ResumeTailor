const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  baseResume: { type: String, required: true },
  tailoredResume: { type: String },
  jobDescription: { type: String },
  jobTitle: { type: String },
  company: { type: String },
  matchScore: { type: Number },
  missingKeywords: [{ type: String }],
  coverLetter: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Resume', resumeSchema);
