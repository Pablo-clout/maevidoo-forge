package app.maevidoo.recipes.service;

import app.maevidoo.recipes.api.RecipeReading;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.ServletRequest;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.async.DeferredResult;

/**
 * Runs a reading of a photo off the request thread and stops it when the cook goes away (« Annuler », leaving
 * the screen, closing the tab): the reader's thread is interrupted, which closes its connection to Ollama
 * (Ollama stops generating when its client closes) or to the Anthropic API.
 * <p>
 * A servlet container does not watch a connection while the application waits, so the connection is probed every
 * {@link #PROBE}: once the request is asynchronous, a (no-op) {@link ReadListener} turns its input non-blocking,
 * and {@link ServletInputStream#available()} then tries to read the socket without waiting. The photo was read
 * whole before, so a live connection has nothing more to say (0); a connection the client closed reports its end
 * (more than 0, or an {@link IOException}): the reading is cancelled. Nothing is written to the client, and no
 * probe runs once the answer is given (the container reuses the request afterwards).
 */
@Component
class ReadingRunner implements AutoCloseable {

    private static final Logger LOG = LoggerFactory.getLogger(ReadingRunner.class);

    /** How often the connection is probed (a non-blocking read of a socket: cheap). */
    static final Duration PROBE = Duration.ofSeconds(1);
    /**
     * A last bound on the request, past every reader's own timeout (Ollama 120 s, Claude 90 s by default): each
     * reader stops itself, this only frees the request if one did not.
     */
    static final Duration BACKSTOP = Duration.ofMinutes(5);

    /** One cheap thread per reading: it spends its life waiting on the network. */
    private final ExecutorService readings = Executors.newVirtualThreadPerTaskExecutor();
    private final ScheduledExecutorService probes = Executors.newSingleThreadScheduledExecutor(
            Thread.ofPlatform().daemon().name("reading-probe").factory());

    /**
     * Starts {@code reading} and returns its result to come: the draft, or the exception it threw (answered by
     * the error handler as any other). When the client goes away the reading is interrupted.
     *
     * @param request the request, whose connection is probed while the reading runs
     */
    DeferredResult<RecipeReading> run(Supplier<RecipeReading> reading, ServletRequest request) {
        DeferredResult<RecipeReading> result = new DeferredResult<>(BACKSTOP.toMillis(), RecipeReadingPrompt::failed);
        Run run = new Run(result, request);
        result.onError(error -> run.abandon());
        result.onTimeout(run::abandon);
        result.onCompletion(run::stop);
        run.start(readings.submit(() -> run.finish(outcome(reading))),
                probes.scheduleWithFixedDelay(run::probe, PROBE.toMillis(), PROBE.toMillis(), TimeUnit.MILLISECONDS));
        return result;
    }

    private static Object outcome(Supplier<RecipeReading> reading) {
        try {
            return reading.get();
        } catch (RuntimeException e) {
            return e;
        }
    }

    @Override
    public void close() {
        probes.shutdownNow();
        readings.shutdownNow();
    }

    /** One reading under way: its task, its probe, and whether its answer was given. */
    private static final class Run {

        private final DeferredResult<RecipeReading> result;
        private final ServletRequest request;
        private Future<?> task;
        private ScheduledFuture<?> probe;
        /** Once true, the request is never touched again. */
        private boolean done;
        private ServletInputStream input;

        Run(DeferredResult<RecipeReading> result, ServletRequest request) {
            this.result = result;
            this.request = request;
        }

        synchronized void start(Future<?> reading, ScheduledFuture<?> probing) {
            task = reading;
            probe = probing;
            if (done) {
                probing.cancel(false);
            }
        }

        /** Gives the answer; no probe runs from then on. */
        synchronized void finish(Object outcome) {
            stop();
            if (outcome instanceof Throwable failure) {
                result.setErrorResult(failure);
            } else {
                result.setResult((RecipeReading) outcome);
            }
        }

        synchronized void probe() {
            if (done || !request.isAsyncStarted()) {
                return;
            }
            boolean gone;
            try {
                if (input == null) {
                    input = request.getInputStream();
                    input.setReadListener(NO_OP);
                }
                gone = input.available() > 0;
            } catch (IOException e) {
                gone = true;
            } catch (RuntimeException e) {
                // a request without non-blocking input (a test's mock request): nothing to probe
                stop();
                return;
            }
            if (gone) {
                abandon();
            }
        }

        /** The answer will not be read: stop probing and interrupt the reading (it closes its connection). */
        synchronized void abandon() {
            stop();
            if (task != null && task.cancel(true)) {
                LOG.info("Reading a photo stopped: the client went away");
            }
        }

        synchronized void stop() {
            done = true;
            if (probe != null) {
                probe.cancel(false);
            }
        }
    }

    /** The input is not read again: the listener only makes {@code available()} look at the socket. */
    private static final ReadListener NO_OP = new ReadListener() {
        @Override
        public void onDataAvailable() {
            // nothing more is expected from the client
        }

        @Override
        public void onAllDataRead() {
            // the photo was read whole before the reading started
        }

        @Override
        public void onError(Throwable failure) {
            // the async request reports it too (DeferredResult#onError)
        }
    };
}
