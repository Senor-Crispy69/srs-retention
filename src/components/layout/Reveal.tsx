import type { CSSProperties, ReactNode } from 'react';

export type RevealVariant = 'up' | 'down' | 'line' | 'scale' | 'fade';

interface RevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delay?: number;
  className?: string;
  as?: 'div' | 'span' | 'section' | 'article' | 'header' | 'footer' | 'p' | 'h1' | 'h2' | 'h3';
  style?: CSSProperties;
  role?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

export function Reveal({
  children,
  variant = 'up',
  delay = 0,
  className = '',
  as: Tag = 'div',
  style,
  role,
  'aria-hidden': ariaHidden,
}: RevealProps) {
  const mergedStyle = {
    ...style,
    '--reveal-delay': `${delay}ms`,
  } as CSSProperties;

  return (
    <Tag
      data-reveal={variant}
      data-reveal-state="pending"
      className={className}
      style={mergedStyle}
      role={role}
      aria-hidden={ariaHidden}
    >
      {children}
    </Tag>
  );
}

export function LineReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <span className={`line-mask ${className}`}>
      <span
        className="line-inner"
        data-reveal="line"
        data-reveal-state="pending"
        style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
      >
        {children}
      </span>
    </span>
  );
}
