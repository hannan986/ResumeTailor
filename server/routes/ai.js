const express = require('express');
const OpenAI = require('openai');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const auth = require('../middleware/auth');
const { db } = require('../db');

const router = express.Router();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Upload resume file (PDF or DOCX) and extract text
router.post('/parse-resume', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const mime = req.file.mimetype;
    let text = '';

    if (mime === 'application/pdf') {
      const data = await pdfParse(req.file.buffer);
      text = data.text;
    } else if (
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mime === 'application/msword'
    ) {
      const result = await mammoth.extractRawText({ buffer: req.file.buffer });
      text = result.value;
    } else {
      return res.status(400).json({ message: 'Only PDF or Word (.docx) files are supported' });
    }

    if (!text.trim()) return res.status(400).json({ message: 'Could not extract text from file' });

    res.json({ text: text.trim() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to parse file' });
  }
});

// Tailor resume to job description
router.post('/tailor', auth, async (req, res) => {
  try {
    const { baseResume, jobDescription, jobTitle, company } = req.body;

    if (!baseResume || !jobDescription)
      return res.status(400).json({ message: 'Resume and job description are required' });

    const prompt = `You are an expert resume writer and ATS optimization specialist.

TASK: Tailor the following resume to perfectly match the job description provided.

STRICT REQUIREMENTS:
1. Each work experience section MUST have a MINIMUM of 9 bullet points — do not write fewer than 9 bullets per job role
2. Rewrite and expand every bullet point to include relevant keywords from the job description
3. Add new bullet points (up to 12-13 per role) that highlight relevant accomplishments, tools, and responsibilities matching the job
4. Prioritize skills, tools, and technologies mentioned in the job description
5. Keep the same chronological structure and do NOT change job titles, companies, or dates
6. Do NOT fabricate experience — expand on what is already there using job-relevant language
7. Use strong action verbs to start each bullet point
8. Make it ATS-optimized with proper keywords throughout
9. Format each experience section clearly with the role header followed by bullet points starting with "•"

FORMATTING RULES (CRITICAL):
- Do NOT use markdown formatting — no **, no *, no #, no __
- Write the candidate name in PLAIN CAPITAL LETTERS (e.g. JOHN DOE)
- Section headers like Skills, Summary, Education should be in PLAIN CAPITAL LETTERS followed by a colon or on their own line
- Job role headers format: "MM/YY – MM/YY | Job Title at Company"
- Bullet points start with "•"
- Separate sections with a blank line
- Plain text only — this will be converted to a professional PDF/Word document

BASE RESUME:
${baseResume}

JOB DESCRIPTION:
${jobDescription}

Return ONLY the tailored resume text. Every experience section must have at least 9 bullet points.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const tailoredResume = completion.choices[0].message.content;

    // Calculate match score
    const scorePrompt = `Analyze how well this resume matches the job description.
Return a JSON object with:
- score: number (0-100, ATS match percentage)
- missingKeywords: array of important keywords from job description missing in resume (max 10)
- strengths: array of 3 matching strengths

Resume: ${tailoredResume}
Job Description: ${jobDescription}

Return ONLY valid JSON, no explanation.`;

    const scoreCompletion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: scorePrompt }],
      temperature: 0.3,
    });

    let scoreData = { score: 0, missingKeywords: [], strengths: [] };
    try {
      const raw = scoreCompletion.choices[0].message.content;
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) scoreData = JSON.parse(jsonMatch[0]);
    } catch {}

    const resume = await db.create('resumes', {
      userId: req.user.id,
      title: jobTitle ? `${jobTitle} at ${company || 'Company'}` : 'Tailored Resume',
      baseResume,
      tailoredResume,
      jobDescription,
      jobTitle: jobTitle || '',
      company: company || '',
      matchScore: scoreData.score,
      missingKeywords: scoreData.missingKeywords || [],
      coverLetter: '',
    });

    res.json({
      tailoredResume,
      matchScore: scoreData.score,
      missingKeywords: scoreData.missingKeywords || [],
      strengths: scoreData.strengths || [],
      resumeId: resume._id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'AI processing failed' });
  }
});

// Generate cover letter
router.post('/cover-letter', auth, async (req, res) => {
  try {
    const { resume, jobDescription, jobTitle, company, applicantName } = req.body;

    if (!resume || !jobDescription)
      return res.status(400).json({ message: 'Resume and job description are required' });

    const prompt = `You are an expert cover letter writer.

Write a compelling, personalized cover letter for this job application.

APPLICANT NAME: ${applicantName || 'the applicant'}
JOB TITLE: ${jobTitle || 'the position'}
COMPANY: ${company || 'the company'}

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}

INSTRUCTIONS:
1. Opening: Hook with enthusiasm and the specific role
2. Middle: Connect 2-3 key experiences from resume to job requirements
3. Closing: Strong call to action
4. Keep it to 3-4 paragraphs
5. Professional but personable tone
6. Do NOT use generic phrases like "I am writing to apply"

Return ONLY the cover letter text.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
    });

    const coverLetter = completion.choices[0].message.content;
    res.json({ coverLetter });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'AI processing failed' });
  }
});

// ATS scan only
router.post('/scan', auth, async (req, res) => {
  try {
    const { resume, jobDescription } = req.body;

    if (!resume || !jobDescription)
      return res.status(400).json({ message: 'Resume and job description are required' });

    const prompt = `Analyze this resume against the job description for ATS compatibility.

Return a JSON object with:
- score: number (0-100)
- missingKeywords: array of important missing keywords (max 10)
- presentKeywords: array of keywords that match (max 10)
- suggestions: array of specific improvement suggestions (max 5)
- strengths: array of strong matches (max 3)

Resume: ${resume}
Job Description: ${jobDescription}

Return ONLY valid JSON.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    });

    let result = {};
    try {
      const raw = completion.choices[0].message.content;
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) result = JSON.parse(jsonMatch[0]);
    } catch {
      result = { score: 0, missingKeywords: [], presentKeywords: [], suggestions: [], strengths: [] };
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'AI processing failed' });
  }
});

module.exports = router;
