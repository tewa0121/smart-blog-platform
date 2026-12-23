import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostForm from '../../components/posts/PostForm';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import { useToast } from '../../context/ToastContext';

export default function EditPost() {
  useDocumentTitle('Edit post');
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const post = useApi(() => api.get(`/posts/${id}`), [id]);

  const submit = async (formData) => {
    await api.put(`/posts/${id}`, formData);
    toast('Post saved', 'ok');
    navigate(['Admin', 'Editor'].includes(user.role) ? '/dashboard/all-posts' : '/dashboard/my-posts');
  };

  if (post.error) return <ErrorState message={post.error} onRetry={post.reload} />;
  if (!post.data) return <Loader />;
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Edit Post</h1>
      <PostForm initial={post.data} onSubmit={submit} />
    </div>
  );
}
