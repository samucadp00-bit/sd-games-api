import express from 'express';

const router = express.Router();
router.get('/', (req, res) => {
  const { FIREBASE_API_KEY: apiKey, FIREBASE_PROJECT_ID: projectId } = process.env;
  res.render('index', { title: 'SD Games', apiKey, projectId });
});
router.get('/health', (req, res) => res.json({ status: 'ok', sistema: 'SD Games API' }));
export default router;
