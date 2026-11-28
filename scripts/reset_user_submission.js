/**
 * Reset all data for a target user and seed clean, submission-ready routine data,
 * calibrated BehaviorProfile (via ml_service/behavioral_learning.py), calm historical
 * alerts, and placeholder fake trusted contacts around (16.8333, 81.5278).
 *
 * Usage (from repo root):
 *   node scripts/reset_user_submission.js
 */

const path = require("path");
const { spawnSync } = require("child_process");

const backendDir = path.resolve(__dirname, "..", "backend");
require(path.join(backendDir, "node_modules", "dotenv")).config({
  path: path.join(backendDir, ".env"),
});

const mongoose = require(path.join(backendDir, "node_modules", "mongoose"));
const User = require(path.join(backendDir, "src", "models", "User"));
const Location = require(path.join(backendDir, "src", "models", "Location"));
const BehaviorProfile = require(path.join(backendDir, "src", "models", "BehaviorProfile"));
const TrustedContact = require(path.join(backendDir, "src", "models", "TrustedContact"));
const SafetyAlert = require(path.join(backendDir, "src", "models", "SafetyAlert"));
const SafeSession = require(path.join(backendDir, "src", "models", "SafeSession"));
const LiveShareSession = require(path.join(backendDir, "src", "models", "LiveShareSession"));
const Preference = require(path.join(backendDir, "src", "models", "Preference"));
const AreaRisk = require(path.join(backendDir, "src", "models", "AreaRisk"));
const { formatLocalIso } = require(path.join(backendDir, "src", "utils", "time"));

const TARGET_EMAIL = "magantinavadeep@gmail.com";
const BASE_LAT = 16.8333;
const BASE_LON = 81.5278;
const IST_OFFSET_MIN = 330; // +05:30

// Deterministic PRNG for clean reproducible points.
function createRng(seed = 2026) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function generateRoutineLocations(userId) {
  const rng = createRng(4242);
  const rand = (min, max) => min + (max - min) * rng();

  const nowMs = Date.now();
  const istShiftMs = IST_OFFSET_MIN * 60_000;

  // 5 well-separated places (>1.2 km apart) around 16.8333, 81.5278
  const places = {
    home: [BASE_LAT, BASE_LON],
    campus: [BASE_LAT + 0.0115, BASE_LON + 0.0084],
    market: [BASE_LAT - 0.0086, BASE_LON - 0.0078],
    park: [BASE_LAT + 0.0054, BASE_LON - 0.0112],
    station: [BASE_LAT - 0.0132, BASE_LON + 0.0066],
  };

  const docs = [];

  const pushPoint = (lat, lon, speed, accuracy, tsMs) => {
    if (tsMs >= nowMs - 2 * 60_000) return;
    docs.push({
      user: userId,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lon.toFixed(6)),
      altitude: 15,
      speed: Number(speed.toFixed(2)),
      accuracy: Number(accuracy.toFixed(1)),
      recordedAt: new Date(tsMs),
      timezoneOffsetMinutes: IST_OFFSET_MIN,
    });
  };

  const addStay = (placeKey, startMs, samples = 6, stepSec = 45) => {
    const [lat0, lon0] = places[placeKey];
    for (let i = 0; i < samples; i += 1) {
      pushPoint(
        lat0 + rand(-0.00022, 0.00022),
        lon0 + rand(-0.00022, 0.00022),
        rand(0.1, 0.9),
        rand(6, 13),
        startMs + i * stepSec * 1000
      );
    }
  };

  const addTrip = (fromKey, toKey, startMs, durationMin = 15, steps = 2) => {
    const [lat1, lon1] = places[fromKey];
    const [lat2, lon2] = places[toKey];
    const routeJitter = rand(-0.0045, 0.0045);
    for (let i = 1; i < steps; i += 1) {
      const frac = Math.min(0.85, Math.max(0.15, i / steps + rand(-0.12, 0.12)));
      const arch = Math.sin(frac * Math.PI) * routeJitter;
      pushPoint(
        lat1 + (lat2 - lat1) * frac + arch,
        lon1 + (lon2 - lon1) * frac - arch,
        rand(5.5, 10.2),
        rand(8, 15),
        startMs + durationMin * 60_000 * frac
      );
    }
  };

  // Start at midnight IST 29 days ago
  const nowIst = new Date(nowMs + istShiftMs);
  nowIst.setUTCHours(0, 0, 0, 0);
  const todayMidnightUtcMs = nowIst.getTime() - istShiftMs;

  for (let d = 29; d >= 1; d -= 1) {
    const dayStartMs = todayMidnightUtcMs - d * 86_400_000;
    const istWeekday = new Date(dayStartMs + istShiftMs).getUTCDay(); // 0=Sun..6=Sat
    const isWeekend = istWeekday === 0 || istWeekday === 6;
    const tripSteps = d <= 3 ? 4 : 2;

    // 00:30 & 06:45 IST at Home (normal overnight presence at home)
    addStay("home", dayStartMs + 30 * 60_000, 4);
    addStay("home", dayStartMs + (6 * 60 + 45) * 60_000, 5);

    // Morning Park walk (Mon, Wed, Fri, Sat)
    if ([1, 3, 5, 6].includes(istWeekday)) {
      addTrip("home", "park", dayStartMs + (7 * 60 + 5) * 60_000, 10, tripSteps);
      addStay("park", dayStartMs + (7 * 60 + 20) * 60_000, 6);
      addTrip("park", "home", dayStartMs + (8 * 60) * 60_000, 10, tripSteps);
      addStay("home", dayStartMs + (8 * 60 + 15) * 60_000, 5);
    }

    if (!isWeekend) {
      // Weekday: Home -> Campus -> Market -> Home
      addTrip("home", "campus", dayStartMs + (9 * 60 + 10) * 60_000, 16, tripSteps);
      addStay("campus", dayStartMs + (9 * 60 + 30) * 60_000, 8);
      addTrip("campus", "market", dayStartMs + (17 * 60 + 30) * 60_000, 14, tripSteps);
      addStay("market", dayStartMs + (17 * 60 + 50) * 60_000, 6);
      addTrip("market", "home", dayStartMs + (18 * 60 + 35) * 60_000, 12, tripSteps);
      addStay("home", dayStartMs + (18 * 60 + 55) * 60_000, 7);
    } else {
      // Weekend: Home -> Station -> Market -> Home
      addTrip("home", "station", dayStartMs + (10 * 60 + 30) * 60_000, 16, tripSteps);
      addStay("station", dayStartMs + (10 * 60 + 50) * 60_000, 6);
      addTrip("station", "market", dayStartMs + (12 * 60) * 60_000, 14, tripSteps);
      addStay("market", dayStartMs + (12 * 60 + 20) * 60_000, 6);
      addTrip("market", "home", dayStartMs + (13 * 60 + 10) * 60_000, 12, tripSteps);
      addStay("home", dayStartMs + (13 * 60 + 30) * 60_000, 7);
    }

    // 22:15 IST quiet evening check-in at Home
    addStay("home", dayStartMs + (22 * 60 + 15) * 60_000, 4);
  }

  // Recent checkpoints within the past ~35 minutes so "Today at a glance" & Radar trail look populated
  const thirtyFiveMinAgo = nowMs - 35 * 60_000;
  addTrip("market", "home", thirtyFiveMinAgo, 14, 4);
  addStay("home", nowMs - 16 * 60_000, 5, 120);

  return docs.sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
}

function runPythonMlAdapt(locationDocs) {
  const payload = {
    locations: locationDocs.map((p) => ({
      latitude: p.latitude,
      longitude: p.longitude,
      speed: p.speed,
      accuracy: p.accuracy,
      timestamp: formatLocalIso(p.recordedAt, p.timezoneOffsetMinutes),
    })),
    previousProfile: null,
    excludedWindows: [],
    windowDays: 30,
    adaptationRate: 0.35,
  };

  const mlDir = path.resolve(__dirname, "..", "ml_service");
  const pyCode = [
    "import json, sys",
    "sys.path.insert(0, sys.argv[1])",
    "from behavioral_learning import AdaptiveLearnRequest, adapt_behavior_profile",
    "data = json.load(sys.stdin)",
    "req = AdaptiveLearnRequest(**data)",
    "res = adapt_behavior_profile(req)",
    "print(json.dumps(res))",
  ].join("\n");

  const result = spawnSync("python", ["-c", pyCode, mlDir], {
    input: JSON.stringify(payload),
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.status !== 0) {
    throw new Error(`Python ML adapt failed: ${result.stderr || result.stdout}`);
  }
  return JSON.parse(result.stdout.trim());
}

async function main() {
  const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/safecity";
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });

  const user = await User.findOne({ email: TARGET_EMAIL });
  if (!user) {
    throw new Error(`User not found for email: ${TARGET_EMAIL}`);
  }

  // 1. Wipe all existing user records and leftover synthetic test hazard zone
  const [delLoc, delProf, delAlerts, delSessions, delShares, delContacts, delTestZones] = await Promise.all([
    Location.deleteMany({ user: user._id }),
    BehaviorProfile.deleteMany({ user: user._id }),
    SafetyAlert.deleteMany({ user: user._id }),
    SafeSession.deleteMany({ user: user._id }),
    LiveShareSession.deleteMany({ user: user._id }),
    TrustedContact.deleteMany({ user: user._id }),
    AreaRisk.deleteMany({ name: /^Test High-Risk Zone$/i }),
  ]);

  // 2. Reset User.travelMode & Preference cleanly
  user.travelMode = {
    active: false,
    mode: "roaming",
    startedAt: null,
    lastPromptedAt: null,
    dismissedUntil: null,
    temporaryProfile: null,
    completedTripWindows: [],
  };
  user.locationTrackingConsent = true;
  await user.save();

  await Preference.findOneAndUpdate(
    { user: user._id },
    {
      user: user._id,
      lateNightThreshold: 23,
      enableUnknownAreaAlerts: true,
      autoAlertTrustedContacts: true,
      deviationSensitivity: 0.7,
    },
    { upsert: true, new: true }
  );

  // 3. Seed clean 29-day routine GPS data around (16.8333, 81.5278)
  const locationDocs = generateRoutineLocations(user._id);
  await Location.insertMany(locationDocs);

  // 4. Calibrate BehaviorProfile via ML service logic
  const mlResult = runPythonMlAdapt(locationDocs);
  if (!mlResult.isReady) {
    throw new Error(`ML profile was not ready after seeding ${locationDocs.length} points.`);
  }

  const savedProfile = await BehaviorProfile.create({
    user: user._id,
    learnedAt: new Date(),
    profileVersion: "dbscan-adaptive-v1",
    ...mlResult,
  });

  // 5. Seed placeholder fake trusted contacts for submission
  const now = new Date();
  const fakeContacts = await TrustedContact.insertMany([
    {
      user: user._id,
      name: "Ananya Rao",
      phone: "+91 90000 00101",
      email: "ananya.rao@example.com",
      relationship: "Sister",
      isActive: true,
      notifyOnEmergency: true,
      canViewLiveLocation: true,
      isVerified: true,
      verifiedAt: now,
    },
    {
      user: user._id,
      name: "Vikram Nair",
      phone: "+91 90000 00102",
      email: "vikram.nair@example.com",
      relationship: "Friend",
      isActive: true,
      notifyOnEmergency: true,
      canViewLiveLocation: true,
      isVerified: true,
      verifiedAt: now,
    },
    {
      user: user._id,
      name: "Meera Sharma",
      phone: "+91 90000 00103",
      email: "meera.sharma@example.com",
      relationship: "Mother",
      isActive: true,
      notifyOnEmergency: true,
      canViewLiveLocation: false,
      isVerified: false,
      verifiedAt: null,
    },
  ]);

  // 6. Seed 2 calm resolved check-ins in history (zero active/pending/escalated alerts)
  const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);
  const sixDaysAgo = new Date(Date.now() - 6 * 86_400_000);
  await SafetyAlert.insertMany([
    {
      user: user._id,
      type: "checkin",
      status: "resolved_safe",
      triggerReason: "unusual_travel_time",
      location: {
        latitude: BASE_LAT - 0.0086,
        longitude: BASE_LON - 0.0078,
        speed: 1.4,
        accuracy: 10,
        timestamp: twoDaysAgo,
      },
      decisionSnapshot: { contextualRiskLevel: "elevated", contextualRiskScore: 0.58 },
      respondedAt: new Date(twoDaysAgo.getTime() + 45_000),
      userResponse: "safe",
      notes: "Evening grocery stop",
    },
    {
      user: user._id,
      type: "checkin",
      status: "resolved_safe",
      triggerReason: "unfamiliar_area",
      location: {
        latitude: BASE_LAT - 0.0132,
        longitude: BASE_LON + 0.0066,
        speed: 3.2,
        accuracy: 12,
        timestamp: sixDaysAgo,
      },
      decisionSnapshot: { contextualRiskLevel: "moderate", contextualRiskScore: 0.41 },
      respondedAt: new Date(sixDaysAgo.getTime() + 30_000),
      userResponse: "safe",
      notes: "Weekend transit pickup",
    },
  ]);

  console.log(
    JSON.stringify(
      {
        user: { id: String(user._id), email: user.email, name: user.name },
        cleared: {
          locations: delLoc.deletedCount,
          profiles: delProf.deletedCount,
          alerts: delAlerts.deletedCount,
          safeSessions: delSessions.deletedCount,
          liveShares: delShares.deletedCount,
          contacts: delContacts.deletedCount,
          testHazardZonesRemoved: delTestZones.deletedCount,
        },
        seeded: {
          locations: locationDocs.length,
          regularPlaces: savedProfile.regularPlaces.length,
          routineRoutes: savedProfile.routineRoutes.length,
          contacts: fakeContacts.map((c) => `${c.name} (${c.relationship}, verified=${c.isVerified})`),
          resolvedAlerts: 2,
        },
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
