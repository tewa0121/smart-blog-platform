import { Link } from 'react-router-dom';
import { imgUrl, postDate } from '../../utils/helpers';

const gradients = [
  'from-indigo-500 to-purple-500', 'from-sky-500 to-indigo-500', 'from-emerald-500 to-teal-500',
  'from-rose-500 to-orange-400', 'from-amber-500 to-pink-500',
];

export function Cover({ post, className = 'h-44' }) {
  if (post.image) return <img src={imgUrl(post.image)} alt="" loading="lazy" className={`${className} w-full object-cover`} />;
  const g = gradients[post.post_id % gradients.length];
  return (
    <div className={`${className} flex items-center justify-center bg-gradient-to-br ${g} px-6 text-center text-lg font-semibold text-white/90`} aria-hidden="true">
      <span className="line-clamp-3">{post.category_name || 'Smart Blog'}</span>
    </div>
  );
}

export default function PostCard({ post }) {
  return (
    <article className="card flex flex-col overflow-hidden transition hover:shadow-md">
      <Link to={`/posts/${post.post_id}`} tabIndex={-1} aria-hidden="true"><Cover post={post} /></Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2">
          {post.category_name && (
            <Link to={`/home?category=${post.category_id}`} className="chip hover:bg-indigo-100">{post.category_name}</Link>
          )}
          <span className="muted text-xs">{post.reading_time} min read</span>
        </div>
        <h3 className="mt-2 text-lg font-semibold leading-snug">
          <Link to={`/posts/${post.post_id}`} className="hover:text-indigo-600 dark:hover:text-indigo-300">{post.title}</Link>
        </h3>
        <p className="muted mt-1 line-clamp-3 flex-1 text-sm">{post.excerpt}</p>
        {post.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((t) => (
              <Link key={t.slug} to={`/home?tag=${t.slug}`} className="muted text-xs hover:text-indigo-600">#{t.tag_name}</Link>
            ))}
          </div>
        )}
        <p className="muted mt-3 flex flex-wrap items-center gap-x-2 text-xs">
          <Link to={`/authors/${post.user_id}`} className="font-medium text-gray-700 hover:underline dark:text-slate-200">{post.author}</Link>
          <span>• {postDate(post)}</span>
          <span className="ml-auto">♥ {post.like_count} · 💬 {post.comment_count}</span>
        </p>
      </div>
    </article>
  );
}
