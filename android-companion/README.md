# LIVE RESULT Floating Bubble Companion

This small Android companion keeps a movable red LIVE bubble above other apps. Tapping it opens the existing site's quick-update page:

https://liveresult.in/quick-update.html

## First-time setup

1. Sign in to the LIVE RESULT admin website in Chrome at https://liveresult.in/admin.html.
2. Install the companion APK.
3. Open **LIVE RESULT Bubble** and allow **Display over other apps**.
4. Tap **ENABLE FLOATING BUBBLE**. Android may also ask for notification permission.
5. Close Chrome or switch to another app. The red LIVE bubble is provided by the companion's foreground service.
6. Tap the bubble to open Quick Update in the browser. The admin's Chrome session is reused because the quick-update page is on the same website origin.

## Quick Update behavior

- Only active markets appear in the dropdown.
- The initial market is the next scheduled market using its configured closing time (IST).
- After a successful submission, the next active market in closing-time order is selected.
- One result field accepts `000-00-000` full results and `000-0` / `000-00` first-half results.
- The current market result and the matching chart-history date are updated in the existing `live_result_data` row. Repeated same-day submissions replace that day's entry instead of appending duplicate entries.
- Admin authentication is checked against the existing Supabase session and authorized admin email.

## Build

The GitHub Actions workflow `.github/workflows/build-floating-bubble.yml` builds a debug APK with Java 17 and Gradle 8.7. Download the artifact named `live-result-floating-bubble-debug` from the workflow run.

## Android notes

- Android requires the user to explicitly grant overlay permission.
- The companion runs a foreground service with a persistent notification while the bubble is active.
- Android battery-management settings may still stop background services on some devices; allow background activity / unrestricted battery use for reliable availability.
- This first version does not automatically restart the bubble after a phone reboot; open the companion and enable it again.
