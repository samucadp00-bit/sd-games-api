import oracledb from 'oracledb';

export async function consultar(sql, opcoes = {}, parametros = {}) {
  const { ORACLE_USER: user, ORACLE_PASSWORD: password, ORACLE_CONNECT_STRING: connectString,
    ORACLE_WALLET_DIR: walletLocation, ORACLE_WALLET_PASSWORD: walletPassword } = process.env;
  if (!user || !password || !connectString || !walletLocation || !walletPassword) {
    throw new Error('Preencha as configurações do Oracle no arquivo .env');
  }
  const conexao = await oracledb.getConnection({
    user, password, connectString, configDir: walletLocation, walletLocation, walletPassword
  });
  try {
    const resultado = await conexao.execute(sql, parametros, { outFormat: oracledb.OUT_FORMAT_OBJECT, ...opcoes });
    return resultado.rows;
  } finally {
    await conexao.close();
  }
}
