const formulario = document.querySelector('#busca-jogos');
const resultados = document.querySelector('#resultados-jogos');
const estado = document.querySelector('#estado-busca');
const botao = formulario.querySelector('button');

const login = document.querySelector('#login');
const estadoLogin = document.querySelector('#estado-login');
const catalogo = document.querySelector('#catalogo');
const usuario = document.querySelector('#usuario');
const sair = document.querySelector('#sair');

if (window.firebase?.auth) {
  iniciarLogin();
} else {
  estadoLogin.textContent = 'Não foi possível carregar o login. Recarregue a página.';
}

function iniciarLogin() {
  const { apiKey, projectId } = login.dataset;
  const auth = window.firebase.initializeApp({ apiKey, projectId }).auth();
  const entrar = login.querySelector('button');

  auth.onAuthStateChanged((conta) => {
    login.hidden = Boolean(conta);
    catalogo.hidden = !conta;
    usuario.textContent = conta?.email || '';
    estadoLogin.textContent = '';
    resultados.replaceChildren();
    estado.textContent = '';
  });

  login.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    entrar.disabled = true;
    estadoLogin.textContent = 'Entrando…';
    try {
      await auth.signInWithEmailAndPassword(login.elements.email.value.trim(), login.elements.senha.value);
    } catch (erro) {
      estadoLogin.textContent = ['auth/invalid-credential', 'auth/invalid-login-credentials',
        'auth/user-not-found', 'auth/wrong-password', 'auth/invalid-email'].includes(erro.code)
        ? 'E-mail ou senha inválidos.'
        : 'Não foi possível entrar. Tente novamente.';
    } finally {
      login.elements.senha.value = '';
      entrar.disabled = false;
    }
  });

  sair.addEventListener('click', async () => {
    sair.disabled = true;
    try {
      await auth.signOut();
    } catch {
      estadoLogin.textContent = 'Não foi possível sair. Tente novamente.';
    } finally {
      sair.disabled = false;
    }
  });

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (auth.currentUser) buscarJogos(auth, auth.currentUser);
  });
}

async function buscarJogos(auth, conta) {
  const nome = formulario.elements.nome.value.trim();
  const parametros = new URLSearchParams({ nome });
  botao.disabled = true;
  resultados.replaceChildren();
  estado.textContent = 'Buscando jogos…';

  try {
    const token = await conta.getIdToken();
    const resposta = await fetch('/produtos?' + parametros, {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (resposta.status === 401 && auth.currentUser === conta) {
      await auth.signOut();
      estadoLogin.textContent = 'Entre novamente para acessar o catálogo.';
      return;
    }
    if (!resposta.ok) throw new Error('Falha na consulta');

    const jogos = await resposta.json();
    if (auth.currentUser !== conta) return;
    for (const jogo of jogos) {
      const item = document.createElement('li');
      const titulo = document.createElement('h2');
      const genero = document.createElement('p');
      const descricao = document.createElement('p');
      titulo.textContent = jogo.nome;
      genero.textContent = 'Gênero: ' + (jogo.genero || 'Não informado');
      descricao.textContent = jogo.descricao || 'Descrição não informada';
      item.append(titulo, genero, descricao);
      resultados.append(item);
    }
    estado.textContent = jogos.length ? '' : 'Nenhum jogo encontrado.';
  } catch {
    if (auth.currentUser === conta) {
      estado.textContent = 'Não foi possível consultar os jogos. Tente novamente.';
    }
  } finally {
    botao.disabled = false;
  }
}
