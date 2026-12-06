package app.maevidoo.common.service;

import app.maevidoo.common.business.ForbiddenOriginException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Set;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.web.cors.CorsUtils;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Refuses (403 {@code forbidden_origin}) every write to the API sent by a page of another site: a browser
 * adds {@code Origin} to a POST, PUT, PATCH or DELETE, and when it is not the origin the request was sent to
 * (scheme, host and port of {@code Host}) the request comes from another page than the app's. The app itself
 * is the same origin: built and served together, or through the dev proxy, which keeps {@code Host}
 * ({@code changeOrigin: false}). A request without {@code Origin} (curl, the tests, an old browser's
 * same-origin request) is let through: no page of another site can send it. Reads are not checked: without
 * CORS headers a page of another site cannot read their answer. An interceptor rather than a filter, so that
 * the refusal goes through {@link ErrorHandler} like any other error; it runs before any controller.
 */
@Configuration
class OriginCheck implements WebMvcConfigurer, HandlerInterceptor {

    private static final String API_PATHS = "/api/**";
    private static final Set<String> WRITES = Set.of(HttpMethod.POST.name(), HttpMethod.PUT.name(),
            HttpMethod.PATCH.name(), HttpMethod.DELETE.name());

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns(API_PATHS);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // isCorsRequest: an Origin header that differs from the request's scheme, host or port ("null" included)
        if (WRITES.contains(request.getMethod()) && CorsUtils.isCorsRequest(request)) {
            throw new ForbiddenOriginException();
        }
        return true;
    }
}
