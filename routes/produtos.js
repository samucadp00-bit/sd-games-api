import express from 'express';
import oracledb from 'oracledb';
import { consultar, executar } from '../utils/oracle.js';
import { firebaseAuthMiddleware } from '../tools/firebase.js';

const router = express.Router();
router.use(firebaseAuthMiddleware);

router.get('/', async (req, res) => {
  const { nome = '' } = req.query;
  if (typeof nome !== 'string' || nome.length > 100) {
    return res.status(400).json({ erro: 'Informe um nome de jogo de até 100 caracteres' });
  }

  try {
    const jogos = await consultar(`
      SELECT j.ID AS "id", j.NAME AS "nome", j.DESCRIPTION AS "descricao",
             j.PLATFORM AS "plataforma", j.PRICE AS "preco", g.NAME AS "genero",
             TO_CHAR(j.RELEASE_DATE, 'DD/MM/YYYY') AS "dataLancamento",
             j.PHOTO AS "foto"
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

function exigirAdmin(req, res, next) {
  const administradores = (process.env.FIREBASE_ADMIN_UIDS || '').split(',').map(uid => uid.trim());
  if (!administradores.includes(req.usuarioFirebase.uid)) {
    return res.status(403).json({ erro: 'Operação reservada a administradores.' });
  }
  next();
}

function tratarErro(res, erro) {
  const codigo = erro.code || erro.name;
  if (codigo === 'ORA-02291') return res.status(400).json({ erro: 'Selecione uma categoria existente.' });
  if (codigo === 'ORA-02292') return res.status(409).json({ erro: 'O jogo está vinculado a outros registros.' });
  if (codigo === 'ORA-00001') return res.status(409).json({ erro: 'Já existe um registro com esses dados.' });
  console.error('CRUD de produtos:', codigo);
  return res.status(500).json({ erro: 'Não foi possível concluir a operação.' });
}

function jogoValido(jogo) {
  const { nome, descricao, plataforma, dataLancamento, preco, ativo, categoriaId } = jogo;
  if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 100 ||
      typeof descricao !== 'string' || descricao.length > 10000 ||
      typeof plataforma !== 'string' || plataforma.trim().length > 200 ||
      typeof preco !== 'number' || preco < 0 || preco > 99999999.99 ||
      !/^\d+(\.\d{1,2})?$/.test(String(preco)) ||
      typeof ativo !== 'boolean' || !Number.isSafeInteger(categoriaId) || categoriaId < 1 ||
      typeof dataLancamento !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(dataLancamento)) return false;
  const data = new Date(dataLancamento + 'T00:00:00Z');
  return !Number.isNaN(data.valueOf()) && data.toISOString().slice(0, 10) === dataLancamento;
}

function dadosJogo(jogo) {
  return {
    nome: jogo.nome.trim(),
    descricao: { val: jogo.descricao || null, type: oracledb.DB_TYPE_NCLOB },
    plataforma: jogo.plataforma.trim() || null,
    dataLancamento: jogo.dataLancamento,
    preco: jogo.preco,
    ativo: Number(jogo.ativo),
    categoriaId: jogo.categoriaId,
  };
}

router.get('/categorias', exigirAdmin, async (req, res) => {
  try {
    res.json(await consultar('SELECT ID AS "id", NAME AS "nome" FROM CATEGORIES_GENEROS ORDER BY NAME'));
  } catch (erro) {
    tratarErro(res, erro);
  }
});

router.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d{0,18}$/.test(id)) return res.status(400).json({ erro: 'ID inválido.' });
  next();
});

router.get('/:id', async (req, res) => {
  try {
    const [jogo] = await consultar(`
      SELECT TO_CHAR(j.ID) AS "id", j.NAME AS "nome", j.DESCRIPTION AS "descricao",
             j.PLATFORM AS "plataforma", TO_CHAR(j.RELEASE_DATE, 'YYYY-MM-DD') AS "dataLancamento",
             j.PRICE AS "preco", j.IS_ACTIVE AS "ativo", j.CATEGORY_ID AS "categoriaId",
             j.PHOTO AS "foto", g.NAME AS "genero"
      FROM PRODUCTS_JOGOS j LEFT JOIN CATEGORIES_GENEROS g ON g.ID = j.CATEGORY_ID
      WHERE j.ID = TO_NUMBER(:id)
    `, { fetchInfo: { descricao: { type: oracledb.STRING } } }, { id: req.params.id });
    if (!jogo) return res.status(404).json({ erro: 'Jogo não encontrado.' });
    res.json({ ...jogo, ativo: Boolean(jogo.ativo) });
  } catch (erro) {
    tratarErro(res, erro);
  }
});

router.post('/', exigirAdmin, async (req, res) => {
  if (!jogoValido(req.body || {})) return res.status(400).json({ erro: 'Confira os campos do jogo.' });
  try {
    const { outBinds } = await executar(`
      INSERT INTO PRODUCTS_JOGOS (NAME, DESCRIPTION, PLATFORM, RELEASE_DATE, PRICE, IS_ACTIVE, CATEGORY_ID)
      VALUES (:nome, :descricao, :plataforma, TO_DATE(:dataLancamento, 'YYYY-MM-DD'), :preco, :ativo, :categoriaId)
      RETURNING TO_CHAR(ID) INTO :novoId
    `, { autoCommit: true }, {
      ...dadosJogo(req.body),
      novoId: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 32 },
    });
    const [id] = outBinds.novoId;
    res.location('/produtos/' + id).status(201).json({ id });
  } catch (erro) {
    tratarErro(res, erro);
  }
});

router.put('/:id', exigirAdmin, async (req, res) => {
  if (!jogoValido(req.body || {})) return res.status(400).json({ erro: 'Confira os campos do jogo.' });
  try {
    const { rowsAffected } = await executar(`
      UPDATE PRODUCTS_JOGOS
      SET NAME = :nome, DESCRIPTION = :descricao, PLATFORM = :plataforma,
          RELEASE_DATE = TO_DATE(:dataLancamento, 'YYYY-MM-DD'), PRICE = :preco,
          IS_ACTIVE = :ativo, CATEGORY_ID = :categoriaId
      WHERE ID = TO_NUMBER(:id)
    `, { autoCommit: true }, { ...dadosJogo(req.body), id: req.params.id });
    if (!rowsAffected) return res.status(404).json({ erro: 'Jogo não encontrado.' });
    res.sendStatus(204);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

router.delete('/:id', exigirAdmin, async (req, res) => {
  try {
    const { rowsAffected } = await executar('DELETE FROM PRODUCTS_JOGOS WHERE ID = TO_NUMBER(:id)',
      { autoCommit: true }, { id: req.params.id });
    if (!rowsAffected) return res.status(404).json({ erro: 'Jogo não encontrado.' });
    res.sendStatus(204);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

export default router;
