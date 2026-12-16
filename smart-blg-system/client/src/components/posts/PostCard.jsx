import { Link } from 'react-router-dom';
import { formatDate, imgUrl } from '../../utils/helpers';

const plainText = (value = '') => value.replace(/!?(\[[^\]]*\])\([^)]*\)/g, '$1').replace(/[#>*_`~-]/g, '').replace(/\s+/g, ' ').trim();
const readingTime = (post) => Math.max(1, Math.ceil(((Number(post.content_length) || plainText(post.content).length) / 5) / 200));

export default function PostCard({ post }) {
  return (
    <article className="card overflow-hidden">
      {post.image ? (
        <img src={imgUrl(post.image)} alt={post.title} className="h-44 w-full object-cover" />
      ) : (
        <div className="flex h-44 items-center justify-center bg-indigo-50 text-4xl">📝</div>
      )}
      <div className="p-4">
        {post.category_name && (
          <Link to={`/home?category=${post.category_id}`} className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200">{post.category_name}</Link>
        )}
        <h3 className="mt-2 text-lg font-semibold">
          <Link to={`/posts/${post.post_id}`} className="hover:text-indigo-600">{post.title}</Link>
        </h3>
        <p className="mt-1 line-clamp-3 text-sm leading-6 text-gray-600 dark:text-slate-300">{plainText(post.content)}</p>
        <p className="mt-3 text-xs text-gray-500">
          By {post.author_username ? <Link to={`/authors/${post.author_username}`} className="font-medium text-indigo-600 hover:underline">{post.author}</Link> : post.author} • {formatDate(post.published_at || post.created_at)} • {readingTime(post)} min read • ♥ {post.like_count || 0} • 💬 {post.comment_count || 0}
        </p>
      </div>
    </article>
  );
}