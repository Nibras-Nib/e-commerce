import { useState } from 'react';
import type { JSX } from 'react';
import type { ProductImage } from '@ecommerce/shared';

import { cn } from '@/lib/utils';

type ProductGalleryProps = {
  images: ProductImage[];
};

/** The main image with a row of thumbnails (a column beside it on large screens). */
export function ProductGallery({ images }: ProductGalleryProps): JSX.Element {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];
  const hasThumbnails = images.length > 1;

  return (
    <div className={cn('flex flex-col gap-3', hasThumbnails && 'lg:flex-row-reverse lg:gap-4')}>
      <div className="flex-1 overflow-hidden bg-muted">
        {active && (
          <img
            src={active.url}
            alt={active.alt}
            className="aspect-[4/5] w-full object-cover"
            decoding="async"
          />
        )}
      </div>

      {hasThumbnails && (
        <ul aria-label="Product images" className="flex gap-3 lg:w-20 lg:flex-col">
          {images.map((image, index) => {
            const isActive = index === activeIndex;
            return (
              <li key={`${image.url}-${index}`} className="w-20 lg:w-full">
                <button
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Show image ${index + 1} of ${images.length}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={cn(
                    'block w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/60',
                    isActive
                      ? 'ring-2 ring-gold-deep ring-offset-2 ring-offset-background'
                      : 'opacity-70 hover:opacity-100',
                  )}
                >
                  <img
                    src={image.url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/5] w-full object-cover"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
