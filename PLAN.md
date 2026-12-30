# Identity alarm app: v1 implementation plan

## Context

We are building an iPhone alarm that gets the user out of bed with a photo task, then ties the day to the identity they want to become. The most important job is that **the alarm rings reliably and keeps ringing until the user is up**. v1 is a TestFlight beta for about 10-50 people on iOS 26+.

The repo is a blank Expo SDK 58 starter: one placeholder screen in `src/app/index.tsx`, no NativeWind and no backend. Everything depends on iOS alarm behaviour that Apple only partly documents, so Phase 1 is a go/no-go test on a real iPhone.

## Agreed product rules

- One active identity. One repeating alarm, whose time can differ by weekday. The user picks the photo task: toilet, sink, breakfast or outdoors.
- Dismiss opens the app and the alarm goes quiet. Leaving the app or pressing Apple's Stop button makes it ring again after about 30 seconds. It gives up 30 minutes after the scheduled time.
- **On time:** finished within 10 minutes. **Late:** 10-30 minutes. **Missed:** not finished. Late and missed both break the streak.
- The evening check-in is open from 5 pm to 3 am: one text box, then a 1-5 score, a reason and a suggestion.
- The streak needs an on-time wake-up and a check-in on each alarm day. Days without an alarm are skipped. An open check-in window does not break the streak.
- Alarms can be set for any time of day. The app's day changes at 3 am, so an alarm from 12:00 to 2:59 am belongs to the day before: 12:30 am on Monday rings late on Monday night.
- That day's alarm locks 1 hour before it rings. Turning it off after that counts as missed.
- Live camera photos only. Maths (5 problems) unlocks after about 10 seconds without a response, or after 3 rejections. It counts toward the streak and is labelled in history.
- Photos stay on the phone. The server passes them to Claude and never stores or logs them.

**Out of v1:** Android, web, extra alarms, milestones, AI chat, payments, social features.

## Technical choices

| Area | Choice | Reason |
|---|---|---|
| Alarm | `react-native-alarm-scheduler` 1.1.1, exact version pinned | Supports SDK 58. Has open-app-only alerts, renewable quiet periods and backup timers, so we may need no custom native code |
| Styling | NativeWind 4.2.7 + Tailwind 3.4 | Stable release. Its docs name SDK 57, **not 58**, so we check this first |
| Local data | `expo-sqlite` | The app must work offline. The phone writes first and syncs later |
| Backend | Supabase: Postgres, anonymous sign-in, Edge Functions | Small amount of server code; fits the budget |
| Photo check | Claude Haiku 5.5 | The small, fast model agreed in the interview |
| Check-in scoring | Claude Opus 5.6, low effort | Better judgement on short, ambiguous text. Requires 30-day data retention by Anthropic |
| Camera, reminder, files | `expo-camera`, `expo-notifications`, `expo-file-system` | Standard Expo modules |

**Estimated monthly cost at 50 people using it daily:** photos under $1, scoring about $10-20, Supabase free tier $0. The free tier pauses after a week without activity. Supabase Pro costs $25 and would use the whole budget, so we stay on the free tier. If scoring costs too much, Sonnet 5.6 costs half as much per token.

## Alarm design (highest risk)

All alarm calls go through one wrapper, `src/features/alarm/alarm-service.ts`, so the library can be replaced.

1. **Schedule:** one weekly alarm per enabled weekday using `scheduleAlarmAsync`, a UUID as its ID, `alertActionMode: 'openAppOnly'` and `stopIntentBehavior: 'rescheduleImmediate'`.
2. **Guard alarms:** separate one-off alarms at about +2, +5, +10 and +20 minutes for the next alarm day. They cover Apple controls that dismiss an alarm without telling the app. Phase 1 decides the final number.
3. **Open:** on every launch and return to the app, read `getPendingNativeAlarmHandoffAsync()`, falling back to `getCurrentAlarmContextAsync()`, and go to the task screen.
4. **During the task:** call `holdRingAsync(id, { seconds: 120 })` and renew it on user activity. This also catches someone who opens the app and falls asleep.
5. **Leaving:** when the app goes to the background, shorten the hold to 30 seconds. If iOS kills the app first, the existing timer still rings within 120 seconds.
6. **Finish or give up:** save the result, call `completeNativeAlarmAsync`, cancel the guards, then schedule the next occurrence.
7. **Repair:** on every launch, compare the alarms on the phone with the saved settings and fix differences. This covers a crash in the middle of step 6.

The task screen must also shift guard alarms that would go off while the user is active.

## Data model

SQLite on the phone mirrors Postgres. Every table has `user_id` and row-level security that limits users to their own rows.

- `profiles`: time zone, reminder time
- `identities`: title, reason, archived date; one active per user
- `alarms`: weekday times, photo task, enabled; one per user
- `wakeups`: day, scheduled time, finish time, result, method; unique per user and day. The photo path is stored **only on the phone**
- `checkins`: day, identity, text, score, reason, suggestion, status; unique per user and day
- `ai_usage`: daily count per user and type; written only by the server

The streak is calculated from history by a pure function and never stored. Syncing uses an outbox table and upserts on the unique keys, so retries can't create duplicates.

## File layout

```
src/app/                   _layout, onboarding/, (tabs)/ today, progress, settings; alarm/[id], check-in
src/features/alarm/        alarm-service, schedule rules, task screen parts, maths task
src/features/checkin/      check-in form, scoring status
src/features/progress/     streak and day rules, history, score trend
src/lib/                   db, sync, supabase client, app-day helpers
src/components/            shared UI
supabase/migrations/       tables and security rules
supabase/functions/        verify-photo, score-checkin, delete-account
```

Files to change: `app.json`, `package.json`, `src/app/_layout.tsx`, `src/app/index.tsx`. New config: `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `global.css`, `eas.json`.

## Phases

Tick items off as they are finished. Don't start Phase 2 until Phase 1 has a clear "go".

### Phase 0: Setup
- [ ] **You:** buy the Apple Developer membership (US$99/year)
- [ ] **You:** create Expo, Supabase and Anthropic accounts
- [ ] Set the bundle ID, iOS only, and iOS 26 minimum in `app.json`
- [ ] Remove the unused `expo-image-picker` and `expo-media-library` plugins and packages
- [ ] Install packages with `npx @expo/agent-cli install`
- [ ] Set up NativeWind and confirm one styled screen works on SDK 58
- [ ] Create an EAS development build and install it on your iPhone

### Phase 1: Alarm test (go/no-go)
- [ ] Build a plain test screen that schedules, holds, completes and cancels alarms through `alarm-service.ts`
- [ ] Measure the shortest reliable re-ring delay
- [ ] Decide how many guard alarms are needed
- [ ] Record a result for each case:
  - [ ] Phone locked
  - [ ] Phone unlocked and in use
  - [ ] Silent mode
  - [ ] Focus mode
  - [ ] Dismiss button opens the app
  - [ ] Apple's Stop button
  - [ ] Side and volume buttons
  - [ ] Swiping the alert away
  - [ ] Leaving the app mid-task
  - [ ] Force-quitting the app
  - [ ] Restarting the phone
  - [ ] No internet
  - [ ] Unattended alarm
- [ ] Make the go/no-go decision

**Go:** it always rings, Dismiss opens the app, and every escape except deleting the app, revoking permission or powering off leads to another ring within 2 minutes.

**If it isn't a go:**
- Only the timing fails: lengthen the re-ring delay.
- The library fails but AlarmKit works: write a small Expo native module behind the same wrapper.
- AlarmKit itself can't do it: stop, and choose between a softer promise and Android first.

### Phase 2: Offline core loop
- [ ] Local SQLite database
- [ ] Day, on-time, alarm-lock and streak rules, with unit tests
- [ ] Onboarding: identity, alarm and photo task, permissions, test alarm
- [ ] Alarm settings
- [ ] Task screen with live camera and maths backup
- [ ] Wake-up results, including late and missed
- [ ] Morning screen with identity, streak and progress

Until Phase 3, the photo check always falls back to maths.

### Phase 3: Backend and AI
- [ ] Tables and row-level security rules
- [ ] Anonymous sign-in
- [ ] Outbox syncing that is safe to retry
- [ ] `verify-photo`: resize to about 1000 px on the phone, then return approved or rejected with a short reason
- [ ] `score-checkin`: return score, reason and suggestion as structured output, treating the check-in text as data and not instructions
- [ ] Require a signed-in user and enforce daily limits (starting at 10 photos and 3 scorings)
- [ ] Handle timeouts, refusals and invalid output
- [ ] Keep the Claude key only as a server secret
- [ ] Test about 40 sample photos, including pillows, dark rooms and photos of screens. Target: no more than 1 in 20 valid photos rejected

### Phase 4: Evening and progress
- [ ] Check-in screen, open from 5 pm to 3 am
- [ ] Local reminder at a time the user picks
- [ ] Offline check-ins that are scored later
- [ ] Wake-up history with photos stored on the phone
- [ ] 14-day score trend
- [ ] Calm dark design across all screens

### Phase 5: Beta readiness
- [ ] Apple account linking, prompted after the first completed day
- [ ] If the Apple account already belongs to another user, offer to switch accounts and never merge histories
- [ ] Account deletion in the app
- [ ] Privacy policy
- [ ] Crash and alarm-event reporting, without photos or check-in text
- [ ] Accessibility pass
- [ ] TestFlight release

## Verification

- **Every phase:** `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- **Unit tests:** app-day boundary, daylight saving, time zone changes, on-time limits, streaks, alarm lock and next occurrence.
- **Backend:** one user can't read another's rows, limits hold, retries don't duplicate, and no photo is stored or logged.
- **On your iPhone:** repeat the Phase 1 test list after any change to alarm code, the library or iOS.
- **Full loop:** new install → onboarding → alarm → photo → morning screen → check-in → streak of 1. Repeat it offline.
- **Done:** 14 straight days on your iPhone with no failed alarms.

## Open risks

1. Re-ringing on iOS is best-effort; the library's own docs say so. Phase 1 exists to measure it.
2. The alarm library is about 7 months old with one maintainer. The wrapper and pinned version limit the damage.
3. App Review may object to an alarm that is hard to stop. The 30-minute limit and maths backup help our case.
4. Check-ins can be personal, and photos may show homes. The privacy policy must state that Anthropic processes both, and its retention period.
5. Supabase's docs show token-based linking but not Apple on an anonymous account specifically. We test that early in Phase 5.
