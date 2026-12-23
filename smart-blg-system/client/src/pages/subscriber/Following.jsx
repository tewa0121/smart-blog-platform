import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/helpers';

export default function Following() {
  useDocumentTitle('Following');
  const { toast } = useToast();
  const f = useApi(() => api.get('/follows/mine'), []);
  const cats = useApi(() => api.get('/categories'), [], { initial: [] });

  const toggle = async (type, id) => {
    try { await api.post('/follows', { type, id }); f.reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  if (f.error) return <ErrorState message={f.error} onRetry={f.reload} />;
  if (!f.data) return <Loader />;
  const followedCats = new Set(f.data.categories.map((c) => c.id));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Following</h1>

      <section>
        <h2 className="mb-3 font-semibold">Topics</h2>
        <div className="flex flex-wrap gap-2">
          {cats.data.map((c) => (
            <button key={c.category_id} aria-pressed={followedCats.has(c.category_id)} onClick={() => toggle('category', c.category_id)}
              className={followedCats.has(c.category_id) ? 'btn-primary' : 'btn-outline'}>
              {followedCats.has(c.category_id) ? '✓ ' : '+ '}{c.category_name}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Authors</h2>
        {f.data.authors.length === 0 ? (
          <EmptyState icon="✍️" title="You do not follow any authors" text="Open an author's page and press Follow." action={{ to: '/home', label: 'Find articles' }} />
        ) : (
          <ul className="card divide-y dark:divide-slate-700">
            {f.data.authors.map((a) => (
              <li key={a.id} className="flex items-center justify-between p-3">
                <Link to={`/authors/${a.id}`} className="font-medium hover:underline">{a.name} <span className="muted text-sm">@{a.username}</span></Link>
                <button className="btn-outline !py-1" onClick={() => toggle('author', a.id)}>Unfollow</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
