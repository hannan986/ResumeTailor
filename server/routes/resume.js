const express = require('express');
const auth = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

// Get all resumes for user
router.get('/', auth, (req, res) => {
  try {
    const resumes = db.findWhere('resumes', { userId: req.user.id })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(resumes);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single resume
router.get('/:id', auth, (req, res) => {
  try {
    const resume = db.findById('resumes', req.params.id);
    if (!resume || resume.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });
    res.json(resume);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update resume
router.put('/:id', auth, (req, res) => {
  try {
    const existing = db.findById('resumes', req.params.id);
    if (!existing || existing.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });

    const updated = db.update('resumes', req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete resume
router.delete('/:id', auth, (req, res) => {
  try {
    const existing = db.findById('resumes', req.params.id);
    if (!existing || existing.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });

    db.remove('resumes', req.params.id);
    res.json({ message: 'Resume deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
