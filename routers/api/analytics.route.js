const express = require("express");
const verifyRoles = require("../../middlewares/roleMiddleware");
const { ROLE } = require("../../constraints/role");

const {
  startOrEndSession,
  receiveEvents,
  getAnalyticsStats,
} = require("../../controllers/analytics.controller");

const router = express.Router();

router.route("/session").post(
  // #swagger.tags = ['Analytics']
  // #swagger.summary = 'Start or end a user session'
  // #swagger.security = [{ "bearerAuth": [] }]
  startOrEndSession
);

router.route("/events").post(
  // #swagger.tags = ['Analytics']
  // #swagger.summary = 'Receive a batch of analytics events'
  // #swagger.security = [{ "bearerAuth": [] }]
  receiveEvents
);

router.route("/stats").get(
  // #swagger.tags = ['Analytics']
  // #swagger.summary = 'Get analytics statistics (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getAnalyticsStats
);

module.exports = router;
