const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
require('dotenv').config();

const { connectMongo } = require('./db');
const { refreshAllJobs, readJobsFile } = require('./services/jobFetcher');

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/resumes', require('./routes/resume'));
app.use('/api/jobs', require('./routes/jobs'));

app.get('/', (req, res) => res.json({ message: 'ResumeTailor API running' }));

async function start() {
  // Connect MongoDB if MONGO_URI is set (production), otherwise use local JSON
  if (process.env.MONGO_URI) {
    await connectMongo();
  } else {
    console.log('No MONGO_URI — using local JSON files');
  }

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);

    // Fetch jobs only if stale or empty
    const jobData = readJobsFile();
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    const isStale = !jobData.lastFetched || new Date(jobData.lastFetched).getTime() < twoHoursAgo;
    const isEmpty = !jobData.jobs || jobData.jobs.length === 0;
    if (isStale || isEmpty) {
      console.log('[Startup] Fetching jobs...');
      refreshAllJobs().catch(console.error);
    } else {
      console.log(`[Startup] ${jobData.jobs.length} jobs cached.`);
    }

    cron.schedule('0 */2 * * *', () => {
      console.log('[Cron] Refreshing jobs...');
      refreshAllJobs().catch(console.error);
    });

    console.log('[Cron] Job refresh every 2 hours');
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
