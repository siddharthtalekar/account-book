import React from 'react';

interface AvatarBadgeProps {
  avatar: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatar,
  color,
  size = 'md',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-sm'
      : size === 'lg'
        ? 'h-12 w-12 text-xl'
        : 'h-10 w-10 text-base';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium shadow-xs ${sizeClass}`}
      style={{
        backgroundColor: `${color}22`,
        border: `2px solid ${color}`,
      }}
      aria-hidden="true"
    >
      {avatar}
    </span>
  );
};
