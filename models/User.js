const mongoose = require("mongoose");
const { ROLE } = require("../constraints/role");
const { GENDER } = require("../constraints/gender");
const { MODE } = require("../constraints/mode");
const Schema = mongoose.Schema;
const Interest = require("./Interest.js");
const PersonalityTag = require("./PersonalityTag.js");

const UserSchema = new Schema(
  {
    email: {
      type: String,
      require,
      unique: true,
    },
    password: {
      type: String,
      require,
    },
    roleKey: {
      type: Number,
      default: ROLE.USER.key,
    },
    avatarUrl: {
      type: String,
      default:
        "https://i.pinimg.com/474x/52/17/11/5217111bf01e03621b31bfd2abbdbb6a.jpg?nii=t",
    },
    lastLogin: {
      type: Date,
      default: Date.now,
    },
    active: {
      type: Boolean,
      default: true,
    },
    location: {
      type: String,
    },
    profile: {
      name: { type: String, default: "" },
      gender: { type: Number, default: GENDER.MALE },
      birthday: { type: Date },
      interest: {
        type: [String],
        default: [],
      },
      personalityTags: {
        type: [String],
        default: [],
      },
    },

    setting: {
      bleScanEnabled: {
        type: Boolean,
        default: false,
      },
      vibrationEnabled: {
        type: Boolean,
        default: false,
      },
      companionModeEnabled: {
        type: Boolean,
        default: false,
      },
    },

    mode: { type: Number, default: MODE.SINGLE.key },

    vip: {
      isActive: {
        type: Boolean,
        default: false,
      },
      expiredAt: Date,
    },

    isFirstLogin: {
      type: Boolean,
      default: true,
    },
    loginCount: {
      type: Number,
      default: 0,
    },
    devices: [
      {
        deviceId: { type: String, required: true },
        fcmToken: { type: String, required: true },
        platform: { type: String, enum: ["android", "ios"] },
        lastActive: { type: Date, default: Date.now },
      },
    ],

    sessionVersion: { type: Number, default: 0 }, // invalidate old logins
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", UserSchema);
