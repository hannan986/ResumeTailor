const express = require('express');
const auth = require('../middleware/auth');
const { db } = require('../db');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const resumes = await db.findWhere('resumes', { userId: req.user.id });
    resumes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(resumes);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const resume = await db.findById('resumes', req.params.id);
    if (!resume || resume.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });
    res.json(resume);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const existing = await db.findById('resumes', req.params.id);
    if (!existing || existing.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });
    const updated = await db.update('resumes', req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const existing = await db.findById('resumes', req.params.id);
    if (!existing || existing.userId !== req.user.id)
      return res.status(404).json({ message: 'Resume not found' });
    await db.remove('resumes', req.params.id);
    res.json({ message: 'Resume deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
