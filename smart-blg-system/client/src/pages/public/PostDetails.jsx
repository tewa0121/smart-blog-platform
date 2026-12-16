import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import Loader from '../../components/common/Loader';
import CommentForm from '../../components/comments/CommentForm';
import CommentList from '../../components/comments/CommentList';
import MarkdownContent from '../../components/posts/MarkdownContent';
import Seo from '../../components/common/Seo';
import PostCard from '../../components/posts/PostCard';
import { errMsg, formatDate, imgUrl } from '../../utils/helpers';

export default function PostDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [commentsOn, setCommentsOn] = useState(true);
  const [engagementError, setEngagementError] = useState('');
  const [commentsError, setCommentsError] = useState('');
  const [shareMessage, setShareMessage] = useState('');

  const loadComments = useCallback(
    () => api.get(`/comments/post/${id}`).then((r) => { setComments(r.data); setCommentsError(''); }).catch(() => setCommentsError('Comments could not be loaded. Please refresh the page.')),
    [id]
  );

  useEffect(() => {
    api.get(`/posts/${id}`).then((r) => { setPost(r.data); loadComments(); }).catch((e) => setError(errMsg(e)));
  }, [id, loadComments]);

  useEffect(() => {
    api.get('/settings').then((r) => setCommentsOn(r.data.comments_enabled)).catch(() => {});
  }, []);

  const shareArticle = async () => {
    setShareMessage('');
    try {
      if (navigator.share) await navigator.share({ title: post.title, url: window.location.href });
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage('Article link copied.');
      } else setShareMessage('Sharing is not available in this browser.');
    } catch (error) {
      if (error.name !== 'AbortError') setShareMessage('Could not share this article.');
    }
  };

  const toggleEngagement = async (kind) => {
    if (!user) return;
    setEngagementError('');
    try {
      const { data } = await api.post(`/posts/${post.post_id}/${kind}`);
      setPost((current) => ({
        ...current,
        ...(kind === 'like' ? { is_liked: data.liked, like_count: data.like_count } : { is_bookmarked: data.bookmarked }),
      }));
    } catch (err) {
      setEngagementError(err?.response?.data?.message || 'Could not update this action. Please try again.');
    }
  };

  if (error) return <p className="py-12 text-center text-red-600">{error}</p>;
  if (!post) return <Loader />;

  return (
    <article className="mx-auto max-w-3xl">
      <Seo title={post.title} description={post.content.slice(0, 160)} image={imgUrl(post.image)} type="article" />
      {post.image && <img src={imgUrl(post.image)} alt="" className="mb-6 max-h-96 w-full rounded-xl object-cover" />}
      <h1 className="text-3xl font-bold">{post.title}</h1>
      <p className="mt-2 text-sm text-gray-500">
        By {post.author_username ? <Link to={`/authors/${post.author_username}`} className="font-semibold text-indigo-600 hover:underline">{post.author}</Link> : <strong>{post.author}</strong>} • {formatDate(post.published_at || post.created_at)} {post.category_name && <>• <Link to={`/home?category=${post.category_id}`} className="text-indigo-600 hover:underline">{post.category_name}</Link></>} • {post.like_count || 0} likes
      </p>
      {post.status === 'Published' && <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => toggleEngagement('like')} disabled={!user} className={`btn-outline ${post.is_liked ? '!border-indigo-500 !text-indigo-600' : ''}`} title={!user ? 'Log in to like this article' : 'Like this article'}>♥ {post.is_liked ? 'Liked' : 'Like'}</button>
        <button type="button" onClick={() => toggleEngagement('bookmark')} disabled={!user} className={`btn-outline ${post.is_bookmarked ? '!border-indigo-500 !text-indigo-600' : ''}`} title={!user ? 'Log in to save this article' : 'Save this article'}>▣ {post.is_bookmarked ? 'Saved' : 'Save for later'}</button>
        <button type="button" onClick={shareArticle} className="btn-outline">↗ Share</button>
        {!user && <span className="text-xs text-gray-500"><Link to="/login" className="text-indigo-600 underline">Log in</Link> to like or save this article.</span>}
      </div>}
      {engagementError && <p role="alert" className="mt-2 text-sm text-red-600">{engagementError}</p>}
      {shareMessage && <p role="status" className="mt-2 text-xs text-gray-500">{shareMessage}</p>}
      <MarkdownContent content={post.content} className="mt-7 text-gray-800 dark:text-slate-200" />

      <hr className="my-8" />
      <h2 className="mb-4 text-xl font-semibold">Comments ({comments.length})</h2>

      {post.status === 'Published' && (
        !commentsOn ? (
          <p className="mb-4 rounded bg-yellow-50 p-2 text-sm text-yellow-800">
            Comments are turned off by the administrator.
          </p>
        ) : user ? (
          <CommentForm postId={post.post_id} onAdded={loadComments} />
        ) : (
          <p className="mb-4 text-sm text-gray-600">
            <Link to="/login" className="text-indigo-600 hover:underline">Login</Link> to comment.
          </p>
        )
      )}

      {commentsError && <p role="alert" className="mb-3 text-sm text-red-600">{commentsError}</p>}
      <CommentList comments={comments} onChanged={loadComments} />
      {post.related_posts?.length > 0 && (
        <section className="mt-12 border-t border-gray-200 pt-8 dark:border-slate-700">
          <h2 className="mb-4 text-xl font-bold">More to explore</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{post.related_posts.map((item) => <PostCard key={item.post_id} post={item} />)}</div>
        </section>
      )}
    </article>
  );
}