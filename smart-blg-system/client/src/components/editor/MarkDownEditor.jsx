import { useRef, useState } from 'react';
import api from '../../api/axios';
import MarkdownContent from '../posts/MarkdownContent';
import { errMsg } from '../../utils/helpers';

const words = (t) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) || []).length;

// Write / Preview Markdown editor with a formatting toolbar and image upload.
export default function MarkdownEditor({ value, onChange, rows = 18, onError }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const [tab, setTab] = useState('write');
  const [uploading, setUploading] = useState(false);

  // Wrap the selection (or insert a placeholder) with before/after text.
  const wrap = (before, after = before, placeholder = 'text') => {
    const el = ref.current;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e) || placeholder;
    onChange(value.slice(0, s) + before + sel + after + value.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };

  // Put a prefix at the start of each selected line.
  const prefix = (fn) => {
    const el = ref.current;
    const { selectionStart: s, selectionEnd: e } = el;
    const start = value.lastIndexOf('\n', s - 1) + 1;
    const block = value.slice(start, e) || '';
    const out = (block || 'text').split('\n').map((l, i) => fn(l, i)).join('\n');
    onChange(value.slice(0, start) + out + value.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, start + out.length); });
  };

  const link = () => {
    const url = window.prompt('Link address (https://…)');
    if (url) wrap('[', `](${url})`, 'link text');
  };

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/posts/images', fd);
      const alt = file.name.replace(/\.[^.]+$/, '');
      const el = ref.current;
      const at = el.selectionStart;
      onChange(`${value.slice(0, at)}\n\n![${alt}](${data.url})\n\n${value.slice(at)}`);
    } catch (e) {
      onError?.(errMsg(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const keys = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); wrap('**', '**', 'bold'); }
    if (k === 'i') { e.preventDefault(); wrap('*', '*', 'italic'); }
    if (k === 'k') { e.preventDefault(); link(); }
  };

  const tools = [
    ['H2', 'Heading', () => prefix((l) => `## ${l.replace(/^#+\s*/, '')}`)],
    ['H3', 'Sub-heading', () => prefix((l) => `### ${l.replace(/^#+\s*/, '')}`)],
    ['B', 'Bold (Ctrl+B)', () => wrap('**', '**', 'bold')],
    ['I', 'Italic (Ctrl+I)', () => wrap('*', '*', 'italic')],
    ['🔗', 'Link (Ctrl+K)', link],
    ['❝', 'Quote', () => prefix((l) => `> ${l}`)],
    ['•', 'Bulleted list', () => prefix((l) => `- ${l}`)],
    ['1.', 'Numbered list', () => prefix((l, i) => `${i + 1}. ${l}`)],
    ['</>', 'Code', () => wrap('`', '`', 'code')],
  ];

  const n = words(value);
  return (
    <div className="rounded-lg border border-gray-300 dark:border-slate-600">
      <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-1.5 dark:border-slate-600 dark:bg-slate-800/60">
        <div role="tablist" className="mr-2 flex rounded-md bg-gray-200 p-0.5 text-sm dark:bg-slate-700">
          {['write', 'preview'].map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`rounded px-3 py-1 capitalize ${tab === t ? 'bg-white font-medium shadow-sm dark:bg-slate-900' : 'muted'}`}>{t}</button>
          ))}
        </div>
        {tab === 'write' && (
          <>
            {tools.map(([label, title, fn]) => (
              <button key={title} type="button" title={title} aria-label={title} onClick={fn}
                className="h-8 min-w-8 rounded px-2 text-sm font-semibold hover:bg-gray-200 dark:hover:bg-slate-700">{label}</button>
            ))}
            <button type="button" title="Insert image" aria-label="Insert image" disabled={uploading}
              onClick={() => fileRef.current?.click()} className="h-8 rounded px-2 text-sm hover:bg-gray-200 dark:hover:bg-slate-700">
              {uploading ? '…' : '🖼️'}
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => upload(e.target.files[0])} />
          </>
        )}
        <span className="muted ml-auto pr-2 text-xs">{n} words · {Math.max(1, Math.ceil(n / 200))} min read</span>
      </div>

      {tab === 'write' ? (
        <textarea ref={ref} value={value} rows={rows} onChange={(e) => onChange(e.target.value)} onKeyDown={keys}
          aria-label="Article text"
          placeholder={'Write your article…\n\nUse ## for headings, **bold**, *italic*, - for lists, and the 🖼️ button for pictures.'}
          className="block w-full resize-y rounded-b-lg bg-white p-4 font-mono text-sm leading-6 focus:outline-none dark:bg-slate-800 dark:text-slate-100" />
      ) : (
        <div className="min-h-[20rem] p-4">
          {value.trim() ? <MarkdownContent>{value}</MarkdownContent> : <p className="muted">Nothing to preview yet.</p>}
        </div>
      )}
    </div>
  );
}
