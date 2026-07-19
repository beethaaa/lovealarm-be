const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const CoupleMilestoneSchema = new Schema(
  {
    coupleId: mongoose.Types.ObjectId,
    code: String,
    date: Date,
    nextCelebrate: Date,
    createdBy: mongoose.Types.ObjectId,
    imageUrl: String,
  },
  { timestamps: true },
);

module.exports = mongoose.model("CoupleMilestone", CoupleMilestoneSchema);
