import express from 'express';
import { apiKeyMiddleware } from '../tools/index.js';

export const usersRouter = express.Router();
usersRouter.get('/', (req, res) => res.json({ recurso: 'usuários' }));
usersRouter.get('/you', apiKeyMiddleware, (req, res) => res.json({ sistema: 'SD Games API' }));
