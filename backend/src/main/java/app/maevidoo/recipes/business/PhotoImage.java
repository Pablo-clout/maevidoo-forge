package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.PhotoFormat;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

/**
 * What the server does with the bytes of a photo, with the JDK's ImageIO only: recognise JPEG or PNG by
 * their content (never by a name or a declared type), check that the image decodes, and make the
 * thumbnail (a JPEG of at most {@value #THUMBNAIL_MAX_SIDE} px on its longest side, proportions kept,
 * never enlarged).
 */
final class PhotoImage {

    /** Longest side of a thumbnail, in pixels (HTTP contract). */
    static final int THUMBNAIL_MAX_SIDE = 320;
    /**
     * Largest image accepted, in pixels: a few bytes of PNG can announce a huge image ("decompression bomb").
     * 100 MP is above any phone camera; the app itself sends at most 1600 px.
     */
    static final long MAX_PIXELS = 100_000_000L;

    private static final float THUMBNAIL_QUALITY = 0.8f;
    /** Decode at about twice the thumbnail size, never the whole image: memory stays small whatever the size. */
    private static final int DECODE_SIDE = THUMBNAIL_MAX_SIDE * 2;
    private static final byte[] JPEG_START = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] PNG_START = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final String JPEG_NAME = "jpeg";
    private static final String PNG_NAME = "png";

    private PhotoImage() {
    }

    /** JPEG or PNG according to the first bytes; empty for anything else. */
    static Optional<PhotoFormat> detect(byte[] bytes) {
        if (startsWith(bytes, JPEG_START)) {
            return Optional.of(PhotoFormat.JPEG);
        }
        if (startsWith(bytes, PNG_START)) {
            return Optional.of(PhotoFormat.PNG);
        }
        return Optional.empty();
    }

    /**
     * The thumbnail of an image of this format, or empty when the image does not decode cleanly (broken,
     * truncated — the decoder's warnings count as failures — or larger than {@value #MAX_PIXELS} pixels).
     */
    static Optional<byte[]> thumbnail(byte[] bytes, PhotoFormat format) {
        return decodeReduced(bytes, format).map(PhotoImage::toThumbnail);
    }

    /**
     * Whether an image of this format decodes cleanly (same test as {@link #thumbnail}): a photo sent to be read
     * is refused with {@code format} as a photo to keep would be.
     */
    static boolean decodes(byte[] bytes, PhotoFormat format) {
        return decodeReduced(bytes, format).isPresent();
    }

    private static Optional<BufferedImage> decodeReduced(byte[] bytes, PhotoFormat format) {
        ImageReader reader = ImageIO.getImageReadersByFormatName(format == PhotoFormat.JPEG ? JPEG_NAME : PNG_NAME)
                .next();
        AtomicBoolean warned = new AtomicBoolean();
        reader.addIIOReadWarningListener((source, warning) -> warned.set(true));
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            reader.setInput(input, true, true);
            int width = reader.getWidth(0);
            int height = reader.getHeight(0);
            if (width <= 0 || height <= 0 || (long) width * height > MAX_PIXELS) {
                return Optional.empty();
            }
            int step = Math.max(1, Math.max(width, height) / DECODE_SIDE);
            ImageReadParam param = reader.getDefaultReadParam();
            param.setSourceSubsampling(step, step, 0, 0);
            BufferedImage image = reader.read(0, param);
            return warned.get() || image == null ? Optional.empty() : Optional.of(scaled(image, width, height));
        } catch (IOException | RuntimeException undecodable) {
            // Broken data makes ImageIO throw all sorts of exceptions: each one means "not a usable image".
            return Optional.empty();
        } finally {
            reader.dispose();
        }
    }

    /** Draws the decoded image at the thumbnail size, on white (a transparent PNG has no black background). */
    private static BufferedImage scaled(BufferedImage image, int width, int height) {
        double ratio = Math.min(1.0, (double) THUMBNAIL_MAX_SIDE / Math.max(width, height));
        int targetWidth = Math.max(1, (int) Math.round(width * ratio));
        int targetHeight = Math.max(1, (int) Math.round(height * ratio));
        BufferedImage target = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, targetWidth, targetHeight);
            graphics.drawImage(image, 0, 0, targetWidth, targetHeight, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    private static byte[] toThumbnail(BufferedImage image) {
        ImageWriter writer = ImageIO.getImageWritersByFormatName(JPEG_NAME).next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ImageOutputStream output = ImageIO.createImageOutputStream(bytes)) {
            writer.setOutput(output);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(THUMBNAIL_QUALITY);
            writer.write(null, new IIOImage(image, null, null), param);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not write a thumbnail in memory", e);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }

    private static boolean startsWith(byte[] bytes, byte[] start) {
        return bytes.length >= start.length && Arrays.equals(bytes, 0, start.length, start, 0, start.length);
    }
}
