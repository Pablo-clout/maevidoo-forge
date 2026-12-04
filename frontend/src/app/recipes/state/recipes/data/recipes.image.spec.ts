import { TestBed } from '@angular/core/testing';
import { RecipeImages } from './recipes.image';

/** jsdom has no image decoder nor canvas drawing: both are stood in for, and what they were asked is kept. */
function standIns(options: { width?: number; height?: number; decodes?: boolean; jpegBytes?: number | null } = {}) {
  const { width = 4000, height = 3000, decodes = true, jpegBytes = 300_000 } = options;
  const closed = vi.fn();
  // the arguments it was given are read from `decode.mock.calls`
  const decode = vi.fn<(file: Blob, options?: ImageBitmapOptions) => Promise<ImageBitmap>>(async () => {
    if (!decodes) throw new DOMException('undecodable', 'InvalidStateError');
    return { width, height, close: closed } as unknown as ImageBitmap;
  });
  vi.stubGlobal('createImageBitmap', decode);
  const drawn = vi.fn();
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: drawn } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  const encoded: { canvas: HTMLCanvasElement; type?: string; quality?: unknown }[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done, type, quality) {
    encoded.push({ canvas: this, type, quality });
    done(jpegBytes === null ? null : new Blob([new Uint8Array(jpegBytes)], { type: 'image/jpeg' }));
  });
  return { decode, drawn, encoded, closed };
}

describe('RecipeImages (redraw before sending)', () => {
  let images: RecipeImages;
  const photo = new Blob(['x'], { type: 'image/jpeg' });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RecipeImages] });
    images = TestBed.inject(RecipeImages);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redraws a phone photo as a JPEG of 1600 px on its longest side, quality 0.85, orientation from the file', async () => {
    const { decode, drawn, encoded, closed } = standIns({ width: 3000, height: 4000 });
    const result = await images.prepare(photo);
    expect(result).toBeInstanceOf(Blob);
    expect((result as Blob).type).toBe('image/jpeg');
    expect(decode.mock.calls[0][1]).toEqual({ imageOrientation: 'from-image' });
    expect(encoded).toHaveLength(1);
    expect(encoded[0].type).toBe('image/jpeg');
    expect(encoded[0].quality).toBe(0.85);
    expect([encoded[0].canvas.width, encoded[0].canvas.height]).toEqual([1200, 1600]);
    expect(drawn.mock.calls[0].slice(1)).toEqual([0, 0, 1200, 1600]);
    expect(closed).toHaveBeenCalled();
  });

  it('a small picture is not enlarged', async () => {
    const { encoded } = standIns({ width: 640, height: 480 });
    await images.prepare(photo);
    expect([encoded[0].canvas.width, encoded[0].canvas.height]).toEqual([640, 480]);
  });

  it('refuses a file that is not an image without decoding it: "format"', async () => {
    const { decode } = standIns();
    expect(await images.prepare(new Blob(['%PDF'], { type: 'application/pdf' }))).toBe('format');
    expect(decode).not.toHaveBeenCalled();
  });

  it('a picture neither createImageBitmap nor an <img> can decode: "unreadable"', async () => {
    standIns({ decodes: false });
    // jsdom never loads an <img>: its error comes as it would for a broken file
    const src = vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
      queueMicrotask(() => this.onerror?.(new Event('error')));
    });
    expect(await images.prepare(photo)).toBe('unreadable');
    expect(src).toHaveBeenCalled();
  });

  it('a canvas that gives no JPEG: "unreadable"; still over 5 MB once redrawn: "too_long"', async () => {
    standIns({ jpegBytes: null });
    expect(await images.prepare(photo)).toBe('unreadable');
    vi.restoreAllMocks();
    standIns({ jpegBytes: 5_242_881 });
    expect(await images.prepare(photo)).toBe('too_long');
  });
});
