import React, { useState, useEffect } from 'react';
import { getInitials } from '../services/auth';

interface EmployeeAvatarProps {
  name: string;
  avatarUrl?: string;
  sizeClass?: string;
  textSizeClass?: string;
  className?: string;
}

export const EmployeeAvatar: React.FC<EmployeeAvatarProps> = ({
  name,
  avatarUrl,
  sizeClass = 'w-10 h-10',
  textSizeClass = 'text-xs',
  className = '',
}) => {
  const cleanUrl = (avatarUrl || '').trim();
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setHasError(false);
  }, [cleanUrl]);

  const showFallback = !cleanUrl || hasError;
  const initials = getInitials(name || 'Staff');

  if (showFallback) {
    return (
      <div
        aria-label={name ? `${name} avatar` : 'Employee avatar'}
        className={`${sizeClass} rounded-full bg-gradient-to-br from-purple-100 to-indigo-100 text-[#5B32E5] font-bold flex items-center justify-center border border-purple-200/70 select-none shrink-0 ${textSizeClass} ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={cleanUrl}
      alt={name}
      onError={() => setHasError(true)}
      className={`${sizeClass} rounded-full object-cover shrink-0 ${className}`}
    />
  );
};
