const mongoose = require("mongoose");

const analyticsEventSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  sessionId: {
    type: String,
    required: true,
    index: true,
  },
  events: [
    {
      type: {
        type: String,
        enum: ["screen_view", "tap", "scroll", "text_input"],
        required: true,
      },
      screen: { type: String },
      target: { type: String },
      timestamp: { type: Date, required: true },
    },
  ],
  receivedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("AnalyticsEvent", analyticsEventSchema);
