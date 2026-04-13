import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { FileText, Mail, Lock } from 'lucide-react';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.box}>
        <div style={styles.logo}>
          <FileText size={32} color="#7c3aed" />
          <span style={styles.logoText}>ResumeTailor</span>
        </div>
        <h2 style={styles.title}>Welcome back</h2>
        <p style={styles.sub}>Sign in to your account</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <div style={styles.inputWrap}>
              <Mail size={16} style={styles.icon} />
              <input
                className="input"
                style={{ paddingLeft: 40 }}
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label>Password</label>
            <div style={styles.inputWrap}>
              <Lock size={16} style={styles.icon} />
              <input
                className="input"
                style={{ paddingLeft: 40 }}
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
          </div>
          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? <span className="spinner" /> : 'Sign In'}
          </button>
        </form>

        <p style={styles.footer}>
          Don't have an account? <Link to="/register" style={styles.link}>Sign up free</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 420, background: '#1a1a2e', border: '1px solid #2d2d44', borderRadius: 20, padding: 40 },
  logo: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28, justifyContent: 'center' },
  logoText: { fontSize: 22, fontWeight: 700, color: '#e2e8f0' },
  title: { fontSize: 24, fontWeight: 700, color: '#f1f5f9', textAlign: 'center', marginBottom: 6 },
  sub: { color: '#64748b', textAlign: 'center', marginBottom: 28, fontSize: 14 },
  inputWrap: { position: 'relative' },
  icon: { position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' },
  footer: { textAlign: 'center', marginTop: 24, color: '#64748b', fontSize: 14 },
  link: { color: '#a78bfa', textDecoration: 'none', fontWeight: 600 },
};
