
import express from 'express';
import { login } from '../controladores/authCtrl.js';

const router = express.Router();

router.post('/auth/login', login);

export default router;
