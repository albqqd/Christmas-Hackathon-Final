'use client';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
export function ShinyButton({className,children,...props}:ComponentProps<'button'>){return <button className={cn('primary shiny-button',className)} {...props}><span>{children}</span></button>}
