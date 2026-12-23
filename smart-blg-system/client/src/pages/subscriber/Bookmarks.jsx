import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostCard from '../../components/posts/PostCard';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { GridSkeleton } from '../../components/common/Skeleton';

export default function Bookmarks() {
  useDocumentTitle('Saved articles');
  const list = useApi(() => api.get('/posts/bookmarks'), []);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Saved articles</h1>
      {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading ? <GridSkeleton n={3} /> :
        list.data.length === 0 ? (
          <EmptyState icon="🔖" title="No saved articles" text="Press “Save” on an article to keep it here." action={{ to: '/home', label: 'Browse articles' }} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.data.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
        )}
    </div>
  );
}
