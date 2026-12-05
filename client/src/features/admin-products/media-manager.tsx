import { useRef, useState } from 'react';
import type { FormEvent, JSX } from 'react';
import { MEDIA_IMAGE_TYPES, MEDIA_MAX_BYTES } from '@ecommerce/shared';
import type { AdminMedia, AdminProductDetail } from '@ecommerce/shared';
import { ArrowLeft, ArrowRight, ImageUp, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiRequestError } from '@/lib/api-client';

import { deletePhoto, reorderPhotos, updatePhotoAlt, uploadPhoto } from './products-api';

const ACCEPT = MEDIA_IMAGE_TYPES.join(',');
const MAX_MB = MEDIA_MAX_BYTES / (1024 * 1024);

function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : 'The change could not be saved.';
}

/** Checked in the browser before uploading, so a wrong file fails fast; the server checks again. */
function checkFile(file: File): string | null {
  if (!MEDIA_IMAGE_TYPES.some((type) => type === file.type))
    return 'Choose a JPG, PNG or WebP photo.';
  if (file.size > MEDIA_MAX_BYTES) return `The photo is over ${MAX_MB} MB. Export a smaller one.`;
  return null;
}

type MediaManagerProps = {
  product: AdminProductDetail;
  onChanged: (product: AdminProductDetail) => void;
  onStale: () => void;
};

function UploadForm({ product, onChanged }: MediaManagerProps): JSX.Element {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function choose(next: File | null): void {
    setFile(next);
    setProblem(next ? checkFile(next) : null);
    if (next && alt.trim() === '') setAlt(product.name);
  }

  async function upload(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!file) {
      setProblem('Choose a photo first.');
      return;
    }
    const fileProblem = checkFile(file);
    if (fileProblem) {
      setProblem(fileProblem);
      return;
    }
    if (alt.trim() === '') {
      setProblem('Describe the photo for shoppers using screen readers.');
      return;
    }

    setUploading(true);
    try {
      onChanged(await uploadPhoto(product.id, file, alt.trim()));
      toast.success('Photo uploaded.');
      setFile(null);
      setAlt('');
      setProblem(null);
      if (fileInput.current) fileInput.current.value = '';
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void upload(event)}
      className="grid gap-3 rounded-lg border border-dashed p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="photo-file">Photo</Label>
        <Input
          ref={fileInput}
          id="photo-file"
          type="file"
          accept={ACCEPT}
          disabled={uploading}
          onChange={(event) => choose(event.target.files?.[0] ?? null)}
          aria-describedby="photo-file-hint"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="photo-alt">Description</Label>
        <Input
          id="photo-alt"
          value={alt}
          maxLength={200}
          disabled={uploading}
          onChange={(event) => setAlt(event.target.value)}
          placeholder="Gold ring with a single pearl, worn on the hand"
        />
      </div>
      <Button type="submit" disabled={uploading || file === null}>
        <ImageUp aria-hidden="true" />
        {uploading ? 'Uploading…' : 'Upload'}
      </Button>
      <p
        id="photo-file-hint"
        role={problem ? 'alert' : undefined}
        className={
          problem
            ? 'text-sm text-destructive sm:col-span-3'
            : 'text-xs text-muted-foreground sm:col-span-3'
        }
      >
        {problem ??
          `JPG, PNG or WebP, up to ${MAX_MB} MB. The first photo is the one on product cards.`}
      </p>
    </form>
  );
}

type PhotoCardProps = MediaManagerProps & {
  media: AdminMedia;
  index: number;
  count: number;
  busy: boolean;
  onMove: (from: number, to: number) => void;
};

function PhotoCard({
  product,
  media,
  index,
  count,
  busy,
  onMove,
  onChanged,
}: PhotoCardProps): JSX.Element {
  const [alt, setAlt] = useState(media.alt);
  const [saving, setSaving] = useState(false);
  const altId = `photo-alt-${media.id}`;

  async function saveAlt(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (alt.trim() === '') return;
    setSaving(true);
    try {
      onChanged(await updatePhotoAlt(product.id, media.id, alt.trim()));
      toast.success('Description saved.');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function remove(): Promise<void> {
    try {
      onChanged(await deletePhoto(product.id, media.id));
      toast.success('Photo deleted.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border bg-card">
      <div className="relative aspect-square bg-muted">
        <img src={media.url} alt={media.alt} className="size-full object-cover" loading="lazy" />
        {index === 0 ? (
          <span className="absolute top-2 left-2 rounded-full bg-velvet px-2 py-0.5 text-xs text-gold-soft">
            Card photo
          </span>
        ) : null}
        {media.inCloudinary ? null : (
          <span className="absolute top-2 right-2 rounded-full bg-background/90 px-2 py-0.5 text-xs text-muted-foreground">
            Local file
          </span>
        )}
      </div>
      <form onSubmit={(event) => void saveAlt(event)} className="flex flex-col gap-1.5 p-3">
        <Label htmlFor={altId} className="text-xs text-muted-foreground">
          Description
        </Label>
        <div className="flex gap-1.5">
          <Input
            id={altId}
            value={alt}
            maxLength={200}
            className="h-8 text-sm"
            onChange={(event) => setAlt(event.target.value)}
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={saving || alt.trim() === '' || alt.trim() === media.alt}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
      <div className="mt-auto flex items-center gap-1 border-t px-2 py-1.5">
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={busy || index === 0}
          onClick={() => onMove(index, index - 1)}
          aria-label="Move earlier"
          title="Move earlier"
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={busy || index === count - 1}
          onClick={() => onMove(index, index + 1)}
          aria-label="Move later"
          title="Move later"
        >
          <ArrowRight aria-hidden="true" />
        </Button>
        {index > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => onMove(index, 0)}
          >
            <Star aria-hidden="true" />
            Make card photo
          </Button>
        ) : null}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="ml-auto text-destructive hover:text-destructive"
              disabled={busy}
              aria-label="Delete photo"
              title="Delete photo"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
              <AlertDialogDescription>
                {media.inCloudinary
                  ? 'It is removed from the product and deleted from Cloudinary. This can’t be undone.'
                  : 'It is removed from the product.'}
                {index === 0 && count > 1 ? ' The next photo becomes the card photo.' : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep photo</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => void remove()}>
                Delete photo
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

/**
 * The product's photos in display order. The first one is the card photo; the arrow buttons
 * reorder from the keyboard as well as the mouse.
 */
export function MediaManager(props: MediaManagerProps): JSX.Element {
  const { product, onChanged, onStale } = props;
  const [reordering, setReordering] = useState(false);

  async function move(from: number, to: number): Promise<void> {
    const ids = product.media.map((media) => media.id);
    const [moved] = ids.splice(from, 1);
    if (moved === undefined) return;
    ids.splice(to, 0, moved);

    setReordering(true);
    try {
      onChanged(await reorderPhotos(product.id, ids));
    } catch (error) {
      toast.error(errorMessage(error));
      if (error instanceof ApiRequestError && error.status === 409) onStale();
    } finally {
      setReordering(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <UploadForm {...props} />
      {product.media.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No photos yet. Until it has one, the product shows a placeholder in the store.
        </p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {product.media.map((media, index) => (
            <PhotoCard
              key={`${media.id}-${media.alt}`}
              {...props}
              media={media}
              index={index}
              count={product.media.length}
              busy={reordering}
              onMove={(from, to) => void move(from, to)}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
