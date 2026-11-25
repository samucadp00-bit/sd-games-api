const formulario = document.querySelector('#busca-jogos');
const resultados = document.querySelector('#resultados-jogos');
const estado = document.querySelector('#estado-busca');
const botao = formulario.querySelector('button');

const login = document.querySelector('#login');
const estadoLogin = document.querySelector('#estado-login');
const catalogo = document.querySelector('#catalogo');
const usuario = document.querySelector('#usuario');
const sair = document.querySelector('#sair');
const novo = document.querySelector('#novo-jogo');
const editor = document.querySelector('#edicao-jogo');
const estadoCadastro = document.querySelector('#estado-cadastro');
const salvar = editor.querySelector('button[type="submit"]');
const cancelar = document.querySelector('#cancelar-edicao');
const formatoPreco = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let jogoEmEdicao = null;

if (window.firebase?.auth) {
  iniciarLogin();
} else {
  estadoLogin.textContent = 'Não foi possível carregar o login. Recarregue a página.';
}

function iniciarLogin() {
  const { apiKey, projectId } = login.dataset;
  const auth = window.firebase.initializeApp({ apiKey, projectId }).auth();
  const entrar = login.querySelector('button');

  auth.onAuthStateChanged(async (conta) => {
    login.hidden = Boolean(conta);
    catalogo.hidden = !conta;
    usuario.textContent = conta?.email || '';
    estadoLogin.textContent = '';
    resultados.replaceChildren();
    estado.textContent = '';
    estadoCadastro.textContent = '';
    novo.hidden = true;
    editor.hidden = true;
    jogoEmEdicao = null;
    if (!conta) return;
    try {
      const token = await conta.getIdToken();
      const resposta = await fetch('/produtos/categorias', {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (resposta.status === 403) return;
      if (!resposta.ok) throw new Error();
      const categorias = await resposta.json();
      if (auth.currentUser !== conta) return;
      editor.elements.categoriaId.replaceChildren(new Option('Selecione um gênero', ''));
      for (const categoria of categorias) {
        editor.elements.categoriaId.add(new Option(categoria.nome, categoria.id));
      }
      novo.hidden = false;
      for (const acoes of resultados.querySelectorAll('.acoes-jogo')) acoes.hidden = false;
    } catch {
      if (auth.currentUser === conta) estadoCadastro.textContent = 'Não foi possível carregar as opções de gerenciamento.';
    }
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

  novo.addEventListener('click', () => abrirEditor());
  cancelar.addEventListener('click', () => { editor.hidden = true; });
  editor.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const conta = auth.currentUser;
    if (!conta || salvar.disabled) return;
    const campos = editor.elements;
    const id = jogoEmEdicao;
    salvar.disabled = true;
    cancelar.disabled = true;
    novo.disabled = true;
    estadoCadastro.textContent = 'Salvando…';
    try {
      const token = await conta.getIdToken();
      const resposta = await fetch(id ? '/produtos/' + id : '/produtos', {
        method: id ? 'PUT' : 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: campos.nome.value,
          descricao: campos.descricao.value,
          plataforma: campos.plataforma.value,
          dataLancamento: campos.dataLancamento.value,
          preco: campos.preco.valueAsNumber,
          categoriaId: Number(campos.categoriaId.value),
          ativo: campos.ativo.checked,
        }),
      });
      if (!resposta.ok) throw new Error((await resposta.json()).erro);
      if (auth.currentUser !== conta) return;
      editor.hidden = true;
      estadoCadastro.textContent = id ? 'Jogo atualizado.' : 'Jogo cadastrado.';
      await buscarJogos(auth, conta);
    } catch (erro) {
      if (auth.currentUser === conta) estadoCadastro.textContent = erro.message || 'Não foi possível salvar.';
    } finally {
      salvar.disabled = false;
      cancelar.disabled = false;
      novo.disabled = false;
    }
  });
}

function abrirEditor(jogo) {
  editor.reset();
  jogoEmEdicao = jogo?.id ?? null;
  document.querySelector('#titulo-edicao').textContent = jogo ? 'Editar jogo' : 'Novo jogo';
  if (jogo) {
    for (const campo of ['nome', 'descricao', 'plataforma', 'dataLancamento', 'preco', 'categoriaId']) {
      editor.elements[campo].value = jogo[campo] ?? '';
    }
    editor.elements.ativo.checked = jogo.ativo;
  }
  estadoCadastro.textContent = '';
  editor.hidden = false;
  editor.elements.nome.focus();
}

function acoesDoJogo(auth, conta, jogo) {
  const acoes = document.createElement('div');
  acoes.className = 'acoes-jogo';
  acoes.hidden = novo.hidden;
  for (const [texto, metodo] of [['Editar', 'GET'], ['Excluir', 'DELETE']]) {
    const acao = document.createElement('button');
    acao.type = 'button';
    acao.textContent = texto;
    acao.addEventListener('click', async () => {
      if (auth.currentUser !== conta || salvar.disabled) return;
      if (metodo === 'DELETE' && !window.confirm('Excluir o jogo ' + jogo.nome + '?')) return;
      acao.disabled = true;
      try {
        const token = await conta.getIdToken();
        const resposta = await fetch('/produtos/' + encodeURIComponent(jogo.id), {
          method: metodo,
          headers: { Authorization: 'Bearer ' + token },
        });
        if (!resposta.ok) throw new Error((await resposta.json()).erro);
        if (auth.currentUser !== conta) return;
        if (metodo === 'GET') {
          const dados = await resposta.json();
          if (auth.currentUser === conta && !salvar.disabled) abrirEditor(dados);
        } else {
          if (String(jogoEmEdicao) === String(jogo.id)) editor.hidden = true;
          estadoCadastro.textContent = 'Jogo excluído.';
          await buscarJogos(auth, conta);
        }
      } catch (erro) {
        if (auth.currentUser === conta) estadoCadastro.textContent = erro.message || 'Não foi possível concluir a operação.';
      } finally {
        acao.disabled = false;
      }
    });
    acoes.append(acao);
  }
  return acoes;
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
      const plataforma = document.createElement('p');
      const preco = document.createElement('p');
      const lancamento = document.createElement('p');
      const descricao = document.createElement('p');
      titulo.textContent = jogo.nome;
      plataforma.textContent = 'Plataforma: ' + (jogo.plataforma || 'Não informada');
      preco.textContent = 'Preço: ' + (jogo.preco == null ? 'Não informado' : formatoPreco.format(jogo.preco));
      genero.textContent = 'Gênero: ' + (jogo.genero || 'Não informado');
      descricao.textContent = jogo.descricao || 'Descrição não informada';
      lancamento.textContent = 'Lançamento: ' + (jogo.dataLancamento || 'Não informado');
      item.append(titulo);
      if (typeof jogo.foto === 'string' && /^covers\/[\w.-]+\.webp$/i.test(jogo.foto)) {
        const capa = document.createElement('img');
        capa.className = 'capa-jogo';
        capa.alt = 'Capa de ' + jogo.nome;
        capa.loading = 'lazy';
        capa.addEventListener('error', () => capa.remove(), { once: true });
        capa.src = '/' + jogo.foto;
        item.append(capa);
      }
      item.append(genero, plataforma, preco, lancamento, descricao, acoesDoJogo(auth, conta, jogo));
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
