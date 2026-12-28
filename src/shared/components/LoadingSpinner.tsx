import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  fullScreen?: boolean;
  label?: string;
}

export function LoadingSpinner({ fullScreen = false, label }: LoadingSpinnerProps) {
  const wrapperClass = fullScreen
    ? 'flex flex-col items-center justify-center min-h-screen w-full gap-3 bg-surface'
    : 'flex flex-col items-center justify-center py-12 w-full gap-3';

  return (
    <div className={wrapperClass}>
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      {label && <p className="text-sm font-medium text-on-surface-variant">{label}</p>}
    </div>
  );
}
