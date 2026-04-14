const express = require('express');
const auth = require('../middleware/auth');
const { db } = require('../db');
const { searchJobs, readJobsFile } = require('../services/jobFetcher');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const { query, location, remote, employment_type } = req.query;
    const { jobs, lastFetched } = readJobsFile();
    let filtered = jobs;

    if (query) {
      const q = query.toLowerCase();
      filtered = filtered.filter(j =>
        j.job_title?.toLowerCase().includes(q) ||
        j.employer_name?.toLowerCase().includes(q) ||
        j.description?.toLowerCase().includes(q)
      );
    }
    if (location) {
      const l = location.toLowerCase();
      filtered = filtered.filter(j =>
        j.city?.toLowerCase().includes(l) ||
        j.state?.toLowerCase().includes(l) ||
        j.country?.toLowerCase().includes(l)
      );
    }
    if (remote === 'true') filtered = filtered.filter(j => j.is_remote);
    if (employment_type) {
      filtered = filtered.filter(j =>
        j.employment_type?.toLowerCase().includes(employment_type.toLowerCase())
      );
    }

    res.json({ jobs: filtered, lastFetched, total: filtered.length });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load jobs' });
  }
});

router.get('/search', auth, async (req, res) => {
  try {
    const { query, location } = req.query;
    if (!query) return res.status(400).json({ message: 'Query is required' });
    const jobs = await searchJobs(query, location);
    res.json({ jobs, total: jobs.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Search failed' });
  }
});

router.get('/saved', auth, async (req, res) => {
  try {
    const saved = await db.findWhere('saved_jobs', { userId: req.user.id });
    res.json(saved);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/save', auth, async (req, res) => {
  try {
    const { job } = req.body;
    if (!job) return res.status(400).json({ message: 'Job data required' });
    const existing = await db.findOne('saved_jobs', { userId: req.user.id, job_id: job.job_id });
    if (existing) return res.status(400).json({ message: 'Job already saved' });
    const saved = await db.create('saved_jobs', { userId: req.user.id, job_id: job.job_id, ...job });
    res.json(saved);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/save/:jobId', auth, async (req, res) => {
  try {
    const saved = await db.findOne('saved_jobs', { userId: req.user.id, job_id: req.params.jobId });
    if (!saved) return res.status(404).json({ message: 'Not found' });
    await db.remove('saved_jobs', saved._id);
    res.json({ message: 'Removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
