const express = require('express');
const validate = require('../middlewares/validate');
const auth = require('../middlewares/auth');
const authValidation = require('../validations/auth.validation');
const authController = require('../controllers/auth.controller');

const router = express.Router();

// Public routes
router.post('/register', validate(authValidation.register), authController.register);
router.post('/login', validate(authValidation.login), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Protected routes (require valid access token & session verification)
router.get('/profile', auth(), authController.getProfile);
router.post('/logout-all', auth(), authController.logoutAll);
router.get('/sessions', auth(), authController.getSessions);
router.delete('/sessions/:sessionId', auth(), validate(authValidation.revokeSession), authController.revokeSession);

module.exports = router;
