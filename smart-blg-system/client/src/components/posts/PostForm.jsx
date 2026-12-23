import { useEffect, useRef, useState } from 'react';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import MarkdownEditor from '../editor/MarkdownEditor';
import { errMsg, imgUrl } from '../../utils/helpers';

const DRAFT_KEY = 'smartblog:new-post-draft';

const readLocalDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { return null; }
};

export default function PostForm({ initial, onSubmit }) {
  const { user } = useAuth();
  const editing = Boolean(initial);
  const canPublish = user.role !== 'Contributor';

  const [categories, setCategories] = useState([]);
  const restored = useRef(!editing ? readLocalDraft() : null);
  const [form, setForm] = useState(() => ({
    title: initial?.title ?? restored.current?.title ?? '',
    content: initial?.content ?? restored.current?.content ?? '',
    category_id: initial?.category_id ?? restored.current?.category_id ?? '',
    tags: initial ? (initial.tags || []).map((t) => t.tag_name).join(', ') : restored.current?.tags ?? '',
  }));
  const [image, setImage] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [grammar, setGrammar] = useState(null);
  const [tips, setTips] = useState(null);
  const [assistBusy, setAssistBusy] = useState('');

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  // A new post is saved in this browser while typing, so a closed tab never loses the text.
  useEffect(() => {
    if (editing) return undefined;
    const id = setTimeout(() => {
      try {
        if (form.title || form.content) localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      } catch { /* storage unavailable */ }
    }, 800);
    return () => clearTimeout(id);
  }, [form, editing]);

  const preview = image ? URL.createObjectURL(image) : null;
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // status undefined = keep current status (edit mode)
  const send = async (status) => {
    setError('');
    if (!form.title.trim() || !form.content.trim()) return setError('Title and content are required');
    const fd = new FormData();
    fd.append('title', form.title);
    fd.append('content', form.content);
    fd.append('category_id', form.category_id ?? '');
    fd.append('tags', form.tags);
    if (status) fd.append('status', status);
    if (image) fd.append('image', image);
    if (removeImage && !image) fd.append('remove_image', 'true');
    setBusy(true);
    try {
      await onSubmit(fd);
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const assist = async (kind) => {
    setAssistBusy(kind);
    setError('');
    try {
      if (kind === 'grammar') setGrammar((await api.post('/ai/grammar', { text: form.content })).data);
      else setTips((await api.post('/ai/suggest', { title: form.title, content: form.content })).data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setAssistBusy('');
    }
  };

  const currentImage = initial?.image && !removeImage && !image ? imgUrl(initial.image) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card space-y-4 p-5 lg:col-span-2">
        {error && <p className="alert-error" role="alert">{error}</p>}
        {restored.current && !editing && (
          <p className="alert-warn text-xs">
            We restored your unsent draft from this browser.{' '}
            <button className="underline" onClick={() => { localStorage.removeItem(DRAFT_KEY); setForm({ title: '', content: '', category_id: '', tags: '' }); restored.current = null; }}>Start fresh</button>
          </p>
        )}
        {initial?.status === 'Rejected' && initial.reviewer_note && (
          <p className="alert-warn">Rejected by editor: {initial.reviewer_note}</p>
        )}

        <input className="input !text-xl !font-semibold" placeholder="Post title" aria-label="Post title" maxLength={255} value={form.title} onChange={set('title')} />

        <div className="grid gap-3 sm:grid-cols-2">
          <select className="input" aria-label="Category" value={form.category_id ?? ''} onChange={set('category_id')}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
          <input className="input" aria-label="Tags" placeholder="Tags, separated by commas (max 8)" value={form.tags} onChange={set('tags')} />
        </div>

        <MarkdownEditor value={form.content} onChange={(content) => setForm((f) => ({ ...f, content }))} onError={setError} />

        <div>
          <label className="mb-1 block text-sm font-medium">Cover image <span className="muted font-normal">(jpg, png, gif, webp · max 5 MB)</span></label>
          {currentImage && (
            <div className="mb-2 flex items-center gap-3">
              <img src={currentImage} alt="" className="h-24 rounded object-cover" />
              <button type="button" className="btn-ghost text-red-600" onClick={() => setRemoveImage(true)}>Remove</button>
            </div>
          )}
          {preview && <img src={preview} alt="Selected cover" className="mb-2 h-24 rounded object-cover" />}
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => { setImage(e.target.files[0] || null); setRemoveImage(false); }} className="text-sm" />
        </div>

        <div className="flex flex-wrap gap-2 border-t pt-4 dark:border-slate-700">
          {editing && <button disabled={busy} onClick={() => send()} className="btn-primary">Save changes</button>}
          <button disabled={busy} onClick={() => send('Draft')} className="btn-outline">Save as Draft</button>
          <button disabled={busy} onClick={() => send('Pending')} className="btn-outline">Submit for Review</button>
          {canPublish && <button disabled={busy} onClick={() => send('Published')} className="btn-primary">Publish</button>}
        </div>
        {!canPublish && (
          <p className="muted text-xs">Contributors cannot publish directly. Submit for review and an editor will publish it.</p>
        )}
      </div>

      {/* Writing assistant */}
      <div className="space-y-4">
        <div className="card p-4">
          <h3 className="font-semibold">✍️ Writing assistant</h3>
          <p className="muted mt-1 text-xs">Rule-based checks for English and Amharic. It is a helper, not a replacement for a careful read.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => assist('grammar')} className="btn-outline flex-1" disabled={!form.content.trim() || assistBusy}>{assistBusy === 'grammar' ? 'Checking…' : 'Check writing'}</button>
            <button onClick={() => assist('suggest')} className="btn-outline flex-1" disabled={!form.content.trim() || assistBusy}>{assistBusy === 'suggest' ? '…' : 'Suggestions'}</button>
          </div>
        </div>

        {grammar && (
          <div className="card p-4 text-sm">
            <p className="font-semibold">{grammar.issues.length ? `${grammar.issues.length} issue(s) found` : '✅ No issues found'}</p>
            {grammar.issues.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5">{grammar.issues.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
            )}
            {grammar.corrected !== form.content && (
              <button className="btn-primary mt-3 w-full" onClick={() => { setForm({ ...form, content: grammar.corrected }); setGrammar(null); }}>
                Apply corrections
              </button>
            )}
          </div>
        )}

        {tips && (
          <div className="card space-y-3 p-4 text-sm">
            <p className="muted">{tips.wordCount} words • about {tips.readingTimeMinutes} min read</p>
            <div><p className="font-semibold">Summary</p><p>{tips.summary}</p></div>
            <div>
              <p className="font-semibold">Keywords <span className="muted font-normal">(click to add as tag)</span></p>
              <div className="mt-1 flex flex-wrap gap-1">
                {tips.keywords.map((k) => (
                  <button key={k} className="chip" onClick={() => !form.tags.split(',').map((t) => t.trim()).includes(k) && setForm({ ...form, tags: form.tags ? `${form.tags}, ${k}` : k })}>{k}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold">Title ideas (click to use)</p>
              {tips.titleSuggestions.map((t) => (
                <button key={t} onClick={() => setForm({ ...form, title: t })} className="mt-1 block w-full rounded bg-gray-50 p-2 text-left hover:bg-indigo-50 dark:bg-slate-700 dark:hover:bg-slate-600">{t}</button>
              ))}
            </div>
            {tips.suggestedCategory && (
              <button className="btn-outline w-full" onClick={() => setForm({ ...form, category_id: tips.suggestedCategory.category_id })}>
                Use category: {tips.suggestedCategory.category_name}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
