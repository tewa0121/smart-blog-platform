import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import CommentSection from '../../components/comments/CommentSection';
import MarkdownContent from '../../components/posts/MarkdownContent';
import PostActions from '../../components/posts/PostActions';
import FollowButton from '../../components/posts/FollowButton';
import PostCard from '../../components/posts/PostCard';
import { imgUrl, postDate, statusColor } from '../../utils/helpers';
import { initials } from '../../components/common/Avatar';

export default function PostDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const post = useApi(() => api.get(`/posts/${id}`), [id, user?.user_id]);
  const related = useApi(() => api.get(`/posts/${id}/related`), [id], { initial: [] });
  const [commentsOn, setCommentsOn] = useState(true);
  const [commentCount, setCommentCount] = useState(0);
  const [authorFollowing, setAuthorFollowing] = useState(false);
  const [catFollowing, setCatFollowing] = useState(false);
  const p = post.data;

  useDocumentTitle(p?.title, p?.excerpt);

  useEffect(() => { api.get('/settings').then((r) => setCommentsOn(r.data.comments_enabled)).catch(() => {}); }, []);

  // count a view once per page load of a published post
  useEffect(() => {
    if (p?.status === 'Published') api.post(`/posts/${p.post_id}/view`).catch(() => {});
  }, [p?.post_id, p?.status]);

  // find out whether the reader already follows this author / category
  useEffect(() => {
    if (!user || !p) return;
    api.get('/follows/mine').then((r) => {
      setAuthorFollowing(r.data.authors.some((a) => a.id === p.user_id));
      setCatFollowing(r.data.categories.some((c) => c.id === p.category_id));
    }).catch(() => {});
  }, [user, p?.user_id, p?.category_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onCount = useCallback((n) => setCommentCount(n), []);

  if (post.error) return <ErrorState message={post.error} onRetry={post.reload} />;
  if (!p) return <Loader />;

  return (
    <div className="mx-auto max-w-3xl">
      <article>
        {p.status !== 'Published' && (
          <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${statusColor[p.status]}`}>
            This post is <b>{p.status}</b> and only visible to its author and editors.
          </p>
        )}
        {p.image && <img src={imgUrl(p.image)} alt="" className="mb-6 max-h-[28rem] w-full rounded-xl object-cover" />}
        <div className="flex flex-wrap items-center gap-2">
          {p.category_name && <Link to={`/home?category=${p.category_id}`} className="chip hover:bg-indigo-100">{p.category_name}</Link>}
          <span className="muted text-sm">{p.reading_time} min read</span>
        </div>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{p.title}</h1>

        <div className="mt-4 flex items-center gap-3">
          <Link to={`/authors/${p.user_id}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white" aria-hidden="true" tabIndex={-1}>{initials(p.author)}</Link>
          <div className="text-sm">
            <Link to={`/authors/${p.user_id}`} className="font-medium hover:underline">{p.author}</Link>
            <p className="muted">{postDate(p)} · {p.views} views</p>
          </div>
        </div>

        <div className="mt-6 border-y py-3 dark:border-slate-700">
          {p.status === 'Published' && <PostActions key={p.post_id + String(user?.user_id)} post={p} commentCount={commentCount} />}
        </div>

        <MarkdownContent className="mt-8">{p.content}</MarkdownContent>

        {p.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {p.tags.map((t) => <Link key={t.slug} to={`/home?tag=${t.slug}`} className="chip hover:bg-indigo-100">#{t.tag_name}</Link>)}
          </div>
        )}
      </article>

      {/* About the author */}
      <section className="card mt-10 flex flex-wrap items-start gap-4 p-5" aria-label="About the author">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-lg font-semibold text-white" aria-hidden="true">{initials(p.author)}</span>
        <div className="min-w-0 flex-1">
          <p className="muted text-xs uppercase tracking-wide">Written by</p>
          <Link to={`/authors/${p.user_id}`} className="text-lg font-semibold hover:underline">{p.author}</Link>
          {p.author_bio && <p className="muted mt-1 text-sm">{p.author_bio}</p>}
        </div>
        {user?.user_id !== p.user_id && (
          <div className="flex flex-col gap-2">
            <FollowButton key={`a${authorFollowing}`} type="author" id={p.user_id} initial={authorFollowing} label={`posts by ${p.author}`} name="author" />
            {p.category_id && (
              <FollowButton key={`c${catFollowing}`} type="category" id={p.category_id} initial={catFollowing} label={p.category_name} name={p.category_name} />
            )}
          </div>
        )}
      </section>

      <CommentSection post={p} enabled={commentsOn} onCount={onCount} />

      {related.data.length > 0 && (
        <section className="mt-12" aria-labelledby="related-title">
          <h2 id="related-title" className="mb-4 text-xl font-semibold">Keep reading</h2>
          <div className="grid gap-6 sm:grid-cols-2">{related.data.map((r) => <PostCard key={r.post_id} post={r} />)}</div>
        </section>
      )}
    </div>
  );
}
