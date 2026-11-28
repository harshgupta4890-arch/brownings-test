import { motion, useReducedMotion } from 'motion/react';

interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden rounded-lg bg-[#EAE0D0] ${className}`}
    >
      {shouldReduceMotion ? (
        <motion.div
          className="absolute inset-0 bg-[#F7F2EA]"
          animate={{ opacity: [0.35, 0.7, 0.35] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      ) : (
        <motion.div
          className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#FAF7F2]/85 to-transparent"
          animate={{ x: ['-100%', '100%'] }}
          transition={{
            duration: 1.45,
            repeat: Infinity,
            ease: [0.16, 1, 0.3, 1],
          }}
        />
      )}
    </div>
  );
}

export function InlineShimmerBar({ className = '' }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className={`relative h-1 w-full overflow-hidden rounded-full bg-sand ${className}`}
    >
      <motion.div
        className="absolute inset-y-0 w-1/2 rounded-full bg-caramel"
        animate={shouldReduceMotion ? { opacity: [0.4, 1, 0.4] } : { x: ['-100%', '220%'] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

export function StorefrontCategorySkeleton() {
  return (
    <div className="flex items-center gap-2 overflow-hidden pb-2 mb-8" aria-label="Loading categories">
      {[108, 128, 134, 148, 138, 118].map((width, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2, delay: idx * 0.04 }}
          style={{ width }}
          className="shrink-0"
        >
          <SkeletonBlock className="h-9 w-full rounded-lg" />
        </motion.div>
      ))}
    </div>
  );
}

export function FeaturedSectionSkeleton() {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-3 gap-6"
      role="status"
      aria-label="Loading featured bestsellers"
    >
      {Array.from({ length: 3 }).map((_, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: idx * 0.06 }}
          className="rounded-xl border border-sand bg-beige/40 overflow-hidden flex flex-col"
        >
          <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
          <div className="p-5 space-y-3">
            <SkeletonBlock className="h-3 w-28" />
            <SkeletonBlock className="h-5 w-4/5" />
            <div className="flex items-center justify-between pt-2 border-t border-sand/60">
              <SkeletonBlock className="h-4 w-16" />
              <SkeletonBlock className="h-8 w-24 rounded-lg" />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export function ProductListSkeleton() {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7"
      role="status"
      aria-label="Loading bakery catalog"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: idx * 0.05 }}
          className="rounded-xl border border-sand bg-cream overflow-hidden flex flex-col justify-between"
        >
          <div>
            <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="h-3 w-14" />
                <SkeletonBlock className="h-3 w-10" />
              </div>
              <SkeletonBlock className="h-5 w-4/5" />
              <div className="space-y-1.5 pt-1">
                <SkeletonBlock className="h-3.5 w-full" />
                <SkeletonBlock className="h-3.5 w-2/3" />
              </div>
            </div>
          </div>

          <div className="px-5 pb-5 pt-3 border-t border-sand/60 flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <SkeletonBlock className="h-4 w-14" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
            <div className="flex items-center gap-1.5">
              <SkeletonBlock className="w-9 h-9 rounded-lg" />
              <SkeletonBlock className="w-9 h-9 rounded-lg" />
              <SkeletonBlock className="h-9 w-16 rounded-lg" />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export const StorefrontGridSkeleton = ProductListSkeleton;

export function TestimonialsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="Loading customer testimonials">
      {Array.from({ length: 3 }).map((_, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25, delay: idx * 0.06 }}
          className="rounded-xl border border-sand bg-cream p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-2">
            <SkeletonBlock className="h-3.5 w-full" />
            <SkeletonBlock className="h-3.5 w-11/12" />
            <SkeletonBlock className="h-3.5 w-3/4" />
          </div>
          <div className="pt-3 border-t border-sand/60 flex items-center justify-between">
            <div className="space-y-1.5">
              <SkeletonBlock className="h-3.5 w-28" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
            <SkeletonBlock className="h-4 w-10" />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export function CustomCakeSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
      role="status"
      aria-label="Loading cake configurator"
    >
      <div className="lg:col-span-5 rounded-2xl border border-sand bg-beige/50 p-6 space-y-6">
        <SkeletonBlock className="aspect-[4/3] w-full rounded-xl" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex justify-between">
              <SkeletonBlock className="h-3.5 w-24" />
              <SkeletonBlock className="h-3.5 w-32" />
            </div>
          ))}
          <div className="pt-3 border-t border-sand flex justify-between items-center">
            <SkeletonBlock className="h-4 w-28" />
            <SkeletonBlock className="h-7 w-20" />
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-7">
        <div className="space-y-3">
          <SkeletonBlock className="h-3.5 w-28" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-16 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <SkeletonBlock className="h-3.5 w-32" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-12 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <SkeletonBlock className="h-3.5 w-36" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-12 rounded-xl" />
            ))}
          </div>
        </div>
        <SkeletonBlock className="h-12 w-60 rounded-xl" />
      </div>
    </div>
  );
}

export function AccountDashboardSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-10"
      role="status"
      aria-label="Loading rewards wallet and orders"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-sand bg-beige/50 p-6 space-y-2.5">
          <SkeletonBlock className="h-3.5 w-32" />
          <SkeletonBlock className="h-9 w-28" />
          <SkeletonBlock className="h-3 w-40" />
        </div>
        <div className="rounded-xl border border-sand bg-beige/50 p-6 space-y-3 md:col-span-2">
          <SkeletonBlock className="h-4 w-48" />
          <SkeletonBlock className="h-7 w-36" />
          <SkeletonBlock className="h-3.5 w-3/4" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <SkeletonBlock className="h-7 w-36" />
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div key={idx} className="rounded-xl border border-sand bg-cream p-4 space-y-2.5">
                <div className="flex justify-between">
                  <SkeletonBlock className="h-4 w-28" />
                  <SkeletonBlock className="h-4 w-16" />
                </div>
                <SkeletonBlock className="h-3 w-40" />
                <SkeletonBlock className="h-3.5 w-2/3" />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 space-y-4">
          <SkeletonBlock className="h-7 w-36" />
          <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <SkeletonBlock className="h-3.5 w-3/4" />
                  <SkeletonBlock className="h-3 w-20" />
                </div>
                <SkeletonBlock className="h-4 w-10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function AdminAuthSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="max-w-lg mx-auto px-4 sm:px-6 py-16"
      role="status"
      aria-label="Checking administrator status"
    >
      <div className="rounded-2xl border border-sand bg-cream p-7 sm:p-9 space-y-5">
        <SkeletonBlock className="h-4 w-36" />
        <SkeletonBlock className="h-8 w-64" />
        <div className="space-y-1.5">
          <SkeletonBlock className="h-3.5 w-full" />
          <SkeletonBlock className="h-3.5 w-4/5" />
        </div>
        <div className="space-y-4 pt-2">
          <SkeletonBlock className="h-11 w-full rounded-lg" />
          <SkeletonBlock className="h-11 w-full rounded-lg" />
          <SkeletonBlock className="h-12 w-full rounded-lg" />
        </div>
      </div>
    </motion.div>
  );
}

export function AdminProductTableSkeleton() {
  return (
    <div
      className="rounded-xl border border-sand bg-cream overflow-hidden"
      role="status"
      aria-label="Loading admin product inventory table"
    >
      <div className="bg-beige/60 border-b border-sand px-3 py-3 grid grid-cols-4 gap-3">
        <SkeletonBlock className="h-3.5 w-24" />
        <SkeletonBlock className="h-3.5 w-12" />
        <SkeletonBlock className="h-3.5 w-12" />
        <SkeletonBlock className="h-3.5 w-14 ml-auto" />
      </div>
      <div className="divide-y divide-sand/70">
        {Array.from({ length: 5 }).map((_, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, delay: idx * 0.04 }}
            className="p-3.5 flex items-center justify-between gap-4"
          >
            <div className="space-y-1.5 flex-1">
              <SkeletonBlock className="h-4 w-44" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
            <SkeletonBlock className="h-4 w-14" />
            <SkeletonBlock className="h-8 w-20 rounded" />
            <SkeletonBlock className="h-8 w-14 rounded-lg" />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function AdminOverviewSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-8"
      role="status"
      aria-label="Loading admin command desk"
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-sand bg-beige/40 p-4 space-y-2">
            <SkeletonBlock className="h-3.5 w-24" />
            <SkeletonBlock className="h-7 w-20" />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 overflow-hidden pb-2">
        {[172, 194, 180, 176].map((width, idx) => (
          <div key={idx} style={{ width }} className="shrink-0">
            <SkeletonBlock className="h-9 w-full rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <SkeletonBlock className="h-7 w-48" />
          <AdminProductTableSkeleton />
        </div>
        <div className="lg:col-span-5 space-y-4">
          <SkeletonBlock className="h-7 w-36" />
          <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <SkeletonBlock className="h-4 w-24" />
                  <SkeletonBlock className="h-3 w-36" />
                </div>
                <SkeletonBlock className="h-4 w-14" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function HomePageCatalogSkeleton() {
  return (
    <div className="space-y-12" role="status" aria-label="Loading Brownings storefront">
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-6 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <SkeletonBlock className="h-3.5 w-64" />
            <div className="space-y-2.5">
              <SkeletonBlock className="h-11 w-full" />
              <SkeletonBlock className="h-11 w-4/5" />
            </div>
            <div className="space-y-2">
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-5/6" />
            </div>
            <div className="flex gap-4 pt-1">
              <SkeletonBlock className="h-12 w-48 rounded-lg" />
              <SkeletonBlock className="h-12 w-44 rounded-lg" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <SkeletonBlock className="h-72 sm:h-96 lg:h-full min-h-[380px] rounded-2xl" />
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 border-t border-sand space-y-8">
        <SkeletonBlock className="h-8 w-56" />
        <FeaturedSectionSkeleton />
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 border-t border-sand">
        <StorefrontCategorySkeleton />
        <ProductListSkeleton />
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 border-t border-sand">
        <TestimonialsSkeleton />
      </section>
    </div>
  );
}

