-- Add the bangles and combos categories (additive: existing rows are untouched).
ALTER TYPE "Category" ADD VALUE 'bangles' AFTER 'bracelets';
ALTER TYPE "Category" ADD VALUE 'combos';
