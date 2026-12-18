import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import PostCard from '../../components/posts/PostCard';
import Loader from '../../components/common/Loader';
import Seo from '../../components/common/Seo';

export default function Home() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const page = Number(params.get('page') || 1);

  const [data, setData] = useState({ posts: [], pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [categoryError, setCategoryError] = useState('');

  useEffect(() => { api.get('/categories').then((r) => setCategories(r.data)).catch(() => setCategoryError('Categories are temporarily unavailable.')); }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    api.get('/posts', { params: { search, category, page } })
      .then((r) => setData(r.data))
      .catch((err) => setError(err?.response?.data?.message || 'Unable to load articles. Please try again.'))
      .finally(() => setLoading(false));
  }, [search, category, page, retry]);

  const update = (changes) => {
    const next = Object.fromEntries(params);
    Object.assign(next, changes);
    Object.keys(next).forEach((k) => !next[k] && delete next[k]);
    setParams(next);
  };

  return (
    <div>
      <Seo title="Discover stories" description="Explore thoughtful articles across technology, education, health, business and more." />
      <section className="mb-7 rounded-2xl bg-gradient-to-r from-indigo-700 to-violet-700 px-6 py-8 text-white sm:px-9">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-100">The Smart Blog journal</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Ideas worth reading. Stories worth sharing.</h1>
        <p className="mt-2 max-w-xl text-sm text-indigo-100 sm:text-base">Explore useful perspectives and fresh ideas from our community of writers.</p>
      </section>
      {categoryError && <p className="mb-3 text-xs text-amber-700">{categoryError}</p>}
      <div className="mb-6 flex flex-wrap gap-2">
        <button onClick={() => update({ category: '', page: '' })}
          className={category ? 'btn-outline' : 'btn-primary'}>All</button>
        {categories.map((c) => (
          <button key={c.category_id} onClick={() => update({ category: c.category_id, page: '' })}
            className={String(c.category_id) === category ? 'btn-primary' : 'btn-outline'}>
            {c.category_name} ({c.post_count})
          </button>
        ))}
      </div>

      {search && <p className="mb-4 text-gray-600">Results for “{search}” ({data.total})</p>}

      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error} <button className="ml-2 font-semibold underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>}
      {loading ? <Loader /> : data.posts.length === 0 ? (
        <p className="py-12 text-center text-gray-500">No posts found.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.posts.map((p) => <PostCard key={p.post_id} post={p} />)}
        </div>
      )}

      {data.pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button className="btn-outline" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>Previous</button>
          <span className="text-sm">Page {page} of {data.pages}</span>
          <button className="btn-outline" disabled={page >= data.pages} onClick={() => update({ page: page + 1 })}>Next</button>
        </div>
      )}
    </div>
  );
}