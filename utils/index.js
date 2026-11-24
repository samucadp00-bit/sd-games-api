import { version } from '../versao.js';

export function versionMiddleware(req, res, next) {
  res.set('X-API-Version', version);
  next();
}
