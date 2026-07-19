const express = require("express");

const {
  startOrEndSession,
  receiveEvents,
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

module.exports = router;
