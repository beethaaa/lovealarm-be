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

module.exports = {
  startOrEndSession,
  receiveEvents,
};
