import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** tailwind-merge has to know our type styles, or it treats `text-body` and `text-ink` as rivals. */
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display',
            'hero',
            'title',
            'sheet-title',
            'heading',
            'body',
            'field',
            'amount',
            'button',
            'toast',
            'label',
            'sub',
            'small',
            'tab',
            'mono-lg',
            'mono',
            'mono-sm',
          ],
        },
      ],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
