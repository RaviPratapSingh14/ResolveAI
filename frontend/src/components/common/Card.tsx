import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { motionItemVariants } from '../../utils/motion';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
  glass?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  className,
  hoverEffect = false,
  glass = false,
  children,
  ...props
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      whileHover={hoverEffect && !shouldReduceMotion ? { y: -2, transition: { duration: 0.2 } } : undefined}
      variants={motionItemVariants}
      initial={shouldReduceMotion ? false : 'hidden'}
      whileInView={shouldReduceMotion ? undefined : 'visible'}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.26, ease: 'easeOut' }}
      className={cn(
        'rounded-xl border transition-all duration-200',
        glass
          ? 'bg-white border-slate-200 shadow-sm'
          : 'bg-white border-slate-200 shadow-[0_1px_2px_rgba(24,39,75,.035),0_8px_24px_rgba(24,39,75,.035)]',
        hoverEffect && 'hover:border-slate-300 hover:shadow-md',
        className
      )}
      {...(props as any)}
    >
      {children}
    </motion.div>
  );
};
