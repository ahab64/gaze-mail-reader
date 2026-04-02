/*
 * Tobii Eye Tracker 5 — Gaze Bridge
 *
 * Minimal C program that connects to a Tobii eye tracker via the
 * Stream Engine SDK and outputs gaze points as JSON lines on stdout.
 *
 * Output format (one per line):
 *   {"x":0.52,"y":0.31,"ts":1234567890}
 *
 * x, y are normalised screen coordinates (0.0 – 1.0).
 * ts is the device timestamp in microseconds.
 *
 * Build (Windows, MSVC):
 *   cl /I<sdk>/include main.c /link /LIBPATH:<sdk>/lib tobii_stream_engine.lib
 *
 * Build (CMake):
 *   see CMakeLists.txt
 *
 * Prerequisites:
 *   - Tobii Stream Engine SDK from https://developer.tobii.com/pc-gaming/downloads/
 *   - Tobii Eye Tracker 5 connected via USB
 *   - Tobii Experience app installed and tracker calibrated
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <tobii/tobii.h>
#include <tobii/tobii_streams.h>

static void gaze_callback(tobii_gaze_point_t const *gaze, void *user_data) {
    (void)user_data;
    if (gaze->validity == TOBII_VALIDITY_VALID) {
        printf("{\"x\":%.6f,\"y\":%.6f,\"ts\":%lld}\n",
               gaze->position_xy[0],
               gaze->position_xy[1],
               (long long)gaze->timestamp_us);
        fflush(stdout);
    }
}

static void url_receiver(char const *url, void *user_data) {
    char **target = (char **)user_data;
    if (!*target && url) {
        size_t len = strlen(url);
        *target = (char *)malloc(len + 1);
        if (*target) {
            memcpy(*target, url, len + 1);
        }
    }
}

int main(void) {
    tobii_api_t *api = NULL;
    tobii_error_t err;

    err = tobii_api_create(&api, NULL, NULL);
    if (err != TOBII_ERROR_NO_ERROR) {
        fprintf(stderr, "Failed to create Tobii API: %s\n",
                tobii_error_message(err));
        return 1;
    }

    /* Find the first connected device */
    char *device_url = NULL;
    err = tobii_enumerate_local_device_urls(api, url_receiver, &device_url);
    if (err != TOBII_ERROR_NO_ERROR || !device_url) {
        fprintf(stderr, "No Tobii device found.\n");
        tobii_api_destroy(api);
        return 1;
    }

    fprintf(stderr, "[tobii-bridge] Connecting to: %s\n", device_url);

    tobii_device_t *device = NULL;
    err = tobii_device_create(api, device_url, TOBII_FIELD_OF_USE_INTERACTIVE,
                              &device);
    free(device_url);
    if (err != TOBII_ERROR_NO_ERROR) {
        fprintf(stderr, "Failed to connect to device: %s\n",
                tobii_error_message(err));
        tobii_api_destroy(api);
        return 1;
    }

    err = tobii_gaze_point_subscribe(device, gaze_callback, NULL);
    if (err != TOBII_ERROR_NO_ERROR) {
        fprintf(stderr, "Failed to subscribe to gaze: %s\n",
                tobii_error_message(err));
        tobii_device_destroy(device);
        tobii_api_destroy(api);
        return 1;
    }

    fprintf(stderr, "[tobii-bridge] Streaming gaze data...\n");

    /* Main loop — process callbacks until stdin is closed or error */
    while (1) {
        err = tobii_wait_for_callbacks(1, &device);
        if (err == TOBII_ERROR_TIMED_OUT) continue;
        if (err == TOBII_ERROR_CONNECTION_FAILED) {
            fprintf(stderr, "[tobii-bridge] Connection lost, reconnecting...\n");
            err = tobii_device_reconnect(device);
            if (err != TOBII_ERROR_NO_ERROR) {
                fprintf(stderr, "[tobii-bridge] Reconnect failed: %s\n",
                        tobii_error_message(err));
                break;
            }
            continue;
        }
        if (err != TOBII_ERROR_NO_ERROR) break;

        err = tobii_device_process_callbacks(device);
        if (err == TOBII_ERROR_CONNECTION_FAILED) {
            fprintf(stderr, "[tobii-bridge] Connection lost during process.\n");
            tobii_device_reconnect(device);
            continue;
        }
        if (err != TOBII_ERROR_NO_ERROR) break;
    }

    tobii_gaze_point_unsubscribe(device);
    tobii_device_destroy(device);
    tobii_api_destroy(api);

    return 0;
}
