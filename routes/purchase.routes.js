const router = require('express').Router();
const controller = require('../controllers/purchase.controller');

router.get('/', controller.index);
router.get('/create', controller.showCreate);
router.post('/', controller.store);
router.get('/:id/edit', controller.showEdit);
router.put('/:id', controller.update);
router.post('/:id/cancel', controller.cancel);
router.delete('/:id', controller.destroy);

module.exports = router;
