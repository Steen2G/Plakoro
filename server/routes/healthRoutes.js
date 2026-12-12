
const express = require('express');
const router = express.Router();

const {
    verificarEstado
} = require('../controllers/healthController');

router.get('/', verificarEstado);

module.exports = router;
