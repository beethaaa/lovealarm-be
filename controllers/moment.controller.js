const Moment = require("../models/Moment");
const Couple = require("../models/Couple");
const User = require("../models/User");
const { getIo } = require("../socket/socket");
const { pushToUser } = require("../services/pushNotification.service");
const { serverErrorMessageRes } = require("../helpers/serverErrorMessage");

const createMoment = async (req, res) => {
  try {
    const userId = req.userId;
    const { caption } = req.body;

    // 1. Find couple
    const couple = await Couple.findOne({ users: userId });
    if (!couple) {
      return res.status(400).json({ message: "You are not in Couple mode!" });
    }

    // 2. Validate file upload
    if (!req.file || !req.file.path) {
      return res.status(400).json({ message: "No image file provided!" });
    }

    // 3. Create moment
    const moment = new Moment({
      coupleId: couple._id,
      senderId: userId,
      imageUrl: req.file.path,
      caption: caption || "",
    });

    await moment.save();

    // Populate sender info for the response
    const populatedMoment = await Moment.findById(moment._id)
      .populate("senderId", "name avatarUrl profile")
      .lean();

    // 4. Find partner to notify
    const partnerId = couple.users.find((id) => id.toString() !== userId.toString());
    
    if (partnerId) {
      // 5. Emit socket event
      try {
        const io = getIo();
        io.to(partnerId.toString()).emit("moment:new", populatedMoment);
      } catch (socketErr) {
        console.error("Failed to emit socket notification for new moment:", socketErr.message);
      }

      // 6. Send push notification
      try {
        const sender = await User.findById(userId).select("profile.name").lean();
        const senderName = sender?.profile?.name || "Your partner";
        await pushToUser(partnerId, {
          title: "Khoảnh khắc yêu thương❤",
          body: `${senderName} vừa gửi một khoảnh khắc mới!`,
          data: {
            type: "new_moment",
            momentId: String(moment._id),
          },
        });
      } catch (pushErr) {
        console.error("Failed to send push notification for new moment:", pushErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      message: "Moment shared successfully!",
      moment: populatedMoment,
    });
  } catch (error) {
    return serverErrorMessageRes(res, error);
  }
};

const getCurrentMoments = async (req, res) => {
  try {
    const userId = req.userId;
    const { startOfHour, endOfHour } = req.query;

    // 1. Find couple
    const couple = await Couple.findOne({ users: userId });
    if (!couple) {
      return res.status(400).json({ message: "You are not in Couple mode!" });
    }

    // 2. Define range
    let startQueryDate;
    let endQueryDate;

    if (startOfHour && endOfHour) {
      startQueryDate = new Date(startOfHour);
      endQueryDate = new Date(endOfHour);
    } else {
      const now = new Date();
      startQueryDate = new Date(now);
      startQueryDate.setMinutes(0, 0, 0);
      endQueryDate = new Date(now);
      endQueryDate.setMinutes(59, 59, 999);
    }

    // 3. Find moments of the couple within the current hour slot
    const moments = await Moment.find({
      coupleId: couple._id,
      createdAt: { $gte: startQueryDate, $lte: endQueryDate },
    })
      .populate("senderId", "name avatarUrl profile")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      moments,
    });
  } catch (error) {
    return serverErrorMessageRes(res, error);
  }
};

const getMomentHistory = async (req, res) => {
  try {
    const userId = req.userId;

    // 1. Find couple
    const couple = await Couple.findOne({ users: userId });
    if (!couple) {
      return res.status(400).json({ message: "You are not in Couple mode!" });
    }

    // 2. Find all moments for the couple
    const moments = await Moment.find({ coupleId: couple._id })
      .populate("senderId", "name avatarUrl profile")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      moments,
    });
  } catch (error) {
    return serverErrorMessageRes(res, error);
  }
};

module.exports = {
  createMoment,
  getCurrentMoments,
  getMomentHistory,
};
