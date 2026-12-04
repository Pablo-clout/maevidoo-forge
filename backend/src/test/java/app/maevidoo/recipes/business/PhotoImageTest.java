package app.maevidoo.recipes.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.recipes.api.PhotoFormat;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.CRC32;
import java.util.zip.DeflaterOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** AC-1, AC-2: recognising a JPEG or PNG by its content, refusing what does not decode, the thumbnail. */
public class PhotoImageTest {

    /** An image of this size in this ImageIO format ({@code jpg}, {@code png}, {@code gif}), with some drawing. */
    public static byte[] image(String format, int width, int height) {
        int type = format.equals("png") ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
        BufferedImage image = new BufferedImage(width, height, type);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(Color.ORANGE);
        graphics.fillRect(0, 0, width, height);
        graphics.setColor(Color.BLUE);
        graphics.fillOval(0, 0, Math.max(1, width / 2), Math.max(1, height / 2));
        graphics.dispose();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try {
            assertThat(ImageIO.write(image, format, bytes)).as("writer for " + format).isTrue();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        return bytes.toByteArray();
    }

    /** Width and height of an image, decoded with ImageIO. */
    public static int[] size(byte[] bytes) throws IOException {
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(bytes));
        assertThat(image).as("decodable image").isNotNull();
        return new int[] {image.getWidth(), image.getHeight()};
    }

    @Test
    void detectsJpegAndPngByTheirContent() {
        assertThat(PhotoImage.detect(image("jpg", 10, 10))).contains(PhotoFormat.JPEG);
        assertThat(PhotoImage.detect(image("png", 10, 10))).contains(PhotoFormat.PNG);
        assertThat(PhotoImage.detect(image("gif", 10, 10))).isEmpty();
        assertThat(PhotoImage.detect("not an image".getBytes(StandardCharsets.UTF_8))).isEmpty();
        assertThat(PhotoImage.detect(new byte[] {(byte) 0xFF, (byte) 0xD8})).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"jpg, 1600, 900, 320, 180", "jpg, 900, 1600, 180, 320", "png, 1000, 1000, 320, 320",
            "jpg, 100, 50, 100, 50", "jpg, 321, 1, 320, 1", "jpg, 4000, 3000, 320, 240"})
    void thumbnailIsAJpegOfAtMost320PxKeepingProportions(String format, int width, int height, int thumbWidth,
                                                         int thumbHeight) throws IOException {
        byte[] bytes = image(format, width, height);
        byte[] thumbnail = PhotoImage.thumbnail(bytes, PhotoImage.detect(bytes).orElseThrow()).orElseThrow();
        assertThat(PhotoImage.detect(thumbnail)).contains(PhotoFormat.JPEG);
        assertThat(size(thumbnail)).containsExactly(thumbWidth, thumbHeight);
    }

    @Test
    void transparentPngGetsAWhiteBackground() throws IOException {
        BufferedImage transparent = new BufferedImage(20, 20, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(transparent, "png", bytes);
        byte[] thumbnail = PhotoImage.thumbnail(bytes.toByteArray(), PhotoFormat.PNG).orElseThrow();
        int rgb = ImageIO.read(new ByteArrayInputStream(thumbnail)).getRGB(10, 10) & 0xFFFFFF;
        assertThat(rgb >> 16 & 0xFF).isGreaterThan(240);
        assertThat(rgb & 0xFF).isGreaterThan(240);
    }

    @Test
    void refusesWhatDoesNotDecode() {
        byte[] jpeg = image("jpg", 400, 300);
        byte[] garbage = new byte[2000];
        Arrays.fill(garbage, (byte) 7);
        System.arraycopy(jpeg, 0, garbage, 0, 3);
        assertThat(PhotoImage.thumbnail(garbage, PhotoFormat.JPEG)).as("JPEG start then garbage").isEmpty();
        assertThat(PhotoImage.thumbnail(Arrays.copyOf(jpeg, jpeg.length / 2), PhotoFormat.JPEG))
                .as("JPEG cut in half").isEmpty();
        byte[] png = image("png", 400, 300);
        assertThat(PhotoImage.thumbnail(Arrays.copyOf(png, png.length / 2), PhotoFormat.PNG))
                .as("PNG cut in half").isEmpty();
        assertThat(PhotoImage.thumbnail(png, PhotoFormat.JPEG)).as("PNG read as a JPEG").isEmpty();
    }

    @Test
    void refusesAnImageOfMoreThanTheMaximumOfPixels() throws IOException {
        // A real, decodable grey PNG of 100 000 100 pixels: a few hundred kB, 100 MB once decoded.
        byte[] tooLarge = greyPng(10_001, 10_000);
        assertThat(tooLarge.length).isLessThan(PhotoService.MAX_BYTES);
        assertThat(PhotoImage.thumbnail(tooLarge, PhotoFormat.PNG)).isEmpty();
        assertThat(PhotoImage.thumbnail(greyPng(2_000, 1_000), PhotoFormat.PNG)).isPresent();
    }

    /** A valid PNG, 8-bit grey, all black, written row by row (never held decoded in memory). */
    private static byte[] greyPng(int width, int height) throws IOException {
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        png.write(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'});
        chunk(png, "IHDR", ByteBuffer.allocate(13).putInt(width).putInt(height)
                .put(new byte[] {8, 0, 0, 0, 0}).array());
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        try (DeflaterOutputStream deflate = new DeflaterOutputStream(data)) {
            byte[] row = new byte[width + 1]; // filter byte 0, then the pixels
            for (int y = 0; y < height; y++) {
                deflate.write(row);
            }
        }
        chunk(png, "IDAT", data.toByteArray());
        chunk(png, "IEND", new byte[0]);
        return png.toByteArray();
    }

    private static void chunk(ByteArrayOutputStream png, String type, byte[] data) throws IOException {
        byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
        CRC32 crc = new CRC32();
        crc.update(typeBytes);
        crc.update(data);
        png.write(ByteBuffer.allocate(4).putInt(data.length).array());
        png.write(typeBytes);
        png.write(data);
        png.write(ByteBuffer.allocate(4).putInt((int) crc.getValue()).array());
    }
}
