import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog';

type ImageLightboxProps = {
  image: { name: string; src: string; detail: string } | null;
  onClose: () => void;
};

export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  return (
    <Dialog open={!!image} onOpenChange={open => !open && onClose()}>
      <DialogContent placement="fullscreen">
        <DialogTitle visuallyHidden>{image?.name}</DialogTitle>
        <DialogDescription visuallyHidden>{image?.detail}</DialogDescription>
        {image && (
          <figure className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-2 p-3">
            <figcaption className="truncate pr-10 text-ui font-medium">
              {image.name}
            </figcaption>
            <img
              src={image.src}
              alt={image.name}
              className="m-auto max-h-full max-w-full rounded-control object-contain"
            />
          </figure>
        )}
      </DialogContent>
    </Dialog>
  );
}
