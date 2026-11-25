import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, initializeAuth, inMemoryPersistence } from 'firebase/auth';
import { getApps as getAdminApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

export async function criarUsuarioFirebase(email, senha) {
  const { FIREBASE_API_KEY: apiKey, FIREBASE_PROJECT_ID: projectId } = process.env;
  if (!apiKey || !projectId) throw new Error('Firebase sem configuração');
  const auth = getApps().length ? getAuth() :
    initializeAuth(initializeApp({ apiKey, projectId }), { persistence: inMemoryPersistence });
  const { user } = await createUserWithEmailAndPassword(auth, email, senha);
  return user.uid;
}

export async function firebaseAuthMiddleware(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '')?.[1];
  if (!token) return res.status(401).json({ erro: 'Entre para acessar o catálogo' });

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) return res.status(503).json({ erro: 'Login indisponível' });

  try {
    const app = getAdminApps()[0] || initializeAdminApp({ projectId });
    req.usuarioFirebase = await getAdminAuth(app).verifyIdToken(token);
  } catch (erro) {
    if (['auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired'].includes(erro.code)) {
      return res.status(401).json({ erro: 'Sessão inválida ou expirada' });
    }
    console.error('Validação de login:', erro.code || erro.name);
    return res.status(503).json({ erro: 'Login indisponível' });
  }

  next();
}
