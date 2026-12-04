import { DOCUMENT, Injectable, inject } from '@angular/core';
import { FieldErrorCode, LIMITS, PHOTO_UNREADABLE, fitWithin } from '../model/recipes.model';

/** Why a picture is refused before it is sent: the same field codes as the API, plus `unreadable`. */
export type ImageRefusal = typeof PHOTO_UNREADABLE | typeof FieldErrorCode.Format | typeof FieldErrorCode.TooLong;

/** A picture the browser decoded, whatever way it could. */
interface Decoded {
  readonly width: number;
  readonly height: number;
  readonly source: CanvasImageSource;
  release(): void;
}

/**
 * Prepares a picture chosen on the phone (camera or gallery) for sending: redrawn as a JPEG of at
 * most 1600 px on its longest side, quality 0.85, the camera's orientation applied — a phone photo of
 * 4 to 12 MB becomes a few hundred kB (docs/api-recipes.md § Photos of a recipe, "Front end").
 * The browser's own decoder and canvas do it: no library.
 */
@Injectable()
export class RecipeImages {
  private readonly document = inject(DOCUMENT);

  /** The JPEG to send, or why the picture is refused (not an image, undecodable, still over 5 MB). */
  async prepare(file: Blob): Promise<Blob | ImageRefusal> {
    // `accept="image/*"` is only a hint to the picker: a file of another kind is refused here.
    if (file.type !== '' && !file.type.startsWith('image/')) return FieldErrorCode.Format;
    const decoded = await this.decode(file);
    if (!decoded) return PHOTO_UNREADABLE;
    try {
      const size = fitWithin(decoded.width, decoded.height, LIMITS.photoSide);
      const canvas = this.document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) return PHOTO_UNREADABLE;
      // a JPEG has no transparency: a transparent PNG would turn black without a white ground
      context.fillStyle = '#fff';
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(decoded.source, 0, 0, size.width, size.height);
      const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', LIMITS.photoQuality));
      if (!jpeg) return PHOTO_UNREADABLE;
      return jpeg.size > LIMITS.photoBytes ? FieldErrorCode.TooLong : jpeg;
    } finally {
      decoded.release();
    }
  }

  /** Decodes with `createImageBitmap` (orientation from the file), else an `<img>`; null when neither can. */
  private async decode(file: Blob): Promise<Decoded | null> {
    const view = this.document.defaultView;
    if (view && typeof view.createImageBitmap === 'function') {
      try {
        const bitmap = await view.createImageBitmap(file, { imageOrientation: 'from-image' });
        return { width: bitmap.width, height: bitmap.height, source: bitmap, release: () => bitmap.close() };
      } catch {
        // some browsers decode with an <img> what createImageBitmap refuses: try that below
      }
    }
    return this.decodeWithImage(file);
  }

  private decodeWithImage(file: Blob): Promise<Decoded | null> {
    const url = URL.createObjectURL(file);
    const image = this.document.createElement('img');
    const release = () => URL.revokeObjectURL(url);
    return new Promise((done) => {
      // an <img> applies the orientation of the file by default (CSS image-orientation: from-image)
      image.onload = () =>
        image.naturalWidth > 0 ? done({ width: image.naturalWidth, height: image.naturalHeight, source: image, release }) : (release(), done(null));
      image.onerror = () => {
        release();
        done(null);
      };
      image.src = url;
    });
  }
}
