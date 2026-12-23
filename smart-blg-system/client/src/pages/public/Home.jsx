import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostCard, { Cover } from '../../components/posts/PostCard';
import Pagination from '../../components/common/Pagination';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { GridSkeleton } from '../../components/common/Skeleton';
import { postDate } from '../../utils/helpers';

function Hero({ post }) {
  return (
    <article className="card mb-8 grid overflow-hidden md:grid-cols-2">
      <Link to={`/posts/${post.post_id}`} tabIndex={-1} aria-hidden="true"><Cover post={post} className="h-56 md:h-full md:min-h-[18rem]" /></Link>
      <div className="flex flex-col justify-center p-6 md:p-8">
        <p className="chip w-fit">★ Featured</p>
        <h2 className="mt-3 text-2xl font-bold leading-tight md:text-3xl">
          <Link to={`/posts/${post.post_id}`} className="hover:text-indigo-600 dark:hover:text-indigo-300">{post.title}</Link>
        </h2>
        <p className="muted mt-3 line-clamp-4">{post.excerpt}</p>
        <p className="muted mt-4 text-sm">
          <Link to={`/authors/${post.user_id}`} className="font-medium text-gray-700 hover:underline dark:text-slate-200">{post.author}</Link>
          {' '}• {postDate(post)} • {post.reading_time} min read
        </p>
        <Link to={`/posts/${post.post_id}`} className="btn-primary mt-5 w-fit">Read article →</Link>
      </div>
    </article>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const tag = params.get('tag') || '';
  const sort = params.get('sort') === 'popular' ? 'popular' : 'latest';
  const page = Number(params.get('page') || 1);
  const filtered = Boolean(search || category || tag);

  const categories = useApi(() => api.get('/categories'), [], { initial: [] });
  const tags = useApi(() => api.get('/tags'), [], { initial: [] });
  const popular = useApi(() => api.get('/posts', { params: { sort: 'popular', limit: 5 } }), []);
  const featured = useApi(() => api.get('/posts/featured'), []);
  const list = useApi(
    () => api.get('/posts', { params: { search, category, tag, sort, page } }),
    [search, category, tag, sort, page]
  );

  const activeCategory = categories.data.find((c) => String(c.category_id) === category);
  useDocumentTitle(
    search ? `Search: ${search}` : activeCategory ? activeCategory.category_name : tag ? `#${tag}` : 'Articles',
    'Community articles, checked by editors before they go live.'
  );

  const update = (changes) => {
    const next = { ...Object.fromEntries(params), ...changes };
    Object.keys(next).forEach((k) => !next[k] && delete next[k]);
    setParams(next);
  };

  const chip = (active) => (active ? 'btn-primary' : 'btn-outline');
  const posts = list.data?.posts || [];
  const hero = !filtered && page === 1 && sort === 'latest' ? featured.data?.[0] : null;
  const rest = hero ? posts.filter((p) => p.post_id !== hero.post_id) : posts;

  return (
    <div>
      {hero && <Hero post={hero} />}

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Categories">
        <button onClick={() => update({ category: '', page: '' })} className={chip(!category)}>All</button>
        {categories.data.map((c) => (
          <button key={c.category_id} onClick={() => update({ category: c.category_id, page: '' })}
            className={chip(String(c.category_id) === category)}>
            {c.category_name} <span className="opacity-70">({c.post_count})</span>
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        {search && <button className="chip" onClick={() => update({ search: '', page: '' })}>Search: “{search}” ✕</button>}
        {tag && <button className="chip" onClick={() => update({ tag: '', page: '' })}>#{tag} ✕</button>}
        <span className="ml-auto flex items-center gap-1">
          <span className="muted">Sort:</span>
          <button className={`rounded px-2 py-1 ${sort === 'latest' ? 'font-semibold text-indigo-600 dark:text-indigo-300' : 'muted'}`} onClick={() => update({ sort: '', page: '' })}>Latest</button>
          <button className={`rounded px-2 py-1 ${sort === 'popular' ? 'font-semibold text-indigo-600 dark:text-indigo-300' : 'muted'}`} onClick={() => update({ sort: 'popular', page: '' })}>Popular</button>
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <section aria-live="polite">
          {search && !list.loading && <p className="muted mb-4">{list.data?.total} result(s) for “{search}”</p>}
          {list.loading ? <GridSkeleton n={6} /> : list.error ? (
            <ErrorState message={list.error} onRetry={list.reload} />
          ) : rest.length === 0 ? (
            <EmptyState icon="🔎" title="No articles found"
              text={filtered ? 'Try a different search or clear the filters.' : 'Nothing has been published yet.'}
              action={filtered ? { to: '/home', label: 'Show all articles' } : null} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">{rest.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
          )}
          <Pagination page={page} pages={list.data?.pages || 1} onChange={(p) => update({ page: p === 1 ? '' : p })} />
        </section>

        <aside className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">🔥 Popular now</h2>
            {popular.data?.posts?.length ? (
              <ol className="space-y-3">
                {popular.data.posts.map((p, i) => (
                  <li key={p.post_id} className="flex gap-3">
                    <span className="text-2xl font-bold text-indigo-200 dark:text-indigo-500/60">{i + 1}</span>
                    <div className="min-w-0">
                      <Link to={`/posts/${p.post_id}`} className="line-clamp-2 text-sm font-medium hover:text-indigo-600 dark:hover:text-indigo-300">{p.title}</Link>
                      <p className="muted text-xs">{p.author} · {p.reading_time} min</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="muted text-sm">{popular.loading ? 'Loading…' : 'Nothing yet.'}</p>}
          </div>

          {tags.data.length > 0 && (
            <div className="card p-4">
              <h2 className="mb-3 font-semibold">Topics</h2>
              <div className="flex flex-wrap gap-2">
                {tags.data.map((t) => (
                  <button key={t.slug} onClick={() => update({ tag: t.slug, page: '' })}
                    className={`chip ${t.slug === tag ? '!bg-indigo-600 !text-white' : 'hover:bg-indigo-100'}`}>#{t.tag_name}</button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
