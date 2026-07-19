const { serverErrorMessageRes } = require("../helpers/serverErrorMessage");
const Session = require("../models/Session");
const AnalyticsEvent = require("../models/AnalyticsEvent");

// POST /api/analytics/session
const startOrEndSession = async (req, res) => {
  try {
    const { action, sessionId } = req.body;
    const userId = req.userId;

    if (!action || !sessionId) {
      return res
        .status(400)
        .json({ message: "action and sessionId are required" });
    }

    if (action === "start") {
      const session = await Session.create({
        userId,
        sessionId,
        startTime: new Date(),
      });

      return res.status(201).json({ success: true, session });
    }

    if (action === "end") {
      const session = await Session.findOne({ sessionId });

      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }

      session.endTime = new Date();
      session.duration = Math.round(
        (session.endTime - session.startTime) / 1000
      );
      await session.save();

      return res.status(200).json({ success: true, session });
    }

    return res
      .status(400)
      .json({ message: "action must be 'start' or 'end'" });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// POST /api/analytics/events
const receiveEvents = async (req, res) => {
  try {
    const { sessionId, events } = req.body;
    const userId = req.userId;

    if (!sessionId || !events || !Array.isArray(events) || events.length === 0) {
      return res
        .status(400)
        .json({ message: "sessionId and events array are required" });
    }

    // Save the event batch
    await AnalyticsEvent.create({
      userId,
      sessionId,
      events,
    });

    // Update session event counters
    const breakdown = { screen_view: 0, tap: 0, scroll: 0, text_input: 0 };
    events.forEach((e) => {
      if (breakdown[e.type] !== undefined) {
        breakdown[e.type]++;
      }
    });

    await Session.findOneAndUpdate(
      { sessionId },
      {
        $inc: {
          totalEvents: events.length,
          "eventBreakdown.screen_view": breakdown.screen_view,
          "eventBreakdown.tap": breakdown.tap,
          "eventBreakdown.scroll": breakdown.scroll,
          "eventBreakdown.text_input": breakdown.text_input,
        },
      }
    );

    return res.status(201).json({ success: true, received: events.length });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/analytics/stats?from=2026-07-01&to=2026-07-31
const getAnalyticsStats = async (req, res) => {
  try {
    const { from, to } = req.query;

    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();
    // Set toDate to end of day
    toDate.setHours(23, 59, 59, 999);

    const matchStage = {
      $match: {
        startTime: { $gte: fromDate, $lte: toDate },
        duration: { $ne: null }, // only completed sessions
      },
    };

    // 1. Overview stats
    const overview = await Session.aggregate([
      matchStage,
      {
        $group: {
          _id: null,
          totalSessions: { $sum: 1 },
          totalUsers: { $addToSet: "$userId" },
          avgSessionDuration: { $avg: "$duration" },
          avgEventsPerSession: { $avg: "$totalEvents" },
          totalScreenView: { $sum: "$eventBreakdown.screen_view" },
          totalTap: { $sum: "$eventBreakdown.tap" },
          totalScroll: { $sum: "$eventBreakdown.scroll" },
          totalTextInput: { $sum: "$eventBreakdown.text_input" },
        },
      },
      {
        $project: {
          _id: 0,
          totalSessions: 1,
          totalUsers: { $size: "$totalUsers" },
          avgSessionDuration: { $round: ["$avgSessionDuration", 1] },
          avgEventsPerSession: { $round: ["$avgEventsPerSession", 1] },
          eventBreakdown: {
            screen_view: "$totalScreenView",
            tap: "$totalTap",
            scroll: "$totalScroll",
            text_input: "$totalTextInput",
          },
        },
      },
    ]);

    // 2. Active users (DAU/WAU/MAU)
    const now = new Date();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const [dauResult, wauResult, mauResult] = await Promise.all([
      Session.distinct("userId", { startTime: { $gte: dayAgo } }),
      Session.distinct("userId", { startTime: { $gte: weekAgo } }),
      Session.distinct("userId", { startTime: { $gte: monthAgo } }),
    ]);

    // 3. Average daily time per active user
    const avgDailyTime = await Session.aggregate([
      matchStage,
      {
        $group: {
          _id: {
            date: {
              $dateToString: { format: "%Y-%m-%d", date: "$startTime" },
            },
            userId: "$userId",
          },
          dailyDuration: { $sum: "$duration" },
        },
      },
      {
        $group: {
          _id: null,
          avgDailyTimePerUser: { $avg: "$dailyDuration" },
        },
      },
    ]);

    // 4. Daily trend
    const dailyTrend = await Session.aggregate([
      matchStage,
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$startTime" },
          },
          sessions: { $sum: 1 },
          activeUsers: { $addToSet: "$userId" },
          avgDuration: { $avg: "$duration" },
          avgEvents: { $avg: "$totalEvents" },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id",
          sessions: 1,
          activeUsers: { $size: "$activeUsers" },
          avgDuration: { $round: ["$avgDuration", 1] },
          avgEvents: { $round: ["$avgEvents", 1] },
        },
      },
      { $sort: { date: 1 } },
    ]);

    return res.status(200).json({
      success: true,
      period: {
        from: fromDate.toISOString().split("T")[0],
        to: toDate.toISOString().split("T")[0],
      },
      overview: overview[0] || {
        totalSessions: 0,
        totalUsers: 0,
        avgSessionDuration: 0,
        avgEventsPerSession: 0,
        eventBreakdown: { screen_view: 0, tap: 0, scroll: 0, text_input: 0 },
      },
      activeUsers: {
        dau: dauResult.length,
        wau: wauResult.length,
        mau: mauResult.length,
        avgDailyTimePerUser: avgDailyTime[0]
          ? Math.round(avgDailyTime[0].avgDailyTimePerUser * 10) / 10
          : 0,
      },
      dailyTrend,
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

module.exports = {
  startOrEndSession,
  receiveEvents,
  getAnalyticsStats,
};
