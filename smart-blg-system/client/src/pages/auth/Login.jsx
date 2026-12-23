import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { errMsg } from '../../utils/helpers';

export default function Login() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.identifier, form.password);
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back</h1>
        <p className="muted text-sm">Log in to your account to continue.</p>
      </div>
      {error && <p className="alert-error" role="alert">{error}</p>}
      <input className="input" placeholder="Username or email" aria-label="Username or email" autoComplete="username" value={form.identifier}
        onChange={(e) => setForm({ ...form, identifier: e.target.value })} required />
      <input className="input" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })} required />
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
      <p className="text-center text-sm"><Link to="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-300">Forgot your password?</Link></p>
      <p className="muted text-center text-sm">
        No account? <Link to="/register" className="text-indigo-600 hover:underline dark:text-indigo-300">Create one</Link>
      </p>
      <p className="text-center text-sm"><Link to="/home" className="muted hover:underline">Browse articles without logging in</Link></p>
    </form>
  );
}
