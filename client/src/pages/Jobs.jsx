import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../context/AuthContext';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  Search, MapPin, Briefcase, Clock, ExternalLink,
  Bookmark, BookmarkCheck, Wand2, RefreshCw, Wifi, WifiOff,
  Building2, DollarSign, LayoutDashboard, FileText, LogOut
} from 'lucide-react';

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [savedIds, setSavedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [lastFetched, setLastFetched] = useState(null);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ query: '', location: '', remote: false, employment_type: '' });
  const [liveQuery, setLiveQuery] = useState({ query: '', location: '' });
  const [tab, setTab] = useState('all'); // all | saved
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    loadCachedJobs();
    loadSaved();
  }, []);

  const loadCachedJobs = async (params = {}) => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/jobs`, { params });
      setJobs(res.data.jobs);
      setLastFetched(res.data.lastFetched);
      setTotal(res.data.total);
    } catch {
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  const loadSaved = async () => {
    try {
      const res = await axios.get(`${API}/jobs/saved`);
      setSavedIds(new Set(res.data.map(j => j.job_id)));
    } catch {}
  };

  const handleFilter = (e) => {
    e.preventDefault();
    loadCachedJobs({
      query: filters.query,
      location: filters.location,
      remote: filters.remote || undefined,
      employment_type: filters.employment_type || undefined,
    });
  };

  const handleLiveSearch = async (e) => {
    e.preventDefault();
    if (!liveQuery.query.trim()) return toast.error('Enter a job title to search');
    setSearching(true);
    try {
      const res = await axios.get(`${API}/jobs/search`, {
        params: { query: liveQuery.query, location: liveQuery.location }
      });
      setJobs(res.data.jobs);
      setTotal(res.data.total);
      setLastFetched(null);
      toast.success(`Found ${res.data.total} jobs`);
    } catch {
      toast.error('Live search failed');
    } finally {
      setSearching(false);
    }
  };

  const toggleSave = async (job) => {
    try {
      if (savedIds.has(job.job_id)) {
        await axios.delete(`${API}/jobs/save/${job.job_id}`);
        setSavedIds(prev => { const s = new Set(prev); s.delete(job.job_id); return s; });
        toast.success('Removed from saved');
      } else {
        await axios.post(`${API}/jobs/save`, { job });
        setSavedIds(prev => new Set([...prev, job.job_id]));
        toast.success('Job saved!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const tailorResume = (job) => {
    // Store job description in sessionStorage and go to tailor page
    sessionStorage.setItem('prefillJob', JSON.stringify({
      jobTitle: job.job_title,
      company: job.employer_name,
      jobDescription: job.description,
    }));
    navigate('/tailor');
  };

  const timeAgo = (dateStr) => {
    if (!dateStr) return 'Recently';
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  const displayJobs = tab === 'saved'
    ? jobs.filter(j => savedIds.has(j.job_id))
    : jobs;

  return (
    <div style={styles.page}>
      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.sidebarLogo}>
          <FileText size={24} color="#7c3aed" />
          <span style={styles.sidebarLogoText}>ResumeTailor</span>
        </div>
        <nav style={styles.nav}>
          <Link to="/dashboard" style={styles.navItem}><LayoutDashboard size={18} /> Dashboard</Link>
          <Link to="/tailor" style={styles.navItem}><Wand2 size={18} /> Tailor Resume</Link>
          <Link to="/jobs" style={{ ...styles.navItem, ...styles.navActive }}><Briefcase size={18} /> Job Board</Link>
        </nav>
        <div style={styles.sidebarBottom}>
          <div style={styles.userInfo}>
            <div style={styles.avatar}>{user?.name?.[0]?.toUpperCase()}</div>
            <div>
              <div style={styles.userName}>{user?.name}</div>
              <div style={styles.userEmail}>{user?.email}</div>
            </div>
          </div>
          <button onClick={() => { logout(); navigate('/login'); }} style={styles.logoutBtn}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>

      {/* Main */}
      <div style={styles.main}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Job Board</h1>
            <p style={styles.sub}>
              {lastFetched
                ? `Last refreshed: ${timeAgo(lastFetched)} • Auto-refreshes every 2 hours`
                : 'Live search results'}
            </p>
          </div>
          <button onClick={() => loadCachedJobs()} style={styles.refreshBtn}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {/* Live Search */}
        <div className="card" style={styles.liveSearchCard}>
          <div style={styles.liveSearchLabel}>
            <Wifi size={14} color="#34d399" />
            <span>Live Search — search any job title in real-time</span>
          </div>
          <form onSubmit={handleLiveSearch} style={styles.liveSearchForm}>
            <input className="input" placeholder="Job title, skill, or company..." style={{ flex: 2 }}
              value={liveQuery.query} onChange={e => setLiveQuery(p => ({ ...p, query: e.target.value }))} />
            <input className="input" placeholder="Location (optional)" style={{ flex: 1 }}
              value={liveQuery.location} onChange={e => setLiveQuery(p => ({ ...p, location: e.target.value }))} />
            <button className="btn-primary" disabled={searching} style={{ whiteSpace: 'nowrap' }}>
              {searching ? <span className="spinner" /> : <><Search size={16} /> Search</>}
            </button>
          </form>
        </div>

        {/* Filters for cached jobs */}
        <form onSubmit={handleFilter} style={styles.filterRow}>
          <input className="input" style={{ flex: 2, padding: '9px 14px' }} placeholder="Filter by title/keyword..."
            value={filters.query} onChange={e => setFilters(p => ({ ...p, query: e.target.value }))} />
          <input className="input" style={{ flex: 1, padding: '9px 14px' }} placeholder="Filter by location..."
            value={filters.location} onChange={e => setFilters(p => ({ ...p, location: e.target.value }))} />
          <select className="input" style={{ flex: 1, padding: '9px 14px' }}
            value={filters.employment_type} onChange={e => setFilters(p => ({ ...p, employment_type: e.target.value }))}>
            <option value="">All Types</option>
            <option value="FULLTIME">Full-time</option>
            <option value="PARTTIME">Part-time</option>
            <option value="CONTRACTOR">Contract</option>
            <option value="INTERN">Internship</option>
          </select>
          <label style={styles.remoteToggle}>
            <input type="checkbox" checked={filters.remote}
              onChange={e => setFilters(p => ({ ...p, remote: e.target.checked }))} />
            <span style={{ fontSize: 13, color: '#94a3b8' }}>Remote only</span>
          </label>
          <button type="submit" className="btn-secondary" style={{ padding: '9px 18px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Search size={14} /> Filter
          </button>
        </form>

        {/* Tabs */}
        <div style={styles.tabs}>
          <button onClick={() => setTab('all')} style={{ ...styles.tab, ...(tab === 'all' ? styles.tabActive : {}) }}>
            All Jobs ({total})
          </button>
          <button onClick={() => setTab('saved')} style={{ ...styles.tab, ...(tab === 'saved' ? styles.tabActive : {}) }}>
            <Bookmark size={14} /> Saved ({savedIds.size})
          </button>
        </div>

        {/* Jobs Grid */}
        {loading ? (
          <div style={styles.center}><span className="spinner" /><p style={{ color: '#64748b', marginTop: 12 }}>Loading jobs...</p></div>
        ) : displayJobs.length === 0 ? (
          <div style={styles.empty}>
            <Briefcase size={48} color="#4f46e5" style={{ marginBottom: 16 }} />
            <h3 style={{ color: '#f1f5f9', marginBottom: 8 }}>
              {tab === 'saved' ? 'No saved jobs yet' : 'No jobs found'}
            </h3>
            <p style={{ color: '#64748b' }}>
              {tab === 'saved' ? 'Save jobs to find them here' : 'Try a different search or check back after the next refresh'}
            </p>
          </div>
        ) : (
          <div style={styles.grid}>
            {displayJobs.map(job => (
              <JobCard key={job.job_id} job={job} isSaved={savedIds.has(job.job_id)}
                onSave={toggleSave} onTailor={tailorResume} timeAgo={timeAgo} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function JobCard({ job, isSaved, onSave, onTailor, timeAgo }) {
  const [expanded, setExpanded] = useState(false);

  const salary = job.salary_min && job.salary_max
    ? `$${Math.round(job.salary_min / 1000)}k–$${Math.round(job.salary_max / 1000)}k`
    : job.salary_min ? `$${Math.round(job.salary_min / 1000)}k+` : null;

  const preview = job.description?.slice(0, 200)?.replace(/\n/g, ' ') + '...';
  const location = [job.city, job.state, job.country].filter(Boolean).join(', ') || 'Location not specified';

  return (
    <div className="card" style={styles.jobCard}>
      {/* Top Row */}
      <div style={styles.jobTop}>
        {job.employer_logo ? (
          <img src={job.employer_logo} alt="" style={styles.logo} onError={e => e.target.style.display = 'none'} />
        ) : (
          <div style={styles.logoFallback}><Building2 size={18} color="#7c3aed" /></div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={styles.jobTitle}>{job.job_title}</h3>
          <p style={styles.company}>{job.employer_name}</p>
        </div>
        <button onClick={() => onSave(job)} style={{ ...styles.saveBtn, color: isSaved ? '#a78bfa' : '#64748b' }}
          title={isSaved ? 'Unsave' : 'Save job'}>
          {isSaved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        </button>
      </div>

      {/* Meta */}
      <div style={styles.meta}>
        <span style={styles.metaItem}><MapPin size={12} />{location}</span>
        {job.employment_type && <span style={styles.metaItem}><Briefcase size={12} />{job.employment_type}</span>}
        {job.is_remote && <span className="badge badge-green" style={{ fontSize: 11 }}>Remote</span>}
        {salary && <span style={styles.metaItem}><DollarSign size={12} />{salary}</span>}
        <span style={{ ...styles.metaItem, marginLeft: 'auto' }}><Clock size={12} />{timeAgo(job.posted_at)}</span>
      </div>

      {/* Source badge */}
      {job.source && (
        <div style={{ marginBottom: 10 }}>
          <span className="badge badge-purple" style={{ fontSize: 11 }}>{job.source}</span>
        </div>
      )}

      {/* Description */}
      <p style={styles.desc}>
        {expanded ? job.description : preview}
      </p>
      <button onClick={() => setExpanded(p => !p)} style={styles.toggleBtn}>
        {expanded ? 'Show less' : 'Show more'}
      </button>

      {/* Actions */}
      <div style={styles.actions}>
        <button onClick={() => onTailor(job)} className="btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '9px' }}>
          <Wand2 size={15} /> Tailor Resume
        </button>
        {job.apply_link && (
          <a href={job.apply_link} target="_blank" rel="noreferrer" style={styles.applyBtn}>
            <ExternalLink size={15} /> Apply
          </a>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', minHeight: '100vh' },
  sidebar: { width: 240, background: '#13131f', borderRight: '1px solid #2d2d44', display: 'flex', flexDirection: 'column', padding: '24px 0', position: 'fixed', top: 0, left: 0, height: '100vh' },
  sidebarLogo: { display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px 28px' },
  sidebarLogoText: { fontSize: 18, fontWeight: 700, color: '#e2e8f0' },
  nav: { display: 'flex', flexDirection: 'column', gap: 4, padding: '0 12px', flex: 1 },
  navItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, color: '#94a3b8', textDecoration: 'none', fontSize: 14, fontWeight: 500 },
  navActive: { background: 'rgba(79,70,229,0.15)', color: '#a78bfa' },
  sidebarBottom: { padding: '0 16px' },
  userInfo: { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 8px', borderTop: '1px solid #2d2d44', marginBottom: 8 },
  avatar: { width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'white', flexShrink: 0 },
  userName: { fontSize: 13, fontWeight: 600, color: '#e2e8f0' },
  userEmail: { fontSize: 11, color: '#64748b' },
  logoutBtn: { display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '8px', fontSize: 13, width: '100%', borderRadius: 8 },
  main: { marginLeft: 240, flex: 1, padding: '32px 36px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title: { fontSize: 26, fontWeight: 700, color: '#f1f5f9', marginBottom: 4 },
  sub: { color: '#64748b', fontSize: 13 },
  refreshBtn: { display: 'flex', alignItems: 'center', gap: 6, background: 'transparent', border: '1px solid #2d2d44', borderRadius: 8, padding: '8px 14px', color: '#94a3b8', cursor: 'pointer', fontSize: 13 },
  liveSearchCard: { marginBottom: 16, padding: '16px 20px' },
  liveSearchLabel: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#34d399', marginBottom: 12, fontWeight: 600 },
  liveSearchForm: { display: 'flex', gap: 10 },
  filterRow: { display: 'flex', gap: 10, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' },
  remoteToggle: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap' },
  tabs: { display: 'flex', gap: 8, marginBottom: 20 },
  tab: { background: 'transparent', border: '1px solid #2d2d44', borderRadius: 8, padding: '8px 16px', color: '#94a3b8', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 },
  tabActive: { background: 'rgba(79,70,229,0.15)', borderColor: '#4f46e5', color: '#a78bfa' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 18 },
  jobCard: { display: 'flex', flexDirection: 'column', gap: 10 },
  jobTop: { display: 'flex', alignItems: 'flex-start', gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 10, objectFit: 'contain', background: '#fff', padding: 4, flexShrink: 0 },
  logoFallback: { width: 44, height: 44, borderRadius: 10, background: 'rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  jobTitle: { fontSize: 15, fontWeight: 600, color: '#f1f5f9', marginBottom: 2, lineHeight: 1.3 },
  company: { fontSize: 13, color: '#94a3b8' },
  saveBtn: { background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 },
  meta: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  metaItem: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#64748b' },
  desc: { fontSize: 13, color: '#94a3b8', lineHeight: 1.6, flex: 1 },
  toggleBtn: { background: 'transparent', border: 'none', color: '#7c3aed', cursor: 'pointer', fontSize: 12, padding: 0, textAlign: 'left' },
  actions: { display: 'flex', gap: 8, marginTop: 4 },
  applyBtn: { display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: '1px solid #2d2d44', borderRadius: 10, padding: '9px 16px', color: '#94a3b8', textDecoration: 'none', fontSize: 14, fontWeight: 500 },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300 },
  center: { display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: 300 },
};
