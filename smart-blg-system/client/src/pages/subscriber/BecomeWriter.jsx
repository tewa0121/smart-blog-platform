import { useState } from 'react';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import { errMsg, formatDate } from '../../utils/helpers';

export default function BecomeWriter() {
  useDocumentTitle('Become a writer');
  const { user } = useAuth();
  const mine = useApi(() => api.get('/author-requests/mine'), []);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user.role !== 'Subscriber') {
    return (
      <div className="card p-6">
        <h1 className="text-2xl font-bold">You can already write 🎉</h1>
        <p className="muted mt-1">Your role is {user.role}. Use “Create Post” in the menu.</p>
      </div>
    );
  }
  if (mine.error) return <ErrorState message={mine.error} onRetry={mine.reload} />;
  if (mine.loading && mine.data === null) return <Loader />;

  const req = mine.data;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api.post('/author-requests', { message }); setMessage(''); mine.reload(); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Become a writer</h1>
      <p className="muted">Have something to share? Tell us what you would like to write about. An administrator will review your request, and once approved you can submit articles for editors to review.</p>

      {req?.status === 'Pending' && (
        <div className="alert-warn">Your request from {formatDate(req.created_at)} is waiting for review.<p className="mt-1 whitespace-pre-wrap text-xs opacity-80">{req.message}</p></div>
      )}
      {req?.status === 'Rejected' && (
        <div className="alert-error">Your last request was not approved{req.admin_note ? `: ${req.admin_note}` : '.'} You can send a new one.</div>
      )}

      {req?.status !== 'Pending' && (
        <form onSubmit={submit} className="card space-y-3 p-5">
          {error && <p className="alert-error" role="alert">{error}</p>}
          <label className="block text-sm font-medium" htmlFor="why">What would you like to write about?</label>
          <textarea id="why" className="input" rows="5" maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="For example: study tips for university students, local technology news…" required />
          <button className="btn-primary" disabled={busy || message.trim().length < 10}>{busy ? 'Sending…' : 'Send request'}</button>
        </form>
      )}
    </div>
  );
}
