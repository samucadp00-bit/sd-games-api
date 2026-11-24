import express from 'express';
import { apiKeyMiddleware } from '../tools/index.js';
import { criarUsuarioFirebase } from '../tools/firebase.js';

export const usersRouter = express.Router();
usersRouter.get('/', (req, res) => res.json({ recurso: 'usuários' }));
usersRouter.get('/you', apiKeyMiddleware, (req, res) => res.json({ sistema: 'SD Games API' }));
usersRouter.post('/', apiKeyMiddleware, async (req, res) => {
  const { email, senha } = req.body || {};
  if (typeof email !== 'string' || !email || typeof senha !== 'string' || !senha) {
    return res.status(400).json({ erro: 'Informe email e senha' });
  }
  try {
    const id = await criarUsuarioFirebase(email, senha);
    res.status(201).json({ id });
  } catch (erro) {
    if (erro.code === 'auth/email-already-in-use') return res.sendStatus(409);
    if (['auth/weak-password', 'auth/invalid-email'].includes(erro.code)) return res.sendStatus(400);
    res.status(503).json({ erro: 'Cadastro Firebase indisponível' });
  }
});
