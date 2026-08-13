const router = require('express').Router();
const controller = require('../controllers/purchase.controller');

router.get('/', controller.dashboard);

module.exports = router;
