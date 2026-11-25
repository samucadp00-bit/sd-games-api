# SD Games API

Use Node.js 24. Na pasta que contém package.json, execute no CMD:

    copy .env.example .env
    npm ci

No .env, copie os valores de user, password, connectString e walletPassword da conexão do seu server.js antigo para ORACLE_USER, ORACLE_PASSWORD, ORACLE_CONNECT_STRING e ORACLE_WALLET_PASSWORD. Confira a pasta em ORACLE_WALLET_DIR. A Wallet fica no computador.

    npm run teste:banco
    npm start

Abra http://localhost:3000 para a página inicial e /health para o estado do servidor. O teste do banco lista as colunas de usuários, clientes e jogos visíveis ao usuário Oracle conectado.

Para habilitar o login, ative E-mail/senha em Authentication no Firebase Console e preencha FIREBASE_API_KEY e FIREBASE_PROJECT_ID no .env com os valores da configuração do app Web desse projeto. Reinicie o servidor e entre na página inicial com uma conta desse projeto. Você pode criar uma conta de teste na aba Users do Firebase Console.

O cadastro opcional POST /users recebe email e senha no JSON e a chave API_KEY no cabeçalho api_key. Para consultar GET /produtos, envie um ID token do Firebase no cabeçalho Authorization no formato Bearer <token>. A página inicial faz isso automaticamente após o login. As consultas de jogos usam o Oracle.

Para executar a API em Docker com o mesmo .env e a Wallet local, use docker compose up --build.

## Publicar no Render

1. Envie o código para um repositório GitHub. Mantenha o `.env` e a Wallet fora do repositório.
2. No Render, crie um **Web Service**, conecte o repositório e selecione **Docker**. Configure `/health` como **Health Check Path**.
3. Em **Environment**, copie do `.env` local os valores de `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`, `ORACLE_WALLET_PASSWORD`, `FIREBASE_API_KEY` e `FIREBASE_PROJECT_ID`. Defina `ORACLE_WALLET_DIR` como `/etc/secrets`. Configure `API_KEY` se usar as rotas protegidas por essa chave.
4. Em **Secret Files**, crie `ewallet.pem` e `tnsnames.ora` e cole o conteúdo de cada arquivo da Wallet no campo correspondente. O Render disponibiliza os dois arquivos em `/etc/secrets` quando o container inicia.
5. Faça o deploy. Abra `/health`, depois entre na página inicial com uma conta do Firebase e busque um jogo para testar a conexão com o Oracle.

## Gerenciar jogos

Em **Firebase Console → Authentication → Users**, copie o UID de cada conta administradora. Crie `FIREBASE_ADMIN_UIDS` no `.env` local e, para produção, no painel do Render. Separe vários UIDs com vírgulas. Reinicie ou faça um novo deploy. Depois de entrar com uma dessas contas, a página mostra **Novo jogo** e, nos resultados, **Editar** e **Excluir**.

A API aceita o token do Firebase como Bearer. Qualquer conta autenticada pode consultar `GET /produtos` e `GET /produtos/:id`. Administradores também podem consultar `GET /produtos/categorias`, cadastrar com `POST /produtos`, editar com `PUT /produtos/:id` e excluir com `DELETE /produtos/:id`.

O JSON de cadastro e edição recebe `nome`, `descricao`, `plataforma`, `dataLancamento` no formato `AAAA-MM-DD`, `preco` numérico, `ativo` booleano e `categoriaId` numérico. Descrição e plataforma podem ser strings vazias.
