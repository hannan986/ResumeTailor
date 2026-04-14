import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { FileText, Plus, Trash2, Eye, Wand2, LogOut, BarChart2, Clock, Briefcase } from 'lucide-react';

export default function Dashboard() {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    axios.get(`${API}/resumes`)
      .then(res => setResumes(res.data))
      .catch(() => toast.error('Failed to load resumes'))
      .finally(() => setLoading(false));
  }, []);

  const deleteResume = async (id) => {
    if (!confirm('Delete this resume?')) return;
    try {
      await axios.delete(`${API}/resumes/${id}`);
      setResumes(resumes.filter(r => r._id !== id));
      toast.success('Deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const scoreColor = (score) => {
    if (score >= 80) return '#34d399';
    if (score >= 60) return '#fbbf24';
    return '#f87171';
  };

  return (
    <div style={styles.page}>
      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.sidebarLogo}>
          <FileText size={24} color="#7c3aed" />
          <span style={styles.sidebarLogoText}>ResumeTailor</span>
        </div>
        <nav style={styles.nav}>
          <Link to="/dashboard" style={styles.navItem}>
            <BarChart2 size={18} /> Dashboard
          </Link>
          <Link to="/tailor" style={styles.navItem}>
            <Wand2 size={18} /> Tailor Resume
          </Link>
          <Link to="/jobs" style={styles.navItem}>
            <Briefcase size={18} /> Job Board
          </Link>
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
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>My Resumes</h1>
            <p style={styles.sub}>Manage your tailored resumes</p>
          </div>
          <Link to="/tailor">
            <button className="btn-primary"><Plus size={18} /> Tailor New Resume</button>
          </Link>
        </div>

        {loading ? (
          <div style={styles.center}><span className="spinner" /></div>
        ) : resumes.length === 0 ? (
          <div style={styles.empty}>
            <FileText size={48} color="#4f46e5" style={{ marginBottom: 16 }} />
            <h3 style={{ color: '#f1f5f9', marginBottom: 8 }}>No resumes yet</h3>
            <p style={{ color: '#64748b', marginBottom: 24 }}>Tailor your first resume to a job description</p>
            <Link to="/tailor"><button className="btn-primary"><Wand2 size={16} /> Get Started</button></Link>
          </div>
        ) : (
          <div style={styles.grid}>
            {resumes.map(resume => (
              <div key={resume._id} className="card" style={styles.resumeCard}>
                <div style={styles.cardTop}>
                  <div style={styles.cardIcon}><FileText size={20} color="#7c3aed" /></div>
                  {resume.matchScore != null && (
                    <div style={{ ...styles.score, color: scoreColor(resume.matchScore) }}>
                      {resume.matchScore}% match
                    </div>
                  )}
                </div>
                <h3 style={styles.cardTitle}>{resume.title}</h3>
                {resume.company && <p style={styles.cardSub}>{resume.company}</p>}
                <div style={styles.cardDate}>
                  <Clock size={12} />
                  {new Date(resume.createdAt).toLocaleDateString()}
                </div>
                <div style={styles.cardActions}>
                  <Link to={`/resume/${resume._id}`}>
                    <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                      <Eye size={14} /> View
                    </button>
                  </Link>
                  <button onClick={() => deleteResume(resume._id)} style={styles.deleteBtn}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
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
  navItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, color: '#94a3b8', textDecoration: 'none', fontSize: 14, fontWeight: 500, transition: 'all 0.2s' },
  sidebarBottom: { padding: '0 16px' },
  userInfo: { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 8px', borderTop: '1px solid #2d2d44', marginBottom: 8 },
  avatar: { width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'white' },
  userName: { fontSize: 13, fontWeight: 600, color: '#e2e8f0' },
  userEmail: { fontSize: 11, color: '#64748b' },
  logoutBtn: { display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '8px 8px', fontSize: 13, width: '100%', borderRadius: 8 },
  main: { marginLeft: 240, flex: 1, padding: '40px 40px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 36 },
  title: { fontSize: 28, fontWeight: 700, color: '#f1f5f9', marginBottom: 4 },
  sub: { color: '#64748b', fontSize: 14 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 },
  resumeCard: { display: 'flex', flexDirection: 'column', gap: 10 },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  cardIcon: { width: 40, height: 40, borderRadius: 10, background: 'rgba(124, 58, 237, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  score: { fontSize: 13, fontWeight: 700 },
  cardTitle: { fontSize: 15, fontWeight: 600, color: '#f1f5f9' },
  cardSub: { fontSize: 13, color: '#94a3b8' },
  cardDate: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#64748b' },
  cardActions: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  deleteBtn: { background: 'transparent', border: '1px solid #3d3d5c', borderRadius: 8, padding: '8px 10px', color: '#f87171', cursor: 'pointer' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 },
  center: { display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 },
};
