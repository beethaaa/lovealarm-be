const express = require("express");
const verifyRoles = require("../../middlewares/roleMiddleware");
const { ROLE } = require("../../constraints/role");
const uploadCloud = require("../../middlewares/cloudinaryStorage");
const {
  createMoment,
  getCurrentMoments,
  getMomentHistory,
} = require("../../controllers/moment.controller");

const router = express.Router();

router.route("/").post(
  // #swagger.tags = ['Moments']
  // #swagger.summary = 'Upload and share a new moment with your partner'
  // #swagger.security = [{ "bearerAuth": [] }]
  /* #swagger.requestBody = {
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: {
              image: {
                type: 'string',
                format: 'binary',
                description: 'Moment selfie image file'
              },
              caption: {
                type: 'string',
                example: 'Meet a lovely puppy'
              }
            },
            required: ['image']
          }
        }
      }
  } */
  verifyRoles(ROLE.USER),
  uploadCloud.single("image"),
  createMoment,
);

router.route("/current").get(
  // #swagger.tags = ['Moments']
  // #swagger.summary = 'Get moments of the couple in the current hour slot'
  // #swagger.security = [{ "bearerAuth": [] }]
  /* #swagger.parameters['startOfHour'] = {
      in: 'query',
      description: 'Start of local hour (ISO Date String)',
      type: 'string'
  } */
  /* #swagger.parameters['endOfHour'] = {
      in: 'query',
      description: 'End of local hour (ISO Date String)',
      type: 'string'
  } */
  verifyRoles(ROLE.USER),
  getCurrentMoments,
);

router.route("/history").get(
  // #swagger.tags = ['Moments']
  // #swagger.summary = 'Get all moments history of the couple'
  // #swagger.security = [{ "bearerAuth": [] }]
  verifyRoles(ROLE.USER),
  getMomentHistory,
);

module.exports = router;
