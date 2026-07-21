const mongoose = require("mongoose");
const { ROLE } = require("../constraints/role");
const { serverErrorMessageRes } = require("../helpers/serverErrorMessage");
const User = require("../models/User");
const Session = require("../models/Session");
const AnalyticsEvent = require("../models/AnalyticsEvent");
const CoupleMilestone = require("../models/CoupleMilestone");

function calculatePercentages(data) {
  const result = {};

  for (const key in data) {
    const total = data[key].reduce((sum, item) => sum + item.count, 0);

    result[key] = data[key].map((item) => ({
      ...item,
      percent:
        total === 0 ? 0 : Number(((item.count / total) * 100).toFixed(2)),
    }));
  }

  return result;
}

const getStatisticByGenderAgeMode = async (req, res) => {
  const ageBoundaries = [0, 18, 26, 35, 56];
  try {
    const counts = await User.aggregate([
      {
        $match: {
          roleKey: ROLE.USER.key,
        },
      },
      {
        $facet: {
          gender: [
            {
              $group: {
                _id: "$profile.gender",
                count: { $sum: 1 },
              },
            },
          ],
          mode: [
            {
              $group: {
                _id: "$mode",
                count: { $sum: 1 },
              },
            },
          ],
          age: [
            {
              $addFields: {
                age: {
                  $dateDiff: {
                    startDate: "$profile.birthday",
                    endDate: "$$NOW",
                    unit: "year",
                  },
                },
              },
            },
            {
              $bucket: {
                groupBy: "$age",
                boundaries: ageBoundaries,
                default: "Other",
                output: {
                  count: { $sum: 1 },
                },
              },
            },
          ],
        },
      },
    ]);

    res.status(200).json(calculatePercentages(counts[0]));
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

const getStatisticByUserNumber = async (req, res) => {
  // Thống kê số lượng user hoạt động hôm nay
  try {
    const users = await User.aggregate([
      {
        $facet: {
          users: [{ $match: {} }],
          activeUsers: [
            {
              $addFields: {
                days: {
                  $dateDiff: {
                    startDate: "$lastLogin",
                    endDate: "$$NOW",
                    unit: "day",
                  },
                },
              },
            },
            {
              $match: {
                days: {
                  $lte: 0,
                },
              },
            },
          ],
        },
      },
    ]);
    const totalUsers = users[0]["users"].length;
    const activeUsers = users[0]["activeUsers"].length;

    res.status(200).json({
      totalUsers,
      activeUsers,
      activePercent: Number(((activeUsers / totalUsers) * 100).toFixed(2)),
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/statistics/overview?from=2026-07-01&to=2026-07-31
const getOverviewStats = async (req, res) => {
  try {
    const { from, to } = req.query;
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();
    toDate.setHours(23, 59, 59, 999);

    const matchStage = {
      $match: {
        startTime: { $gte: fromDate, $lte: toDate },
        duration: { $ne: null },
      },
    };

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

    const now = new Date();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const tenMinutesAgo = new Date(now - 10 * 60 * 1000);

    const [onlineUsersResult, dauResult, wauResult, mauResult] = await Promise.all([
      Session.distinct("userId", {
        $or: [
          { endTime: { $exists: false } },
          { startTime: { $gte: tenMinutesAgo } }
        ]
      }),
      Session.distinct("userId", { startTime: { $gte: dayAgo } }),
      Session.distinct("userId", { startTime: { $gte: weekAgo } }),
      Session.distinct("userId", { startTime: { $gte: monthAgo } }),
    ]);

    const avgDailyTime = await Session.aggregate([
      matchStage,
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$startTime" } },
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

    const defaultAvatar = "https://i.pinimg.com/474x/52/17/11/5217111bf01e03621b31bfd2abbdbb6a.jpg?nii=t";
    const totalUploadedAvatars = await User.countDocuments({
      roleKey: ROLE.USER.key,
      avatarUrl: { $ne: defaultAvatar },
    });

    const totalSharedMoments = await CoupleMilestone.countDocuments({});
    const totalMomentImages = await CoupleMilestone.countDocuments({
      imageUrl: { $exists: true, $ne: null, $ne: "" }
    });

    const activeUsersInPeriod = await Session.distinct("userId", {
      startTime: { $gte: fromDate, $lte: toDate }
    });

    return res.status(200).json({
      success: true,
      period: {
        from: fromDate.toISOString().split("T")[0],
        to: toDate.toISOString().split("T")[0],
      },
      overview: {
        ...(overview[0] || {
          totalSessions: 0,
          totalUsers: 0,
          avgSessionDuration: 0,
          avgEventsPerSession: 0,
          eventBreakdown: { screen_view: 0, tap: 0, scroll: 0, text_input: 0 },
        }),
        totalUploadedAvatars,
        totalSharedMoments,
        totalMomentImages,
      },
      activeUsers: {
        online: onlineUsersResult.length,
        dau: dauResult.length,
        wau: wauResult.length,
        mau: mauResult.length,
        activeInPeriod: activeUsersInPeriod.length,
        avgDailyTimePerUser: avgDailyTime[0]
          ? Math.round(avgDailyTime[0].avgDailyTimePerUser * 10) / 10
          : 0,
      },
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/statistics/most-used?from=2026-07-01&to=2026-07-31
const getMostUsedStats = async (req, res) => {
  try {
    const { from, to } = req.query;
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();
    toDate.setHours(23, 59, 59, 999);

    const topScreens = await AnalyticsEvent.aggregate([
      { $match: { receivedAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: "$events" },
      { $match: { "events.type": "screen_view" } },
      { $group: { _id: "$events.screen", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $project: { screen: "$_id", count: 1, _id: 0 } },
    ]);

    const topTargets = await AnalyticsEvent.aggregate([
      { $match: { receivedAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: "$events" },
      { $match: { "events.type": "tap" } },
      { $group: { _id: { screen: "$events.screen", target: "$events.target" }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $project: { screen: "$_id.screen", target: "$_id.target", count: 1, _id: 0 } },
    ]);

    return res.status(200).json({
      success: true,
      period: {
        from: fromDate.toISOString().split("T")[0],
        to: toDate.toISOString().split("T")[0],
      },
      topScreens,
      topTargets,
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/statistics/users-events?from=2026-07-01&to=2026-07-31&userId=...&email=...
const getUserEventsStats = async (req, res) => {
  try {
    const { from, to, userId, email } = req.query;
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();
    toDate.setHours(23, 59, 59, 999);

    const matchStage = {
      $match: {
        startTime: { $gte: fromDate, $lte: toDate },
        duration: { $ne: null },
      },
    };

    if (userId) {
      matchStage.$match.userId = new mongoose.Types.ObjectId(userId);
    } else if (email) {
      const foundUser = await User.findOne({ email }).select("_id");
      if (foundUser) {
        matchStage.$match.userId = foundUser._id;
      } else {
        // If email provided but user not found, return empty lists immediately
        return res.status(200).json({
          success: true,
          period: {
            from: fromDate.toISOString().split("T")[0],
            to: toDate.toISOString().split("T")[0],
          },
          top5UsersByEvents: [],
          userEventsStats: [],
        });
      }
    }

    const userEventsStats = await Session.aggregate([
      matchStage,
      {
        $group: {
          _id: "$userId",
          totalSessions: { $sum: 1 },
          totalEvents: { $sum: "$totalEvents" },
          avgEventsPerSession: { $avg: "$totalEvents" },
          totalDuration: { $sum: "$duration" },
          avgDurationPerSession: { $avg: "$duration" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "userInfo",
        },
      },
      { $unwind: { path: "$userInfo", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          userId: "$_id",
          _id: 0,
          email: "$userInfo.email",
          name: "$userInfo.profile.name",
          totalSessions: 1,
          totalEvents: 1,
          avgEventsPerSession: { $round: ["$avgEventsPerSession", 1] },
          totalDuration: 1,
          avgDurationPerSession: { $round: ["$avgDurationPerSession", 1] },
        },
      },
      { $sort: { totalEvents: -1 } }
    ]);

    const top5UsersByEvents = userEventsStats.slice(0, 5);

    return res.status(200).json({
      success: true,
      period: {
        from: fromDate.toISOString().split("T")[0],
        to: toDate.toISOString().split("T")[0],
      },
      top5UsersByEvents,
      userEventsStats,
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/statistics/registered
const getRegisteredUsersStats = async (req, res) => {
  try {
    const registeredUsers = await User.find({ roleKey: ROLE.USER.key })
      .select("email profile.name active avatarUrl createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      registeredUsers,
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

// GET /api/statistics/daily-trend?from=2026-07-01&to=2026-07-31
const getDailyTrendStats = async (req, res) => {
  try {
    const { from, to } = req.query;
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();
    toDate.setHours(23, 59, 59, 999);

    const matchStage = {
      $match: {
        startTime: { $gte: fromDate, $lte: toDate },
        duration: { $ne: null },
      },
    };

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
      dailyTrend,
    });
  } catch (error) {
    serverErrorMessageRes(res, error);
  }
};

module.exports = {
  getStatisticByGenderAgeMode,
  getStatisticByUserNumber,
  getOverviewStats,
  getMostUsedStats,
  getUserEventsStats,
  getRegisteredUsersStats,
  getDailyTrendStats,
};
