import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import { errMsg, imgUrl } from '../../utils/helpers';
import MarkdownContent from './MarkdownContent';

export default function PostForm({ initial, onSubmit }) {
  const { user } = useAuth();
  const editing = Boolean(initial);
  const canPublish = user.role !== 'Contributor';

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    title: initial?.title || '',
    content: initial?.content || '',
    category_id: initial?.category_id || '',
  });
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [grammar, setGrammar] = useState(null);
  const [tips, setTips] = useState(null);
  const [preview, setPreview] = useState(false);
  const imagePreview = useMemo(() => image ? URL.createObjectURL(image) : null, [image]);
  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);
  const wordCount = useMemo(() => form.content.trim() ? form.content.trim().split(/\s+/).length : 0, [form.content]);

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data)).catch((e) => setError(errMsg(e)));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // status undefined = keep current status (edit mode)
  const send = async (status) => {
    setError('');
    if (!form.title.trim() || !form.content.trim()) return setError('Title and content are required');
    if (image && image.size > 5 * 1024 * 1024) return setError('Image must be 5 MB or smaller.');
    if (image && !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(image.type)) return setError('Choose a JPEG, PNG, GIF or WebP image.');
    const fd = new FormData();
    fd.append('title', form.title);
    fd.append('content', form.content);
    fd.append('category_id', form.category_id);
    if (status) fd.append('status', status);
    if (image) fd.append('image', image);
    setBusy(true);
    try {
      await onSubmit(fd);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const checkGrammar = async () => {
    try {
      setGrammar((await api.post('/ai/grammar', { text: form.content })).data);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const suggest = async () => {
    try {
      setTips((await api.post('/ai/suggest', { title: form.title, content: form.content })).data);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card space-y-4 p-5 lg:col-span-2">
        {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        {initial?.status === 'Rejected' && initial.reviewer_note && (
          <p className="rounded bg-yellow-50 p-2 text-sm text-yellow-800">
            Rejected by editor: {initial.reviewer_note}
          </p>
        )}

        <input className="input text-lg" placeholder="Post title" value={form.title} onChange={set('title')} />

        <select className="input" value={form.category_id} onChange={set('category_id')}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
          ))}
        </select>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-gray-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-900">
            <div className="flex flex-wrap gap-2 text-xs text-gray-500 dark:text-slate-400">
              <span><strong>#</strong> Heading</span><span><strong>**bold**</strong></span><span><em>*italic*</em></span>
              <span>[link](https://…)</span><span>- List item</span><span>![alt](image-url)</span>
            </div>
            <button type="button" onClick={() => setPreview((v) => !v)} className="btn-outline !px-3 !py-1">{preview ? 'Edit' : 'Preview'}</button>
          </div>
          {preview ? (
            <div className="min-h-80 p-5">
              {form.content.trim() ? <MarkdownContent content={form.content} /> : <p className="text-sm text-gray-400">Your formatted article preview will appear here.</p>}
            </div>
          ) : (
            <textarea aria-label="Post content in Markdown" className="min-h-80 w-full resize-y border-0 bg-transparent p-4 text-sm leading-7 outline-none focus:ring-0 dark:text-slate-100" placeholder={"Start writing your article…\n\n# A section heading\n\nUse **bold**, *italic*, links and lists to make your story easier to read."} value={form.content} onChange={set('content')} />
          )}
          <div className="flex justify-between border-t bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
            <span>Markdown formatting supported · Raw HTML is disabled for safety</span>
            <span>{wordCount} words</span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Image (jpg, png, gif, webp, max 5 MB)</label>
          {initial?.image && !image && (
            <img src={imgUrl(initial.image)} alt="" className="mb-2 h-32 rounded object-cover" />
          )}
          {image && <img src={imagePreview} alt="" className="mb-2 h-32 rounded object-cover" />}
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} className="text-sm" />
          <p className="mt-1 text-xs text-gray-500">Use JPEG, PNG, GIF or WebP. Maximum 5 MB.</p>
        </div>

        <div className="flex flex-wrap gap-2 border-t pt-4">
          {editing && <button type="button" disabled={busy} onClick={() => send()} className="btn-primary">Save changes</button>}
          <button type="button" disabled={busy} onClick={() => send('Draft')} className="btn-outline">Save as Draft</button>
          <button type="button" disabled={busy} onClick={() => send('Pending')} className="btn-outline">Submit for Review</button>
          {canPublish && (
            <button type="button" disabled={busy} onClick={() => send('Published')} className="btn-primary">Publish</button>
          )}
        </div>
        {!canPublish && (
          <p className="text-xs text-gray-500">Contributors cannot publish directly. Submit for review and an editor will publish it.</p>
        )}
      </div>

      {/* AI assistance */}
      <div className="space-y-4">
        <div className="card p-4">
          <h3 className="mb-1 font-semibold">Writing assistant</h3>
          <p className="mb-3 text-xs text-gray-500">Rule-based checks and writing suggestions — not a generative AI model.</p>
          <div className="flex gap-2">
            <button onClick={checkGrammar} className="btn-outline flex-1" disabled={!form.content.trim()}>Check grammar</button>
            <button onClick={suggest} className="btn-outline flex-1" disabled={!form.content.trim()}>Suggestions</button>
          </div>
        </div>

        {grammar && (
          <div className="card p-4 text-sm">
            <p className="font-semibold">{grammar.issues.length ? `${grammar.issues.length} issue(s) found` : '✅ No issues found'}</p>
            <p className="mt-1 text-xs text-gray-500">{grammar.languageNote}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-700">
              {grammar.issues.map((i, n) => <li key={n}>{i.message}</li>)}
            </ul>
            {grammar.corrected !== form.content && (
              <button className="btn-primary mt-3 w-full" onClick={() => { setForm({ ...form, content: grammar.corrected }); setGrammar(null); }}>
                Apply corrections
              </button>
            )}
          </div>
        )}

        {tips && (
          <div className="card space-y-3 p-4 text-sm">
            <p className="text-gray-500">{tips.wordCount} words • about {tips.readingTimeMinutes} min read</p>
            <div>
              <p className="font-semibold">Summary</p>
              <p className="text-gray-700">{tips.summary}</p>
            </div>
            <div>
              <p className="font-semibold">Keywords</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {tips.keywords.map((k) => <span key={k} className="rounded bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">{k}</span>)}
              </div>
            </div>
            <div>
              <p className="font-semibold">Title ideas (click to use)</p>
              {tips.titleSuggestions.map((t) => (
                <button key={t} onClick={() => setForm({ ...form, title: t })} className="mt-1 block w-full rounded bg-gray-50 p-2 text-left hover:bg-indigo-50">{t}</button>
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