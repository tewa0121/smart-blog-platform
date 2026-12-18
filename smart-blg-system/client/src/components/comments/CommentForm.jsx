import { useState } from 'react';
import api from '../../api/axios';
import { errMsg } from '../../utils/helpers';

export default function CommentForm({ postId, onAdded }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError('');
    try {
      await api.post(`/comments/post/${postId}`, { comment_text: text.trim() });
      setText('');
      await onAdded();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-6">
      <label htmlFor="comment-text" className="mb-2 block text-sm font-medium">Join the discussion</label>
      <textarea id="comment-text" className="input" rows="3" maxLength={2000} placeholder="Share a thoughtful comment…" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-1 flex items-center justify-between">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <span className="ml-auto text-xs text-gray-500">{text.length}/2,000</span>
      </div>
      <button className="btn-primary mt-2" disabled={busy || !text.trim()}>{busy ? 'Posting…' : 'Post comment'}</button>
    </form>
  );
}
