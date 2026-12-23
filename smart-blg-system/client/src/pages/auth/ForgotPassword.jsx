import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { errMsg } from '../../utils/helpers';

export default function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setDone((await api.post('/auth/forgot-password', { email })).data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="muted text-sm">Enter your e-mail and we will send you a link to choose a new password.</p>
      </div>
      {error && <p className="alert-error" role="alert">{error}</p>}
      {done ? (
        <div className="space-y-2">
          <p className="alert-ok">{done.message}</p>
          {done.dev_reset_link && (
            <p className="alert-warn break-all text-xs">Development mode (no mail server set up): <a className="underline" href={done.dev_reset_link}>open the reset link</a></p>
          )}
        </div>
      ) : (
        <>
          <input className="input" type="email" placeholder="Email" aria-label="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </>
      )}
      <p className="text-center text-sm"><Link to="/login" className="text-indigo-600 hover:underline dark:text-indigo-300">← Back to log in</Link></p>
    </form>
  );
}
