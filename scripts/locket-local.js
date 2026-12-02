/* Locket Personal Local v1.2.0. Only calls the owner's fixed private-LAN processor. */
(function () {
    "use strict";
    var done = $done;
    var finished = false;
    var watchdog = null;
    var route = /^https:\/\/(?:api\.locketcamera\.com|us-central1-locket-4252a\.cloudfunctions\.net)\/generateFilteredImage\/?(?:\?[^#\s]*)?$/;
    var presets = ["local_ai_watercolor", "local_ai_ink", "local_pb_strip4", "local_pb_grid4"];

    function finish(value) {
        if (finished) return;
        finished = true;
        if (watchdog !== null) clearTimeout(watchdog);
        done(value);
    }

    function error(status, code) {
        finish({ response: {
            status: status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
            body: JSON.stringify({ error: { status: "UNAVAILABLE", message: code } })
        } });
    }

    function object(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function select(containers, keys) {
        var values = [];
        containers.forEach(function (container) {
            if (!object(container)) return;
            keys.forEach(function (key) {
                if (Object.prototype.hasOwnProperty.call(container, key)) values.push(container[key]);
            });
        });
        // Ambiguous aliases are rejected rather than selecting an unintended photo/preset.
        if (values.length === 0) return undefined;
        if (values.length !== 1) throw new Error("Ambiguous input");
        return values[0];
    }

    function imageUrl(value) {
        return typeof value === "string" && value.length <= 4096 && !/\s/.test(value) &&
            /^https:\/\/(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com|cdn\.locketcamera\.com)(?::443)?\/[^#\s]+$/.test(value);
    }

    try {
        if (typeof $request === "undefined" || !$request || typeof $request.url !== "string" ||
                /\s/.test($request.url) || !route.test($request.url)) return finish({});
        // Matched image requests NEVER fall through to cloud AI on local failures.
        if (typeof $response !== "undefined" && $response) return error(503, "local_hook_misconfigured");
        if ($request.method !== "POST") return error(405, "local_post_required");
        var token = typeof $argument === "string" ? $argument : "";
        if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return error(503, "local_token_not_configured");
        if (typeof $httpClient === "undefined" || typeof $httpClient.post !== "function") {
            return error(503, "local_http_client_unavailable");
        }
        var body = $request.body;
        if (typeof body !== "string" || body.length > 65536) return error(400, "local_invalid_request");
        var data = JSON.parse(body);
        if (!object(data)) return error(400, "local_invalid_request");
        var containers = [data, data.data];
        var preset = select(containers, ["presetId", "filterId", "filter_id"]);
        if (preset === undefined) preset = select(containers, ["prompt"]);
        if (presets.indexOf(preset) === -1) return error(400, "local_unsupported_preset");
        var source = select(containers, ["imageUrl", "image_url", "inputUrl", "input_url", "url",
            "downloadUrl", "download_url", "imageUrls", "image_urls", "inputUrls", "input_urls"]);
        var sources = Array.isArray(source) ? source : [source];
        var composing = preset.indexOf("local_pb_") === 0;
        if (sources.length !== (composing ? 4 : 1) || !sources.every(imageUrl)) {
            return error(400, "local_image_count_or_source_invalid");
        }
        var payload = { presetId: preset };
        if (composing) payload.imageUrls = sources;
        else payload.imageUrl = sources[0];
        watchdog = setTimeout(function () { error(504, "local_processor_timeout"); }, 55000);
        $httpClient.post({
            url: "https://locket-local.test:9443/v1/images/" + (composing ? "compose" : "edit"),
            headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
            body: JSON.stringify(payload), timeout: 50,
            "auto-redirect": false, "auto-cookie": false
        }, function (failure, response, responseBody) {
            if (finished) return;
            try {
                if (failure || !response || Number(response.status || response.statusCode) !== 200 ||
                        typeof responseBody !== "string" || responseBody.length > 4096) {
                    return error(503, "local_processor_failed");
                }
                var result = JSON.parse(responseBody);
                if (!object(result) || result.local_only !== true || result.expiresIn !== 120 ||
                        typeof result.outputUrl !== "string" ||
                        !/^https:\/\/locket-local\.test:9443\/output\/[A-Za-z0-9_-]{43}\.png$/.test(result.outputUrl)) {
                    return error(503, "local_invalid_result");
                }
                var url = result.outputUrl;
                var urls = { outputUrl: url, output_url: url, imageUrl: url, image_url: url, url: url };
                finish({ response: {
                    status: 200,
                    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
                    body: JSON.stringify({ result: {
                        outputUrl: url, output_url: url, imageUrl: url, image_url: url,
                        url: url, status: 200, data: urls
                    } })
                } });
            } catch (invalidResult) {
                error(503, "local_invalid_result");
            }
        });
    } catch (failure) {
        error(400, "local_invalid_request");
    }
}());
