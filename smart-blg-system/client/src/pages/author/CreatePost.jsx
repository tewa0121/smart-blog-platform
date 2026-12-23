import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostForm from '../../components/posts/PostForm';
import { useToast } from '../../context/ToastContext';

export default function CreatePost() {
  const { user } = useAuth();
  const title = user.role === 'Contributor' ? 'Submit a Post' : 'Create Post';
  useDocumentTitle(title);
  const navigate = useNavigate();
  const { toast } = useToast();

  const submit = async (formData) => {
    const { data } = await api.post('/posts', formData);
    toast(data.status === 'Published' ? 'Your post is live' : data.status === 'Pending' ? 'Sent for review' : 'Draft saved', 'ok');
    navigate(['Admin', 'Editor'].includes(user.role) ? '/dashboard/all-posts' : '/dashboard/my-posts');
  };

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{title}</h1>
      <PostForm onSubmit={submit} />
    </div>
  );
}
