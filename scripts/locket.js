/* Locket Personal Lab v1.0.0 — ES5, local synthetic responses only. */
(function () {
    "use strict";

    var result = {};
    var route = /^https:\/\/locket-lab\.test:8443\/v1\/scenarios\/(free|active|trial|cancelled|expired|billing-grace|billing-expired|lifetime|unverified|server-denied|client-disabled|invalid-json|unavailable|disconnect)$/;

    function object(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function flags(value) {
        return object(value) && typeof value.photobooth === "boolean" &&
            typeof value.video60 === "boolean" && typeof value.audio === "boolean";
    }

    // Only accept canonical UTC timestamps; Date.parse alone normalizes bad dates.
    function timestamp(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
            throw new Error("Invalid lab timestamp");
        }
        var time = Date.parse(value);
        if (!isFinite(time) || new Date(time).toISOString() !== value) {
            throw new Error("Invalid lab timestamp");
        }
        return time;
    }

    function feature(active, client, server) {
        return {
            client_available: active && client,
            server_allowed: server,
            usable_in_lab: active && client && server,
            reason: !active ? "subscription_inactive" :
                !client ? "client_capability_missing" : !server ? "server_denied" : "allowed_in_lab"
        };
    }

    function transform(request, response) {
        // Check scope BEFORE reading headers/body. No request body/credentials accessed.
        if (!request || request.method !== "GET" || typeof request.url !== "string") {
            return {};
        }
        var match = route.exec(request.url);
        if (!match || !response || (response.status !== 200 && response.status !== "200")) {
            return {};
        }
        if (typeof response.body !== "string" || response.body.length > 16384) {
            return {};
        }
        var data = JSON.parse(response.body);
        if (!object(data) || !object(data.lab) || data.lab.schema !== 1 ||
                data.lab.simulation_only !== true || data.lab.scenario !== match[1] ||
                !flags(data.lab.client_capabilities) || !flags(data.lab.server_policy) ||
                ["verified", "failed", "not_requested"].indexOf(data.lab.verification) === -1 ||
                !object(data.subscriber) || data.subscriber.original_app_user_id !== "lab-user" ||
                !object(data.subscriber.entitlements) || !object(data.subscriber.subscriptions)) {
            return {};
        }

        var now = timestamp(data.request_date);
        var entitlements = data.subscriber.entitlements;
        var subscriptions = data.subscriber.subscriptions;
        // No real product IDs or extra entitlement/subscription records are accepted.
        var entitlementKeys = Object.keys(entitlements);
        var subscriptionKeys = Object.keys(subscriptions);
        if (entitlementKeys.some(function (key) { return key !== "lab_gold"; }) ||
                subscriptionKeys.some(function (key) { return key !== "lab_gold_monthly"; })) {
            return {};
        }
        var active = false;
        var reason = "no_entitlement";
        if (entitlementKeys.length === 1) {
            var entitlement = entitlements.lab_gold;
            var subscription = subscriptions.lab_gold_monthly;
            if (!object(entitlement) || !object(subscription) || subscription.is_sandbox !== true ||
                    entitlement.product_identifier !== "lab_gold_monthly" ||
                    ["normal", "trial"].indexOf(subscription.period_type) === -1 ||
                    timestamp(entitlement.purchase_date) > now) {
                return {};
            }
            var expiry = entitlement.expires_date === null ? null : timestamp(entitlement.expires_date);
            var grace = subscription.grace_period_expires_date === null ? null :
                timestamp(subscription.grace_period_expires_date);
            if (expiry !== null && expiry < timestamp(entitlement.purchase_date)) {
                return {};
            }
            active = expiry === null || expiry > now || (grace !== null && grace > now);
            reason = active ? (expiry !== null && expiry <= now ? "billing_grace" : "entitled") : "expired";
            // Cancellation/billing issue alone does not revoke remaining paid time.
        } else if (subscriptionKeys.length !== 0) {
            return {};
        }
        // Conservative LAB policy. RevenueCat's informational mode itself does not block.
        if (data.lab.verification !== "verified") {
            active = false;
            reason = "unverified_lab_data";
        }

        var client = data.lab.client_capabilities;
        var server = data.lab.server_policy;
        // Return ONLY derived synthetic fields; never echo unknown payload fields.
        return { body: JSON.stringify({
            lab_result: {
                version: "1.0.0",
                simulation_only: true,
                scenario: match[1],
                evaluated_at: data.request_date,
                gold: { active: active, reason: reason },
                features: {
                    photobooth: feature(active, client.photobooth, server.photobooth),
                    video60: feature(active, client.video60, server.video60),
                    audio: feature(active, client.audio, server.audio)
                }
            }
        }) };
    }

    try {
        result = transform(typeof $request === "undefined" ? null : $request,
            typeof $response === "undefined" ? null : $response);
    } catch (error) {
        // Malformed input / missing response: preserve original traffic, no logging or retries.
        result = {};
    }
    // Exactly once. Outside catch so a host callback error never triggers a second call.
    $done(result);
}());
