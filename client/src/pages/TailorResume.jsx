import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../context/AuthContext';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { downloadPDF, downloadWord, cleanMarkdown } from '../utils/resumeFormat';
import { Wand2, ArrowLeft, CheckCircle, Copy, Upload, Download, FileText, FileDown } from 'lucide-react';

export default function TailorResume() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Read pre-filled job from Jobs page
  const getPrefill = () => {
    try {
      const stored = sessionStorage.getItem('prefillJob');
      if (stored) { sessionStorage.removeItem('prefillJob'); return JSON.parse(stored); }
    } catch {}
    return {};
  };
  const prefill = getPrefill();
  const [form, setForm] = useState({
    baseResume: '',
    jobDescription: prefill.jobDescription || '',
    jobTitle: prefill.jobTitle || '',
    company: prefill.company || '',
  });
  const [result, setResult] = useState(null);
  const fileInputRef = useRef();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Upload PDF or DOCX and extract text
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
    if (!allowed.includes(file.type)) return toast.error('Only PDF or Word (.docx) files allowed');

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await axios.post(`${API}/ai/parse-resume`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setForm(prev => ({ ...prev, baseResume: res.data.text }));
      toast.success('Resume extracted successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to read file');
    } finally {
      setUploading(false);
    }
  };

  const handleTailor = async (e) => {
    e.preventDefault();
    if (!form.baseResume.trim() || !form.jobDescription.trim())
      return toast.error('Please fill in your resume and job description');
    setLoading(true);
    try {
      const res = await axios.post(`${API}/ai/tailor`, form);
      // Clean any markdown that slipped through
      res.data.tailoredResume = cleanMarkdown(res.data.tailoredResume);
      setResult(res.data);
      setStep(2);
      toast.success('Resume tailored successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI processing failed');
    } finally {
      setLoading(false);
    }
  };

  const generateCoverLetter = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${API}/ai/cover-letter`, {
        resume: result.tailoredResume,
        jobDescription: form.jobDescription,
        jobTitle: form.jobTitle,
        company: form.company,
        applicantName: user?.name,
      });
      setResult(prev => ({ ...prev, coverLetter: cleanMarkdown(res.data.coverLetter) }));
      if (result.resumeId) {
        await axios.put(`${API}/resumes/${result.resumeId}`, { coverLetter: res.data.coverLetter });
      }
      toast.success('Cover letter generated!');
    } catch {
      toast.error('Failed to generate cover letter');
    } finally {
      setLoading(false);
    }
  };

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  };


  const scoreColor = (score) => {
    if (score >= 80) return '#34d399';
    if (score >= 60) return '#fbbf24';
    return '#f87171';
  };

  const resumeFilename = form.jobTitle
    ? `${form.jobTitle.replace(/\s+/g, '_')}_Resume`
    : 'Tailored_Resume';

  if (step === 2 && result) {
    return (
      <div style={styles.page}>
        <div style={styles.topBar}>
          <button onClick={() => setStep(1)} style={styles.backBtn}><ArrowLeft size={16} /> Back</button>
          <button onClick={() => navigate('/dashboard')} className="btn-secondary">View All Resumes</button>
        </div>

        <div style={styles.resultGrid}>
          {/* Score Card */}
          <div className="card" style={styles.scoreCard}>
            <h3 style={styles.sectionTitle}>ATS Match Score</h3>
            <div style={styles.scoreCircle}>
              <svg width="120" height="120" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" fill="none" stroke="#2d2d44" strokeWidth="10" />
                <circle cx="60" cy="60" r="50" fill="none" stroke={scoreColor(result.matchScore)} strokeWidth="10"
                  strokeDasharray={`${(result.matchScore / 100) * 314} 314`}
                  strokeLinecap="round" transform="rotate(-90 60 60)" />
              </svg>
              <div style={styles.scoreText}>
                <span style={{ ...styles.scoreNum, color: scoreColor(result.matchScore) }}>{result.matchScore}%</span>
                <span style={styles.scoreLabel}>match</span>
              </div>
            </div>

            {result.strengths?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <p style={styles.kwTitle}>Strengths</p>
                {result.strengths.map((s, i) => (
                  <div key={i} style={styles.kwItem}>
                    <CheckCircle size={14} color="#34d399" />
                    <span style={{ fontSize: 13, color: '#94a3b8' }}>{s}</span>
                  </div>
                ))}
              </div>
            )}

            {result.missingKeywords?.length > 0 && (
              <div>
                <p style={styles.kwTitle}>Missing Keywords</p>
                <div style={styles.kwGrid}>
                  {result.missingKeywords.map((kw, i) => (
                    <span key={i} className="badge badge-red">{kw}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Tailored Resume */}
          <div className="card" style={{ flex: 1 }}>
            <div style={styles.cardHeader}>
              <h3 style={styles.sectionTitle}>Tailored Resume</h3>
              <div style={styles.actionRow}>
                <button onClick={() => copy(result.tailoredResume)} style={styles.iconBtn}><Copy size={14} /> Copy</button>
              </div>
            </div>
            <div style={styles.downloadBar}>
              <span style={{ fontSize: 13, color: '#94a3b8' }}>Download as:</span>
              <button className="btn-primary" onClick={() => downloadPDF(result.tailoredResume, resumeFilename)} style={{ padding: '9px 18px', fontSize: 13 }}>
                <FileDown size={15} /> Download PDF
              </button>
              <button className="btn-secondary" onClick={() => downloadWord(result.tailoredResume, resumeFilename)} style={{ padding: '9px 18px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Download size={15} /> Download Word
              </button>
            </div>
            <textarea
              className="input"
              style={{ minHeight: 500, fontSize: 13 }}
              value={cleanMarkdown(result.tailoredResume)}
              onChange={e => setResult(prev => ({ ...prev, tailoredResume: e.target.value }))}
            />

            {!result.coverLetter ? (
              <button className="btn-primary" style={{ marginTop: 16 }} onClick={generateCoverLetter} disabled={loading}>
                {loading ? <span className="spinner" /> : <><Wand2 size={16} /> Generate Cover Letter</>}
              </button>
            ) : (
              <div style={{ marginTop: 24 }}>
                <div style={styles.cardHeader}>
                  <h3 style={styles.sectionTitle}>Cover Letter</h3>
                  <div style={styles.actionRow}>
                    <button onClick={() => copy(result.coverLetter)} style={styles.iconBtn}><Copy size={14} /> Copy</button>
                  </div>
                </div>
                <div style={styles.downloadBar}>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>Download as:</span>
                  <button className="btn-primary" onClick={() => downloadPDF(result.coverLetter, 'Cover_Letter')} style={{ padding: '9px 18px', fontSize: 13 }}>
                    <FileDown size={15} /> Download PDF
                  </button>
                  <button className="btn-secondary" onClick={() => downloadWord(result.coverLetter, 'Cover_Letter')} style={{ padding: '9px 18px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Download size={15} /> Download Word
                  </button>
                </div>
                <textarea
                  className="input"
                  style={{ minHeight: 300, fontSize: 13 }}
                  value={result.coverLetter}
                  onChange={e => setResult(prev => ({ ...prev, coverLetter: e.target.value }))}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <Link to="/dashboard" style={{ textDecoration: 'none' }}>
          <button style={styles.backBtn}><ArrowLeft size={16} /> Dashboard</button>
        </Link>
      </div>

      <div style={styles.formContainer}>
        <div style={styles.formHeader}>
          <Wand2 size={28} color="#7c3aed" />
          <h1 style={styles.formTitle}>Tailor Your Resume</h1>
          <p style={styles.formSub}>Paste or upload your resume + job description — AI optimizes it instantly</p>
        </div>

        <form onSubmit={handleTailor}>
          <div style={styles.twoCol}>
            <div className="form-group">
              <label>Job Title</label>
              <input className="input" placeholder="e.g. Senior Compliance Analyst" value={form.jobTitle}
                onChange={e => setForm({ ...form, jobTitle: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Company (optional)</label>
              <input className="input" placeholder="e.g. CVS Health" value={form.company}
                onChange={e => setForm({ ...form, company: e.target.value })} />
            </div>
          </div>

          <div style={styles.twoCol}>
            <div className="form-group" style={{ flex: 1 }}>
              <div style={styles.labelRow}>
                <label style={{ margin: 0 }}>Your Resume *</label>
                <div>
                  <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" style={{ display: 'none' }}
                    onChange={handleFileUpload} />
                  <button type="button" onClick={() => fileInputRef.current.click()}
                    style={styles.uploadBtn} disabled={uploading}>
                    {uploading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <><Upload size={14} /> Upload PDF/Word</>}
                  </button>
                </div>
              </div>
              <textarea className="input" style={{ minHeight: 400, marginTop: 8 }}
                placeholder="Paste your resume here, or upload a PDF/Word file above..."
                value={form.baseResume}
                onChange={e => setForm({ ...form, baseResume: e.target.value })} required />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Job Description *</label>
              <textarea className="input" style={{ minHeight: 400, marginTop: 8 }}
                placeholder="Paste the full job description here..."
                value={form.jobDescription}
                onChange={e => setForm({ ...form, jobDescription: e.target.value })} required />
            </div>
          </div>

          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '14px' }} disabled={loading}>
            {loading
              ? <><span className="spinner" /> Analyzing & Tailoring (this takes ~20 seconds)...</>
              : <><Wand2 size={18} /> Tailor Resume with AI</>
            }
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', padding: '24px 40px' },
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 },
  backBtn: { display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 14 },
  formContainer: { maxWidth: 1100, margin: '0 auto' },
  formHeader: { textAlign: 'center', marginBottom: 36 },
  formTitle: { fontSize: 28, fontWeight: 700, color: '#f1f5f9', marginTop: 12, marginBottom: 8 },
  formSub: { color: '#64748b', fontSize: 15 },
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 },
  labelRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0 },
  uploadBtn: { display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(79,70,229,0.15)', border: '1px solid #4f46e5', borderRadius: 8, padding: '6px 12px', color: '#a78bfa', cursor: 'pointer', fontSize: 13, fontWeight: 500 },
  resultGrid: { display: 'flex', gap: 24, alignItems: 'flex-start' },
  scoreCard: { width: 280, flexShrink: 0 },
  sectionTitle: { fontSize: 15, fontWeight: 600, color: '#f1f5f9', marginBottom: 16 },
  scoreCircle: { position: 'relative', display: 'flex', justifyContent: 'center', marginBottom: 20 },
  scoreText: { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' },
  scoreNum: { display: 'block', fontSize: 26, fontWeight: 700 },
  scoreLabel: { fontSize: 12, color: '#64748b' },
  kwTitle: { fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' },
  kwItem: { display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  kwGrid: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  actionRow: { display: 'flex', gap: 8 },
  iconBtn: { display: 'inline-flex', alignItems: 'center', gap: 5, background: 'transparent', border: '1px solid #2d2d44', borderRadius: 8, padding: '6px 12px', color: '#94a3b8', cursor: 'pointer', fontSize: 13 },
  downloadBar: { display: 'flex', alignItems: 'center', gap: 10, background: '#0f0f1a', border: '1px solid #2d2d44', borderRadius: 10, padding: '12px 16px', marginBottom: 12 },
};
