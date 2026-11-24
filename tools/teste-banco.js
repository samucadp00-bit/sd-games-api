import { consultar } from '../utils/oracle.js';

try {
  console.table(await consultar(`
    SELECT table_name AS tabela, column_name AS campo FROM user_tab_columns
    WHERE table_name IN ('AUTH_USER', 'CLIENTS_CLIENTES', 'PRODUCTS_JOGOS')
    ORDER BY table_name, column_id
  `));
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
