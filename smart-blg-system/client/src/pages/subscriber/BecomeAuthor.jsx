import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { errMsg, formatDate } from '../../utils/helpers';
import useAuth from '../../hooks/useAuth';

export default function BecomeAuthor() {
  const { setUser } = useAuth();
  const [message, setMessage] = useState('');
  const [applications, setApplications] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => api.get('/author-applications/mine').then(async (r) => {
    setApplications(r.data);
    if (r.data.some((application) => application.status === 'Approved')) {
      try { setUser((await api.get('/auth/me')).data); } catch { /* session interceptor handles expiry */ }
    }
  }).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setSuccess('');
    try {
      await api.post('/author-applications', { message });
      setMessage('');
      setSuccess('Your application has been sent to the editorial team.');
      await load();
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const pending = applications.some((item) => item.status === 'Pending');
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Become a writer</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-slate-300">Tell our editorial team what you would like to write about. An administrator will review your request and, if approved, upgrade your account to Author.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{success}</p>}
      {!pending && (
        <form onSubmit={submit} className="card space-y-3 p-5">
          <label htmlFor="application-message" className="block text-sm font-semibold">Your writing interests</label>
          <textarea id="application-message" className="input min-h-36" minLength={30} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your experience, topics you care about, and the articles you hope to contribute…" required />
          <div className="flex items-center justify-between text-xs text-gray-500"><span>30–1,000 characters</span><span>{message.length}/1,000</span></div>
          <button className="btn-primary" disabled={busy || message.trim().length < 30}>{busy ? 'Submitting…' : 'Submit application'}</button>
        </form>
      )}
      <div className="space-y-3">
        <h2 className="font-semibold">Application history</h2>
        {!applications.length && <p className="text-sm text-gray-500">You have not submitted an application yet.</p>}
        {applications.map((item) => (
          <article key={item.application_id} className="card p-4">
            <div className="flex items-center justify-between gap-3"><strong>{item.status}</strong><span className="text-xs text-gray-500">{formatDate(item.created_at)}</span></div>
            <p className="mt-2 text-sm text-gray-600 dark:text-slate-300">{item.message}</p>
            {item.reviewer_note && <p className="mt-2 text-sm text-red-600">Review note: {item.reviewer_note}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}