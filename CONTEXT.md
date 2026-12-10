# Sthenos

A fitness tracker: a single profile plus a list of exercise test entries, owned by an authenticated account, scored locally and persisted in an AWS Amplify Gen 3 backend.

## Language

**Test**:
A single recorded session — one date with an entry for each exercise (pull-ups, push-ups, squats, v-ups, burpees) plus the Cooper test.
_Avoid_: Entry, workout, session, record

**Score**:
The total points for a Test: the sum of each exercise's points plus the Cooper points. The headline number used across the dashboard.
_Avoid_: Points (when it means the total), total

**Exercise points**:
The points contributed by one exercise in a Test, computed as reps × version multiplier (or reps when no multiplier applies).
_Avoid_: Metric points

**Improvement**:
The change in Score from the earliest Test to the latest, in points — the dashboard's plain-language progress readout.
_Avoid_: Trend, delta, progression

**Best**:
The highest Score recorded across all Tests.
_Avoid_: Max, personal record, peak

**Fitness level**:
The Cooper test's normalised rating for a Test — 1 (very bad) to 5 (very good) — derived from distance, age and sex.
_Avoid_: Cooper level number, category, band

**Sex**:
The athlete's binary category, ``M`` or ``F``, used to look up Cooper reference bands.
_Avoid_: Gender

**Account**:
The authentication identity in the backend (email/password). An Account owns exactly one Profile and its set of Tests.
_Avoid_: User, login, auth (as a noun)

**Profile**:
The single athlete's identity data owned by an Account — name, Sex and date of birth. One per Account.
_Avoid_: User, athlete record

**Laps**:
The Cooper test's input unit; multiplied by 320 m to give the distance used for scoring.
_Avoid_: Coopers, metres (as input)

**Backup**:
The profile plus all Tests as a single payload — the unit that leaves the device to be restored later or on another device.
_Avoid_: Export, save, snapshot, dump

**Transfer**:
Moving a Backup from one device to another so the receiving device ends up with the same profile and Tests.
_Avoid_: Sync, pairing, share, login

**Theme**:
How the interface looks on this device: light, dark, or following the operating system. Stored per device, never part of a Backup.
_Avoid_: Skin, appearance mode, color scheme (as a setting name)
