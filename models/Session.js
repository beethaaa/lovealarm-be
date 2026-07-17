const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  sessionId: {
    type: String,
    required: true,
    unique: true,
  },
  startTime: {
    type: Date,
    required: true,
  },
  endTime: {
    type: Date,
  },
  duration: {
    type: Number, // in seconds
  },
  totalEvents: {
    type: Number,
    default: 0,
  },
  eventBreakdown: {
    screen_view: { type: Number, default: 0 },
    tap: { type: Number, default: 0 },
    scroll: { type: Number, default: 0 },
    text_input: { type: Number, default: 0 },
  },
});

module.exports = mongoose.model("Session", sessionSchema);
