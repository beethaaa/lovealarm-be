const express = require("express");
const verifyRoles = require("../../middlewares/roleMiddleware");
const { ROLE } = require("../../constraints/role");

const {
  getStatisticByGenderAgeMode,
  getStatisticByUserNumber,
  getOverviewStats,
  getMostUsedStats,
  getUserEventsStats,
  getRegisteredUsersStats,
  getDailyTrendStats,
} = require("../../controllers/statistic.controller");
const router = express.Router();

router.route("/gender-age-mode").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get statistic group by age, gender, mode'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getStatisticByGenderAgeMode,
);
router.route("/active-users").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get statistic of active users'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getStatisticByUserNumber,
);
router.route("/overview").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get analytics overview statistics (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getOverviewStats,
);
router.route("/most-used").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get analytics most used screens and targets (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getMostUsedStats,
);
router.route("/users-events").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get analytics user-level events statistics (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getUserEventsStats,
);
router.route("/registered").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get analytics registered users list (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getRegisteredUsersStats,
);
router.route("/daily-trend").get(
  // #swagger.tags = ['Statistic']
  // #swagger.summary = 'Get analytics daily session trends (admin only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.ADMIN),
  getDailyTrendStats,
);

module.exports = router;
