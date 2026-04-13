import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { API } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { downloadPDF, downloadWord, cleanMarkdown } from '../utils/resumeFormat';
import { ArrowLeft, Copy, CheckCircle, FileDown, Download } from 'lucide-react';

export default function ResumeDetail() {
  const { id } = useParams();
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('resume');

  useEffect(() => {
    axios.get(`${API}/resumes/${id}`)
      .then(res => setResume(res.data))
      .catch(() => toast.error('Resume not found'))
      .finally(() => setLoading(false));
  }, [id]);

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  };


  const scoreColor = (score) => {
    if (score >= 80) return '#34d399';
    if (score >= 60) return '#fbbf24';
    return '#f87171';
  };

  const activeText = cleanMarkdown(tab === 'resume' ? resume?.tailoredResume : resume?.coverLetter);
  const filename = tab === 'resume'
    ? (resume?.jobTitle?.replace(/\s+/g, '_') || 'Tailored_Resume')
    : 'Cover_Letter';

  if (loading) return <div style={styles.center}><span className="spinner" /></div>;
  if (!resume) return <div style={styles.center}><p>Resume not found</p></div>;

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <Link to="/dashboard" style={{ textDecoration: 'none' }}>
          <button style={styles.backBtn}><ArrowLeft size={16} /> Dashboard</button>
        </Link>

        {/* Tabs */}
        <div style={styles.tabs}>
          {['resume', resume.coverLetter && 'cover-letter'].filter(Boolean).map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ ...styles.tab, ...(tab === t ? styles.tabActive : {}) }}>
              {t === 'resume' ? 'Tailored Resume' : 'Cover Letter'}
            </button>
          ))}
        </div>
      </div>

      <div style={styles.content}>
        {/* Meta */}
        <div style={styles.meta}>
          <h1 style={styles.title}>{resume.title}</h1>
          <div style={styles.metaRow}>
            {resume.matchScore != null && (
              <span style={{ color: scoreColor(resume.matchScore), fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 4 }}>
                <CheckCircle size={14} />
                {resume.matchScore}% ATS Match
              </span>
            )}
            <span style={styles.date}>{new Date(resume.createdAt).toLocaleDateString()}</span>
          </div>
          {resume.missingKeywords?.length > 0 && (
            <div style={styles.missing}>
              <span style={styles.missingLabel}>Missing keywords: </span>
              {resume.missingKeywords.map((kw, i) => (
                <span key={i} className="badge badge-red" style={{ marginRight: 6 }}>{kw}</span>
              ))}
            </div>
          )}
        </div>

        {/* Download Bar */}
        <div style={styles.downloadBar}>
          <span style={styles.downloadLabel}>Download {tab === 'resume' ? 'Resume' : 'Cover Letter'} as:</span>
          <div style={styles.downloadBtns}>
            <button className="btn-primary" onClick={() => downloadPDF(activeText, filename)} style={{ padding: '10px 20px', fontSize: 14 }}>
              <FileDown size={16} /> Download PDF
            </button>
            <button className="btn-secondary" onClick={() => downloadWord(activeText, filename)} style={{ padding: '10px 20px', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Download size={16} /> Download Word
            </button>
            <button onClick={() => copy(activeText)} style={styles.copyBtn}>
              <Copy size={14} /> Copy Text
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="card">
          <pre style={styles.pre}>{activeText}</pre>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', padding: '24px 40px' },
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  backBtn: { display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 14 },
  tabs: { display: 'flex', gap: 8 },
  tab: { background: 'transparent', border: '1px solid #2d2d44', borderRadius: 8, padding: '8px 16px', color: '#94a3b8', cursor: 'pointer', fontSize: 14 },
  tabActive: { background: 'rgba(79,70,229,0.15)', borderColor: '#4f46e5', color: '#a78bfa' },
  content: { maxWidth: 900, margin: '0 auto' },
  meta: { marginBottom: 20 },
  title: { fontSize: 24, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 },
  metaRow: { display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 },
  date: { fontSize: 13, color: '#64748b' },
  missing: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  missingLabel: { fontSize: 13, color: '#64748b' },
  downloadBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#1a1a2e', border: '1px solid #2d2d44', borderRadius: 12, padding: '16px 20px', marginBottom: 20 },
  downloadLabel: { fontSize: 14, color: '#94a3b8', fontWeight: 500 },
  downloadBtns: { display: 'flex', gap: 10, alignItems: 'center' },
  copyBtn: { display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: '1px solid #2d2d44', borderRadius: 8, padding: '10px 16px', color: '#94a3b8', cursor: 'pointer', fontSize: 14 },
  pre: { whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14, lineHeight: 1.8, color: '#e2e8f0' },
  center: { display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' },
};
