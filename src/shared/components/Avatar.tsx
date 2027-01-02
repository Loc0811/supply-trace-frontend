import { useEffect, useState } from 'react';

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-9 text-xs',
  lg: 'size-10 text-sm',
  xl: 'size-20 text-xl',
} as const;

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}

export function avatarInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('vi') || 'U';
}

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => {
    setFailedSrc(null);
  }, [src]);
  const showImage = Boolean(src) && failedSrc !== src;
  return (
    <span
      aria-hidden={showImage ? undefined : true}
      className={[
        'inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary-container font-bold text-link',
        sizes[size],
        className,
      ].filter(Boolean).join(' ')}
    >
      {showImage ? (
        <img
          src={src ?? ''}
          alt={name}
          onError={() => setFailedSrc(src ?? null)}
          className="size-full object-cover"
        />
      ) : avatarInitials(name)}
    </span>
  );
}
