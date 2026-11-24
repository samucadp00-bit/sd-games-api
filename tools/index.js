export function apiKeyMiddleware(req, res, next) {
  if (!process.env.API_KEY) return res.status(503).json({ erro: 'Configure API_KEY no servidor' });
  if (req.get('api_key') !== process.env.API_KEY) return res.sendStatus(401);
  next();
}
