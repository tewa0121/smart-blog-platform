import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/helpers';

// type: 'author' | 'category'
export default function FollowButton({ type, id, initial = false, label, name, onChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  const click = async () => {
    if (!user) return navigate('/login', { state: { from: { pathname: window.location.pathname } } });
    setBusy(true);
    try {
      const r = await api.post('/follows', { type, id });
      setFollowing(r.data.following);
      onChange?.(r.data.following);
      toast(r.data.following ? `You will see ${label || 'new posts'} in your feed` : 'Unfollowed', 'ok');
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button onClick={click} disabled={busy} aria-pressed={following}
      className={following ? 'btn-outline' : 'btn-primary'}>
      {following ? '✓ Following' : '+ Follow'}{name ? ` ${name}` : ''}
    </button>
  );
}
