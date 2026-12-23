import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/helpers';

// Like, bookmark and share buttons for an article.
export default function PostActions({ post, commentCount }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.like_count);
  const [saved, setSaved] = useState(post.bookmarked);

  const need = () => {
    toast('Please log in first', 'info');
    navigate('/login', { state: { from: { pathname: window.location.pathname } } });
  };

  const toggle = async (kind) => {
    if (!user) return need();
    try {
      const r = await api.post(`/posts/${post.post_id}/${kind}`);
      if (kind === 'like') { setLiked(r.data.active); setLikes(r.data.like_count); }
      else { setSaved(r.data.active); toast(r.data.active ? 'Saved to your bookmarks' : 'Removed from bookmarks', 'ok'); }
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const url = window.location.href;
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: post.title, url }); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard?.writeText(url);
      toast('Link copied', 'ok');
    }
  };
  const enc = encodeURIComponent;
  const btn = 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition hover:bg-gray-100 dark:border-slate-600 dark:hover:bg-slate-700';

  return (
    <div className="no-print flex flex-wrap items-center gap-2" role="group" aria-label="Article actions">
      <button onClick={() => toggle('like')} aria-pressed={liked} className={`${btn} ${liked ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300' : ''}`}>
        {liked ? '♥' : '♡'} {likes}
      </button>
      <a href="#comments" className={btn}>💬 {commentCount}</a>
      <button onClick={() => toggle('bookmark')} aria-pressed={saved} className={`${btn} ${saved ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:text-indigo-200' : ''}`}>
        {saved ? '🔖 Saved' : '🔖 Save'}
      </button>
      <span className="ml-auto flex items-center gap-2">
        <button onClick={share} className={btn}>↗ Share</button>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?text=${enc(post.title)}&url=${enc(url)}`}>X</a>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`}>Facebook</a>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${enc(url)}&text=${enc(post.title)}`}>Telegram</a>
      </span>
    </div>
  );
}
