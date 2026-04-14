const axios = require('axios');
const fs = require('fs');
const path = require('path');

const JOBS_FILE = path.join(__dirname, '../data/jobs.json');

// Default queries for JSearch (RapidAPI)
const DEFAULT_QUERIES = [
  'DSCSA compliance analyst',
  'SAP compliance analyst',
  'pharmaceutical serialization analyst',
  'supply chain compliance analyst',
  'compliance analyst',
];

// Free Remotive categories (no API key needed)
const REMOTIVE_CATEGORIES = [
  'data',
  'qa',
  'management',
];

function readJobsFile() {
  if (!fs.existsSync(JOBS_FILE)) return { lastFetched: null, jobs: [] };
  try {
    return JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8'));
  } catch {
    return { lastFetched: null, jobs: [] };
  }
}

function writeJobsFile(data) {
  fs.writeFileSync(JOBS_FILE, JSON.stringify(data, null, 2));
}

// Fetch from JSearch (RapidAPI) — requires key
async function fetchFromJSearch(query) {
  const res = await axios.get('https://jsearch.p.rapidapi.com/search', {
    params: { query, page: 1, num_pages: 2, date_posted: 'month' },
    headers: {
      'x-rapidapi-host': 'jsearch.p.rapidapi.com',
      'x-rapidapi-key': process.env.RAPIDAPI_KEY,
    },
    timeout: 15000,
  });

  return (res.data.data || []).map(job => ({
    job_id: job.job_id,
    job_title: job.job_title || '',
    employer_name: job.employer_name || '',
    employer_logo: job.employer_logo || null,
    employment_type: job.job_employment_type || '',
    city: job.job_city || '',
    state: job.job_state || '',
    country: job.job_country || '',
    is_remote: job.job_is_remote || false,
    posted_at: job.job_posted_at_datetime_utc || null,
    description: job.job_description || '',
    apply_link: job.job_apply_link || '',
    salary_min: job.job_min_salary || null,
    salary_max: job.job_max_salary || null,
    salary_currency: job.job_salary_currency || 'USD',
    source: job.job_publisher || 'JSearch',
    query,
    fetchedAt: new Date().toISOString(),
  }));
}

// Fetch from Remotive — FREE, no key needed, remote tech jobs
async function fetchFromRemotive(category) {
  const res = await axios.get('https://remotive.com/api/remote-jobs', {
    params: { category, limit: 20 },
    timeout: 15000,
  });

  return (res.data.jobs || []).map(job => ({
    job_id: `remotive_${job.id}`,
    job_title: job.title || '',
    employer_name: job.company_name || '',
    employer_logo: job.company_logo || null,
    employment_type: job.job_type || 'FULLTIME',
    city: '',
    state: '',
    country: job.candidate_required_location || 'Worldwide',
    is_remote: true,
    posted_at: job.publication_date || null,
    description: job.description?.replace(/<[^>]*>/g, '') || '',
    apply_link: job.url || '',
    salary_min: null,
    salary_max: null,
    salary_currency: 'USD',
    source: 'Remotive',
    query: category,
    fetchedAt: new Date().toISOString(),
  }));
}

// Fetch from Arbeitnow — FREE, no key, EU + remote jobs
async function fetchFromArbeitnow() {
  const res = await axios.get('https://www.arbeitnow.com/api/job-board-api', {
    timeout: 15000,
  });

  return (res.data.data || []).slice(0, 30).map(job => ({
    job_id: `arbeitnow_${job.slug}`,
    job_title: job.title || '',
    employer_name: job.company_name || '',
    employer_logo: null,
    employment_type: 'FULLTIME',
    city: job.location || '',
    state: '',
    country: 'Germany/Remote',
    is_remote: job.remote || false,
    posted_at: new Date(job.created_at * 1000).toISOString(),
    description: job.description?.replace(/<[^>]*>/g, '') || '',
    apply_link: job.url || '',
    salary_min: null,
    salary_max: null,
    salary_currency: 'EUR',
    source: 'Arbeitnow',
    query: 'general',
    fetchedAt: new Date().toISOString(),
  }));
}

async function refreshAllJobs() {
  console.log('[JobFetcher] Starting background job refresh...');
  const allJobs = [];
  let jsearchWorking = true;

  // Try JSearch first (if key available)
  if (process.env.RAPIDAPI_KEY) {
    for (const query of DEFAULT_QUERIES) {
      try {
        const jobs = await fetchFromJSearch(query);
        allJobs.push(...jobs);
        console.log(`[JSearch] Fetched ${jobs.length} jobs for "${query}"`);
        await new Promise(r => setTimeout(r, 1200));
      } catch (err) {
        if (err.response?.status === 429) {
          console.log('[JSearch] Rate limited — switching to free APIs');
          jsearchWorking = false;
          break;
        }
        console.error(`[JSearch] Error for "${query}":`, err.message);
      }
    }
  }

  // Always fetch from free APIs as supplement/fallback
  console.log('[JobFetcher] Fetching from free APIs...');

  for (const cat of REMOTIVE_CATEGORIES) {
    try {
      const jobs = await fetchFromRemotive(cat);
      allJobs.push(...jobs);
      console.log(`[Remotive] Fetched ${jobs.length} jobs for category "${cat}"`);
      await new Promise(r => setTimeout(r, 800));
    } catch (err) {
      console.error(`[Remotive] Error:`, err.message);
    }
  }

  try {
    const arbJobs = await fetchFromArbeitnow();
    allJobs.push(...arbJobs);
    console.log(`[Arbeitnow] Fetched ${arbJobs.length} jobs`);
  } catch (err) {
    console.error('[Arbeitnow] Error:', err.message);
  }

  // Deduplicate by job_id
  const seen = new Set();
  const unique = allJobs.filter(j => {
    if (!j.job_id || seen.has(j.job_id)) return false;
    seen.add(j.job_id);
    return true;
  });

  writeJobsFile({ lastFetched: new Date().toISOString(), jobs: unique });
  console.log(`[JobFetcher] Done. Saved ${unique.length} unique jobs.`);
  return unique;
}

async function searchJobs(query, location = '') {
  // Try JSearch live search
  if (process.env.RAPIDAPI_KEY) {
    try {
      const searchQuery = location ? `${query} in ${location}` : query;
      const jobs = await fetchFromJSearch(searchQuery);
      if (jobs.length > 0) return jobs;
    } catch (err) {
      if (err.response?.status !== 429) throw err;
      console.log('[JSearch] Rate limited on search, using cached results');
    }
  }

  // Fallback: filter cached jobs
  const { jobs } = readJobsFile();
  const q = query.toLowerCase();
  return jobs.filter(j =>
    j.job_title?.toLowerCase().includes(q) ||
    j.employer_name?.toLowerCase().includes(q) ||
    j.description?.toLowerCase().includes(q)
  );
}

module.exports = { refreshAllJobs, searchJobs, readJobsFile };
