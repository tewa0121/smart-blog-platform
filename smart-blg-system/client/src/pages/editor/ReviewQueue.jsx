import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostTable from '../../components/posts/PostTable';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';

export default function ReviewQueue() {
  useDocumentTitle('Review queue');
  const posts = useApi(() => api.get('/posts/manage/all'), []);
  const queue = (posts.data || []).filter((p) => ['Pending', 'Approved'].includes(p.status));

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Review Queue</h1>
      <p className="muted mb-4 text-sm">Pending posts need review. Approved posts are ready to be published.</p>
      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : posts.loading && !posts.data ? <Loader /> : (
        <PostTable posts={queue} showAuthor
          renderActions={(p) => <Link to={`/dashboard/review/${p.post_id}`} className="btn-primary !px-3 !py-1">Review</Link>} />
      )}
    </div>
  );
}
