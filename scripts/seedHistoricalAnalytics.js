const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const User = require("../models/User");
const Session = require("../models/Session");
const AnalyticsEvent = require("../models/AnalyticsEvent");

const ACCOUNTS_FILE = "/mnt/01DC7C8DA7C9DE90/Study documents/University Works/Semester 7/MMA301 Multiplatform Mobile App Development/Project/Dearu Background Worker/load-test/accounts.json";

const SCREENS = ["Home", "ChatList", "Chat", "Profile", "Settings"];
const TAP_TARGETS = [
  "scan_button",
  "conversation_item",
  "send_message_btn",
  "like_btn",
  "profile_edit_btn",
  "settings_toggle",
  "back_button",
];
const TEXT_TARGETS = ["message_input", "search_input"];

const randomPick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomBetween = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const seedHistoricalData = async () => {
  try {
    console.log("Connecting to database...");
    await mongoose.connect(process.env.CONNECTION_STRING);
    console.log("Database connected successfully.");

    // Read active accounts from accounts.json
    if (!fs.existsSync(ACCOUNTS_FILE)) {
      throw new Error(`Accounts file not found at ${ACCOUNTS_FILE}`);
    }

    const accounts = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, "utf8"));
    const emails = accounts.map((acc) => acc.email);
    console.log(`Loaded ${emails.length} emails from accounts.json`);

    // Find corresponding users in DB
    const users = await User.find({ email: { $in: emails } }).select("_id email profile.name");
    console.log(`Found ${users.length} users in database corresponding to accounts.json`);

    if (users.length === 0) {
      console.log("No matching users found in DB. Fetching any 60 users instead...");
      const fallbackUsers = await User.find({ roleKey: 0 }).limit(60).select("_id email profile.name");
      if (fallbackUsers.length === 0) {
        throw new Error("No users found in database to seed data for!");
      }
      users.push(...fallbackUsers);
    }

    // Set up date range: June 30, 2026 to July 19, 2026 (today)
    const startDate = new Date("2026-06-30T00:00:00Z");
    const endDate = new Date("2026-07-19T23:59:59Z");

    const sessionsToInsert = [];
    const eventsToInsert = [];

    // Loop through each day
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const currentDateString = d.toISOString().split("T")[0];
      console.log(`Generating data for ${currentDateString}...`);

      // Determine active users for this day (15 to 40 random users)
      const numActiveUsers = randomBetween(Math.min(15, users.length), Math.min(40, users.length));
      const shuffledUsers = [...users].sort(() => 0.5 - Math.random());
      const activeUsers = shuffledUsers.slice(0, numActiveUsers);

      for (const user of activeUsers) {
        // 1 to 3 sessions per active user per day
        const numSessions = randomBetween(1, 3);

        for (let s = 0; s < numSessions; s++) {
          const sessionId = crypto.randomUUID();
          
          // Random start hour (0 to 23)
          const startHour = randomBetween(0, 23);
          const startMinute = randomBetween(0, 59);
          const startSecond = randomBetween(0, 59);
          
          const startTime = new Date(d);
          startTime.setHours(startHour, startMinute, startSecond);

          // Session duration in seconds (30s to 15m)
          const duration = randomBetween(30, 900);
          const endTime = new Date(startTime.getTime() + duration * 1000);

          // Event count (5 to 30 events)
          const eventCount = randomBetween(5, 30);
          const events = [];
          const breakdown = { screen_view: 0, tap: 0, scroll: 0, text_input: 0 };

          let currentEventTime = startTime.getTime();
          const timeStep = Math.floor((duration * 1000) / (eventCount + 1));

          for (let e = 0; e < eventCount; e++) {
            currentEventTime += randomBetween(1000, timeStep);
            if (currentEventTime >= endTime.getTime()) {
              currentEventTime = endTime.getTime() - 1000;
            }

            const type = randomPick(["screen_view", "tap", "scroll", "text_input"]);
            breakdown[type]++;

            const event = {
              type,
              screen: randomPick(SCREENS),
              timestamp: new Date(currentEventTime),
            };

            if (type === "tap") {
              event.target = randomPick(TAP_TARGETS);
            } else if (type === "text_input") {
              event.target = randomPick(TEXT_TARGETS);
            }

            events.push(event);
          }

          sessionsToInsert.push({
            userId: user._id,
            sessionId,
            startTime,
            endTime,
            duration,
            totalEvents: eventCount,
            eventBreakdown: breakdown,
          });

          eventsToInsert.push({
            userId: user._id,
            sessionId,
            events,
            receivedAt: endTime,
          });
        }
      }
    }

    console.log(`Generated ${sessionsToInsert.length} sessions and ${eventsToInsert.length} event batches.`);
    
    // Clear existing collection records to clean up test data if needed (optional)
    console.log("Clearing existing Session and AnalyticsEvent data...");
    await Session.deleteMany({});
    await AnalyticsEvent.deleteMany({});

    console.log("Inserting sessions into database...");
    await Session.insertMany(sessionsToInsert);
    console.log("Inserting event batches into database...");
    await AnalyticsEvent.insertMany(eventsToInsert);

    console.log("Historical analytics data seeded successfully!");
  } catch (error) {
    console.error("Seeding failed:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from database.");
  }
};

seedHistoricalData();
