import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#bbf7d0] bg-[#ecfdf5] text-[#14532d]',
        secondary: 'border-[#e4dfd3] bg-[#f4f1ea] text-[#3f3f46]',
        amber: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
        destructive: 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
        outline: 'border-[#d6d0c2] bg-white text-[#27272a]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
