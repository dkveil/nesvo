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
      <DialogContent size="xl" className="p-3 pt-12">
        <DialogTitle visuallyHidden>{image?.name}</DialogTitle>
        <DialogDescription visuallyHidden>{image?.detail}</DialogDescription>
        {image && (
          <img
            src={image.src}
            alt={image.name}
            className="max-h-[80vh] max-w-full rounded-control object-contain"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
