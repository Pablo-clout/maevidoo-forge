package app.maevidoo.recipes.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;

/**
 * A simulated Ollama on a raw socket, for what the JDK's HTTP server cannot show: whether the reader closed its
 * connection. It reads one request, then either answers {@code answer} after {@code delay}, or (no answer) waits
 * until the reader closes the connection, as Ollama does before it stops generating.
 */
final class SlowOllama implements AutoCloseable {

    private final ServerSocket server;
    private final Thread thread;
    private volatile String answer;
    private volatile Duration delay;
    /** The whole request has been read: the reading is under way. */
    volatile CountDownLatch received = new CountDownLatch(1);
    /** The reader closed the connection before any answer. */
    volatile CountDownLatch closed = new CountDownLatch(1);

    private SlowOllama(String answer, Duration delay) throws IOException {
        this.server = new ServerSocket(0, 5, InetAddress.getLoopbackAddress());
        this.answer = answer;
        this.delay = delay;
        this.thread = Thread.ofPlatform().daemon().start(this::serveEach);
    }

    /** What the next requests get (the server serves one request at a time, on any number of connections). */
    void next(String chat, Duration after) {
        answer = chat;
        delay = after;
        received = new CountDownLatch(1);
        closed = new CountDownLatch(1);
    }

    private void serveEach() {
        while (!server.isClosed()) {
            serve();
        }
    }

    /** Never answers: waits for the reader to give up. */
    static SlowOllama silent() throws IOException {
        return new SlowOllama(null, Duration.ZERO);
    }

    /** Answers {@code chat} (a whole {@code /api/chat} body) with 200 after {@code delay}. */
    static SlowOllama answering(String chat, Duration delay) throws IOException {
        return new SlowOllama(chat, delay);
    }

    String url() {
        return "http://127.0.0.1:" + server.getLocalPort();
    }

    private void serve() {
        try (Socket socket = server.accept()) {
            CountDownLatch received = this.received;
            CountDownLatch closed = this.closed;
            String answer = this.answer;
            Duration delay = this.delay;
            InputStream in = socket.getInputStream();
            int length = contentLength(headers(in));
            in.readNBytes(length);
            received.countDown();
            if (answer == null) {
                if (in.read() == -1) {
                    closed.countDown();
                }
                return;
            }
            Thread.sleep(delay);
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            OutputStream out = socket.getOutputStream();
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: " + body.length
                    + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(body);
            out.flush();
        } catch (IOException e) {
            // a reset by the reader is a close too (or the server itself was closed)
            this.closed.countDown();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String headers(InputStream in) throws IOException {
        ByteArrayOutputStream head = new ByteArrayOutputStream();
        int matched = 0;
        byte[] end = {'\r', '\n', '\r', '\n'};
        int b;
        while (matched < end.length && (b = in.read()) != -1) {
            head.write(b);
            matched = b == end[matched] ? matched + 1 : (b == end[0] ? 1 : 0);
        }
        return head.toString(StandardCharsets.US_ASCII);
    }

    private static int contentLength(String headers) {
        for (String line : headers.split("\r\n")) {
            if (line.toLowerCase(Locale.ROOT).startsWith("content-length:")) {
                return Integer.parseInt(line.substring(line.indexOf(':') + 1).strip());
            }
        }
        return 0;
    }

    @Override
    public void close() throws IOException {
        server.close();
        thread.interrupt();
    }
}
