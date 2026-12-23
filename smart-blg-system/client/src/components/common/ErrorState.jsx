export default function ErrorState({ message, onRetry }) {
  return (
    <div className="card mx-auto max-w-md p-6 text-center" role="alert">
      <p className="text-3xl">⚠️</p>
      <p className="mt-2 font-medium">We could not load this</p>
      <p className="muted mt-1 text-sm">{message}</p>
      {onRetry && <button onClick={onRetry} className="btn-primary mt-4">Try again</button>}
    </div>
  );
}
