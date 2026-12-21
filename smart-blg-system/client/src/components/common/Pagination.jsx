// Previous / numbered pages / Next
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const list = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) list.push(p);
    else if (list[list.length - 1] !== '…') list.push('…');
  }
  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-1" aria-label="Pagination">
      <button className="btn-outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Previous</button>
      {list.map((p, i) =>
        p === '…' ? (
          <span key={`d${i}`} className="px-2 muted">…</span>
        ) : (
          <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm ${p === page ? 'bg-indigo-600 font-semibold text-white' : 'hover:bg-gray-100 dark:hover:bg-slate-700'}`}>
            {p}
          </button>
        )
      )}
      <button className="btn-outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</button>
    </nav>
  );
}
