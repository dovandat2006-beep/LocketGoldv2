/* Locket Personal Client v1.1.0. Local response overrides, not an App Store purchase. */
(function () {
    "use strict";

    var result = {};
    var subscriberRoute = /^https:\/\/api\.revenuecat\.com\/v1\/subscribers\/[^/?#\s]+$/;
    var receiptRoute = /^https:\/\/api\.revenuecat\.com\/v1\/receipts$/;
    var configRoute = /^https:\/\/firebaseremoteconfig\.googleapis\.com\/v1\/projects\/locket-4252a\/namespaces\/firebase:fetch(?:\?[^#\s]*)?$/;

    function object(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function copy(value) {
        var output = {};
        Object.keys(value).forEach(function (key) {
            // Never assign special prototype setters from network JSON or headers.
            if (key === "__proto__" || key === "constructor" || key === "prototype") {
                throw new Error("Unexpected property");
            }
            output[key] = value[key];
        });
        return output;
    }

    function identifiesLocket(headers) {
        if (!object(headers)) return false;
        var matches = Object.keys(headers).filter(function (key) {
            return key.toLowerCase() === "user-agent";
        });
        return matches.length === 1 && typeof headers[matches[0]] === "string" &&
            /^Locket(?:\/| |$)/i.test(headers[matches[0]]);
    }

    function removeValidators(headers, revenuecat) {
        if (!object(headers)) return {};
        var cleaned = copy(headers);
        var changed = false;
        Object.keys(cleaned).forEach(function (key) {
            var name = key.toLowerCase();
            if (name === "if-none-match" || name === "if-modified-since" ||
                    (revenuecat && name === "x-revenuecat-etag") ||
                    (!revenuecat && name === "x-goog-if-none-match")) {
                delete cleaned[key];
                changed = true;
            }
        });
        // Preserve authentication and other headers exactly; never inspect request bodies.
        return changed ? { headers: cleaned } : {};
    }

    function gold(data) {
        if (!object(data.subscriber)) return false;
        var subscriber = data.subscriber;
        if (typeof subscriber.original_app_user_id !== "string" || !subscriber.original_app_user_id ||
                (subscriber.entitlements !== undefined && !object(subscriber.entitlements)) ||
                (subscriber.subscriptions !== undefined && !object(subscriber.subscriptions))) {
            return false;
        }
        var entitlements = copy(subscriber.entitlements || {});
        var subscriptions = copy(subscriber.subscriptions || {});
        var existing = entitlements.Gold;
        if (existing !== undefined && !object(existing)) return false;
        var now = Date.now();
        // Keep a currently active entitlement, including lifetime, unchanged.
        if (object(existing) && (existing.expires_date === null ||
                (typeof existing.expires_date === "string" && Date.parse(existing.expires_date) > now))) {
            return false;
        }
        var product = "locket_1600_1y";
        if (subscriptions[product] !== undefined && !object(subscriptions[product])) return false;
        var purchased = new Date(now).toISOString();
        var expires = "2099-12-31T23:59:59.000Z";
        var subscription = object(subscriptions[product]) ? copy(subscriptions[product]) : {};
        // These values exist only in the app's intercepted response. No receipt is created/sent.
        subscription.store = "app_store";
        subscription.is_sandbox = true;
        subscription.period_type = "normal";
        subscription.ownership_type = "PURCHASED";
        subscription.purchase_date = purchased;
        subscription.original_purchase_date = purchased;
        subscription.expires_date = expires;
        subscription.grace_period_expires_date = null;
        subscription.billing_issues_detected_at = null;
        subscription.unsubscribe_detected_at = null;
        subscription.refunded_at = null;
        subscriptions[product] = subscription;
        entitlements.Gold = {
            product_identifier: product,
            purchase_date: purchased,
            expires_date: expires,
            grace_period_expires_date: null
        };
        subscriber.subscriptions = subscriptions;
        subscriber.entitlements = entitlements;
        return true;
    }

    function entry(entries, key) {
        if (!Object.prototype.hasOwnProperty.call(entries, key)) return {};
        var value = typeof entries[key] === "string" ? JSON.parse(entries[key]) : entries[key];
        if (!object(value)) throw new Error("Invalid nested config");
        return copy(value);
    }

    function durations(value, names) {
        names.forEach(function (name) { value[name] = 60; });
        return value;
    }

    function config(data) {
        // Do not fabricate a complete Remote Config snapshot from an empty NO_CHANGE response.
        if (!object(data.entries) || Object.keys(data.entries).length === 0 ||
                (data.state !== undefined && data.state !== "UPDATE")) return false;
        var entries = copy(data.entries);
        var gates = entry(entries, "feature_gates");
        ["app_icon_picker", "camera_roll", "camera_theme", "long_captions", "longer_video",
            "unlimited_friends", "profile_badge", "remove_ads", "video", "custom_widget_frames",
            "streak_recovery", "locket_views"].forEach(function (name) { gates[name] = "enabled"; });
        entries.feature_gates = JSON.stringify(gates);
        entries.camera = JSON.stringify(durations(entry(entries, "camera"),
            ["gold_max_duration", "goldMaxDuration", "max_duration", "maxDuration"]));
        entries.camera_roll = JSON.stringify(durations(entry(entries, "camera_roll"),
            ["gold_max_duration", "goldMaxDuration", "video_max_duration", "videoMaxDuration",
                "max_duration", "maxDuration", "trim_max_duration", "trimMaxDuration", "camera_roll_max_duration"]));
        ["camera_roll_video_max_duration", "camera_roll_max_duration", "camera_roll_duration",
            "max_video_duration", "video_max_duration", "video_trim_max_duration", "trim_max_duration",
            "gold_max_duration", "goldMaxDuration"].forEach(function (name) { entries[name] = "60.0"; });
        ["camera_roll_preview_enabled", "camera_roll_video_enabled", "camera_roll_video_upload_enabled",
            "internal_camera_roll_video_upload_enabled", "longer_camera_roll_videos_enabled",
            "video_sound_enabled", "microphone_enabled", "camera_microphone_enabled"].forEach(function (name) {
            entries[name] = "true";
        });
        data.entries = entries;
        return true;
    }

    function transform(request, response, mode) {
        if (!request || typeof request.url !== "string" || /\s/.test(request.url) ||
                (mode !== "request" && mode !== "response")) return {};
        var url = request.url;
        var revenuecat = (request.method === "GET" && subscriberRoute.test(url)) ||
            (request.method === "POST" && receiptRoute.test(url));
        var firebase = request.method === "POST" && configRoute.test(url);
        if (!revenuecat && !firebase) return {};
        // User-Agent is a conservative selector, not authenticated app identity or per-app MITM.
        if (revenuecat && !identifiesLocket(request.headers)) return {};
        if (mode === "request") return removeValidators(request.headers, revenuecat);
        if (!response || (response.status !== 200 && response.status !== "200")) return {};
        var body = response.body;
        if (typeof body !== "string" || body.length === 0 || body.length > 524288) return {};
        var data = JSON.parse(body);
        if (!object(data)) return {};
        var changed = revenuecat ? gold(data) : config(data);
        return changed ? { body: JSON.stringify(data) } : {};
    }

    try {
        result = transform(typeof $request === "undefined" ? null : $request,
            typeof $response === "undefined" ? null : $response,
            typeof $argument === "undefined" ? "" : $argument);
    } catch (error) {
        // Preserve traffic on malformed JSON, unknown schema or host errors. No logs or retries.
        result = {};
    }
    $done(result);
}());
