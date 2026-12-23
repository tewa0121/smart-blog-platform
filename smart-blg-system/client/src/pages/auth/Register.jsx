import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { errMsg } from '../../utils/helpers';

export default function Register() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Create your account</h1>
        <p className="muted text-sm">Follow authors, save articles and join the discussion. Free.</p>
      </div>
      {error && <p className="alert-error" role="alert">{error}</p>}
      <input className="input" placeholder="Full name" aria-label="Full name" autoComplete="name" value={form.full_name} onChange={set('full_name')} required />
      <div>
        <input className="input" placeholder="Username" aria-label="Username" autoComplete="username" pattern="[A-Za-z0-9_.\-]{3,30}" title="3-30 letters, numbers, dot, dash or underscore" value={form.username} onChange={set('username')} required />
      </div>
      <input className="input" type="email" placeholder="Email" aria-label="Email" autoComplete="email" value={form.email} onChange={set('email')} required />
      <div>
        <input className="input" type="password" placeholder="Password (min 8 characters)" aria-label="Password" autoComplete="new-password" minLength={8} value={form.password} onChange={set('password')} required />
      </div>
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p className="muted text-center text-sm">
        Already have an account? <Link to="/login" className="text-indigo-600 hover:underline dark:text-indigo-300">Log in</Link>
      </p>
    </form>
  );
}
