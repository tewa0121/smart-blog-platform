import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { errMsg } from '../../utils/helpers';

export default function ResetPassword() {
  useDocumentTitle('Choose a new password');
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, new_password: pw });
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      {!token && <p className="alert-error">This link is incomplete. Request a new one.</p>}
      {error && <p className="alert-error" role="alert">{error}</p>}
      {done ? (
        <p className="alert-ok">Your password was changed. <Link className="underline" to="/login">Log in</Link></p>
      ) : (
        <>
          <input className="input" type="password" placeholder="New password (min 8 characters)" aria-label="New password" autoComplete="new-password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} required />
          <button className="btn-primary w-full" disabled={busy || !token}>{busy ? 'Saving…' : 'Change password'}</button>
        </>
      )}
      {!done && <p className="text-center text-sm"><Link to="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-300">Request a new link</Link></p>}
    </form>
  );
}
