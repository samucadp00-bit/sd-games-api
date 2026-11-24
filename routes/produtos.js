import express from 'express';
import oracledb from 'oracledb';
import { consultar } from '../utils/oracle.js';
import { firebaseAuthMiddleware } from '../tools/firebase.js';

const router = express.Router();
router.get('/', firebaseAuthMiddleware, async (req, res) => {
  const { nome = '' } = req.query;
  if (typeof nome !== 'string' || nome.length > 100) {
    return res.status(400).json({ erro: 'Informe um nome de jogo de até 100 caracteres' });
  }

  try {
    const jogos = await consultar(`
      SELECT j.ID AS "id", j.NAME AS "nome", j.DESCRIPTION AS "descricao",
             j.PRICE AS "preco", g.NAME AS "genero"
      FROM PRODUCTS_JOGOS j
      LEFT JOIN CATEGORIES_GENEROS g ON g.ID = j.CATEGORY_ID
      WHERE :nome IS NULL OR INSTR(UPPER(j.NAME), UPPER(:nome)) > 0
      ORDER BY j.ID
    `, { fetchInfo: { descricao: { type: oracledb.STRING } } }, {
      nome: { val: nome.trim() || null, type: oracledb.STRING },
    });
    res.json(jogos);
  } catch (erro) {
    console.error('Consulta de produtos:', erro.code || erro.message);
    res.status(500).json({ erro: 'Erro ao buscar os produtos' });
  }
});
export default router;
