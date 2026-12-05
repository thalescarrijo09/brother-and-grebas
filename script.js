// ===== FIREBASE IMPORTS =====
import {
  getFirestore, collection, addDoc, doc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp,
  getDocs, getDoc, setDoc, where, writeBatch, arrayRemove
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";


// ===== CONFIG FIREBASE =====
const firebaseConfig = {
  apiKey: "AIzaSyBiZmlRBN7kTnnsgwdXEcRN0pGwWNWBSt8",
  authDomain: "brothers-e-grebas.firebaseapp.com",
  projectId: "brothers-e-grebas",
  storageBucket: "brothers-e-grebas.firebasestorage.app",
  messagingSenderId: "232784475371",
  appId: "1:232784475371:web:9bc1492aeccb4b7c953aae"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ===== CONFIG ADMIN =====
const ADMIN_UID = "k3M4PRRdjaXxm2VbNGOyNsR6HoF2";

// ===== CONFIG IMGBB =====
const IMGBB_API_KEY = "b720bed751ebd8db5cf2d61b47abb2ba";
const IMGBB_URL = "https://api.imgbb.com/1/upload";

// ===== ESTADO =====
let currentUser = null;
let isAdmin = false;
let membros = [];
let duplas = [];
let churrascos = [];
let ofensas = [];
let unsubscribes = [];
let _relatorioRegistros = [];
let _relatorioCarregado = false;

// ===== LOGIN =====
const formLogin = document.getElementById('form-login');
const telaLogin = document.getElementById('tela-login');
const appContainer = document.getElementById('app-container');
const loginErro = document.getElementById('login-erro');

formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const senha = document.getElementById('login-senha').value;
  loginErro.textContent = '';
  try {
    await signInWithEmailAndPassword(auth, email, senha);
  } catch (err) {
    console.error(err);
    const msgs = {
      'auth/invalid-credential': 'Email ou senha incorretos',
      'auth/user-not-found': 'Usuário não cadastrado',
      'auth/wrong-password': 'Senha incorreta',
      'auth/invalid-email': 'Email inválido',
      'auth/too-many-requests': 'Muitas tentativas. Tenta mais tarde.'
    };
    loginErro.textContent = msgs[err.code] || 'Erro ao entrar. Tenta de novo.';
  }
});

// ===== LOGOUT =====
document.getElementById('btn-logout').addEventListener('click', async () => {
  if (!confirm('Sair da conta?')) return;
  await signOut(auth);
});

onAuthStateChanged(auth, (user) => {
  unsubscribes.forEach(u => u && u());
  unsubscribes = [];

  if (user) {
    currentUser = user;
    isAdmin = user.uid === ADMIN_UID;

    telaLogin.classList.add('hidden');
    appContainer.classList.remove('hidden');

    const nomeExibido = user.displayName || user.email.split('@')[0];
    document.getElementById('user-nome').textContent = `👤 ${nomeExibido}`;

    const badge = document.getElementById('user-badge');
    if (isAdmin) badge.classList.remove('hidden');
    else badge.classList.add('hidden');

    document.querySelectorAll('.admin-only').forEach(el => {
      if (isAdmin) el.classList.remove('hidden');
      else el.classList.add('hidden');
    });

    iniciarListeners();
    formLogin.reset();
  } else {
    currentUser = null;
    isAdmin = false;
    _relatorioRegistros = [];
    _relatorioCarregado = false;
    telaLogin.classList.remove('hidden');
    appContainer.classList.add('hidden');
  }
});

// ===== NAVEGAÇÃO DE ABAS =====
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');

    if (btn.dataset.tab === 'relatorio' && isAdmin && !_relatorioCarregado) {
      carregarRelatorio();
    }
  });
});

// ===== HELPERS =====
function nomeAtual() {
  if (!currentUser) return 'Anônimo';
  return currentUser.displayName || currentUser.email.split('@')[0];
}

async function registrarLog(tipo, acao, detalhes = '') {
  try {
    if (!currentUser) return;
    await addDoc(collection(db, 'logs'), {
      tipo,
      acao,
      detalhes,
      autor: nomeAtual(),
      uid: currentUser.uid,
      criadoEm: serverTimestamp()
    });
  } catch (err) {
    // Não interrompe a operação principal caso as regras do Firestore ainda não liberem a coleção 'logs'
    console.warn('Aviso ao registrar log:', err);
  }
}

async function uploadImagemImgBB(arquivo) {
  const formData = new FormData();
  formData.append('image', arquivo);
  const response = await fetch(`${IMGBB_URL}?key=${IMGBB_API_KEY}`, {
    method: 'POST',
    body: formData
  });
  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error?.message || 'Erro no upload da imagem');
  }
  return result.data.url;
}

// ===== LISTENERS =====
function iniciarListeners() {
  unsubscribes.push(onSnapshot(collection(db, 'membros'), (snap) => {
    membros = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderMembrosAdmin();
    renderSelectMembrosDupla();
    renderSelectResponsavel();
    renderSelectPresenca();
    renderRankings();
    renderHome();
  }));

  unsubscribes.push(onSnapshot(collection(db, 'duplas'), (snap) => {
    duplas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderDuplasAdmin();
    renderSelectResponsavel();
    renderRankings();
    renderHome();
  }));

  unsubscribes.push(onSnapshot(query(collection(db, 'churrascos'), orderBy('data', 'asc')), (snap) => {
    churrascos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAgenda();
    renderHistorico();
    renderSelectPresenca();
    renderRankings();
    renderHome();
  }));

  // Financeiro: doc fixo config/financeiro
  unsubscribes.push(onSnapshot(doc(db, 'config', 'financeiro'), (snap) => {
    const dados = snap.exists() ? snap.data() : null;
    renderFinanceiroHome(dados);
    renderFinanceiroAdmin(dados);
  }));

  carregarFotos();
  renderAniversarios();

}

// ===== CADASTRAR USUÁRIO (CONTA + MEMBRO) — SÓ ADMIN =====
document.getElementById('form-usuario').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isAdmin) { alert('🚫 Só o admin pode cadastrar usuários!'); return; }

  const nome   = document.getElementById('usuario-nome').value.trim();
  const email  = document.getElementById('usuario-email').value.trim();
  const senha  = document.getElementById('usuario-senha').value;
  const status = document.getElementById('usuario-status');
  if (!nome || !email || !senha) return;

  status.style.color = '#ff7a33';
  status.textContent = '⏳ Criando conta...';

  const secApp  = initializeApp(firebaseConfig, 'secundario-' + Date.now());
  const secAuth = getAuth(secApp);

  try {
    const cred = await createUserWithEmailAndPassword(secAuth, email, senha);
    const novoUid = cred.user.uid;

    await addDoc(collection(db, 'membros'), {
      nome,
      uid: novoUid,
      email,
      criadoPor: currentUser.uid,
      criadoEm: serverTimestamp()
    });
    await registrarLog('membro', 'Criado', `${nome} (${email})`);

    status.style.color = '#7aff7a';
    status.textContent = '✅ Conta e membro criados!';
    e.target.reset();
  } catch (err) {
    console.error(err);
    const msgs = {
      'auth/email-already-in-use': 'Esse email já tem conta.',
      'auth/invalid-email': 'Email inválido.',
      'auth/weak-password': 'Senha fraca (mínimo 6 caracteres).'
    };
    status.style.color = '#ff7a33';
    status.textContent = '❌ ' + (msgs[err.code] || err.message);
  } finally {
    await signOut(secAuth).catch(() => {});
    await deleteApp(secApp).catch(() => {});
  }
});

// ===== CADASTRAR DUPLA — SÓ ADMIN =====
function renderSelectMembrosDupla() {
  const s1 = document.getElementById('dupla-membro1');
  const s2 = document.getElementById('dupla-membro2');
  if (!s1 || !s2) return;
  const opcoes = membros.map(m => `<option value="${m.id}">${escapeHtml(m.nome)}</option>`).join('');
  s1.innerHTML = '<option value="">Membro 1...</option>' + opcoes;
  s2.innerHTML = '<option value="">Membro 2...</option>' + opcoes;
}

document.getElementById('form-dupla').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isAdmin) { alert('🚫 Só o admin pode cadastrar casais!'); return; }

  const id1 = document.getElementById('dupla-membro1').value;
  const id2 = document.getElementById('dupla-membro2').value;
  const status = document.getElementById('dupla-status');

  if (!id1 || !id2) { status.textContent = '❌ Escolha os dois membros.'; return; }
  if (id1 === id2) { status.textContent = '❌ O casal precisa de dois membros diferentes.'; return; }

  const m1 = membros.find(m => m.id === id1);
  const m2 = membros.find(m => m.id === id2);
  const nomeDupla = `${m1.nome} & ${m2.nome}`;

  // Evita dupla repetida (mesma combinação, em qualquer ordem)
  const jaExiste = duplas.some(d =>
    (d.membro1Id === id1 && d.membro2Id === id2) ||
    (d.membro1Id === id2 && d.membro2Id === id1)
  );
  if (jaExiste) { status.textContent = '❌ Essa casal já existe.'; return; }

  try {
    await addDoc(collection(db, 'duplas'), {
      nome: nomeDupla,
      membro1Id: id1, membro1Nome: m1.nome,
      membro2Id: id2, membro2Nome: m2.nome,
      criadoPor: currentUser.uid,
      criadoEm: serverTimestamp()
    });
    await registrarLog('dupla', 'Criada', nomeDupla);
    status.style.color = '#7aff7a';
    status.textContent = '✅ Casal criado!';
    e.target.reset();
  } catch (err) {
    console.error(err);
    status.style.color = '#ff7a33';
    status.textContent = '❌ ' + err.message;
  }
});

function renderDuplasAdmin() {
  const lista = document.getElementById('lista-duplas-admin');
  if (!lista) return;
  if (!isAdmin) { lista.innerHTML = ''; return; }
  if (!duplas.length) {
    lista.innerHTML = '<p class="hint">Nenhum casal cadastrado.</p>';
    return;
  }
  lista.innerHTML = duplas.map(d => `
    <div class="evento-item" style="display:flex;justify-content:space-between;align-items:center;">
      <span>👥 <strong>${escapeHtml(d.nome)}</strong></span>
      <button class="btn-excluir" onclick="excluirDupla('${d.id}')">🗑️ Excluir</button>
    </div>
  `).join('');
}

window.excluirDupla = async (duplaId) => {
  if (!isAdmin) return alert('🚫 Só admin.');
  const d = duplas.find(x => x.id === duplaId);
  if (!d) return;
  if (!confirm(`Excluir o casal "${d.nome}"?\n\nOs churrascos já realizados por ela continuam no histórico e no ranking.`)) return;
  try {
    await deleteDoc(doc(db, 'duplas', duplaId));
    await registrarLog('dupla', 'Excluída', d.nome);
  } catch (err) {
    console.error(err);
    alert('Erro: ' + err.message);
  }
};

// ===== LISTA DE MEMBROS COM EXCLUSÃO (SÓ ADMIN) =====
function renderMembrosAdmin() {
  const lista = document.getElementById('lista-membros-admin');
  if (!lista) return;
  if (!isAdmin) { lista.innerHTML = ''; return; }
  if (!membros.length) {
    lista.innerHTML = '<p class="hint">Nenhum membro cadastrado.</p>';
    return;
  }
  lista.innerHTML = membros.map(m => `
    <div class="evento-item" style="display:flex;justify-content:space-between;align-items:center;">
      <span>👤 <strong>${escapeHtml(m.nome)}</strong>${m.email ? ` <span style="opacity:.6;font-size:.85rem;">(${escapeHtml(m.email)})</span>` : ''}${m.uid ? '' : ' <span style="opacity:.5;font-size:.75rem;">[sem login]</span>'}</span>
      <button class="btn-excluir" onclick="excluirDadosMembro('${m.id}')">🗑️ Excluir dados</button>
    </div>
  `).join('');
}

window.excluirDadosMembro = async (membroId) => {
  if (!isAdmin) return alert('🚫 Só admin.');
  const m = membros.find(x => x.id === membroId);
  if (!m) return;

  const aviso = m.uid
    ? `Excluir "${m.nome}" e TODOS os dados dele (ofensas, comentários, presença)?\n\n⚠️ O LOGIN continua no console do Firebase. Remova manualmente lá.\n\nOs casais que incluem esse membro também serão apagadas.`
    : `Excluir "${m.nome}" e os dados de presença dele?\n\nOs casais que incluem esse membro também serão apagadas.`;
  if (!confirm(aviso)) return;

  try {
    // 1) Remove a presença desse membro de todos os churrascos
    const churrasSnap = await getDocs(collection(db, 'churrascos'));
    const batch = writeBatch(db);
    churrasSnap.forEach(cDoc => {
      const c = cDoc.data();
      if ((c.presentes || []).includes(membroId)) {
        batch.update(cDoc.ref, { presentes: arrayRemove(membroId) });
      }
    });
    await batch.commit();

    // 2) Apaga duplas que contenham esse membro
    const duplasDoMembro = duplas.filter(d => d.membro1Id === membroId || d.membro2Id === membroId);
    for (const d of duplasDoMembro) {
      await deleteDoc(doc(db, 'duplas', d.id));
    }

    // 3) Se tiver uid, apaga ofensas e comentários do usuário
    if (m.uid) {
      const ofensasSnap = await getDocs(
        query(collection(db, 'ofensas'), where('uid', '==', m.uid))
      );
      for (const ofDoc of ofensasSnap.docs) {
        const comSnap = await getDocs(collection(db, 'ofensas', ofDoc.id, 'comentarios'));
        for (const com of comSnap.docs) {
          await deleteDoc(doc(db, 'ofensas', ofDoc.id, 'comentarios', com.id));
        }
        await deleteDoc(doc(db, 'ofensas', ofDoc.id));
      }
    }

    // 4) Apaga o documento do membro
    await deleteDoc(doc(db, 'membros', membroId));
    await registrarLog('membro', 'Excluído', `${m.nome}${m.email ? ` (${m.email})` : ''}`);

    alert('✅ Dados do membro excluídos. Lembra de remover o login no console do Firebase.');
  } catch (err) {
    console.error('Erro ao excluir dados do membro:', err);
    alert('Erro: ' + err.message);
  }
};

// ===== SELECT DE RESPONSÁVEL (DUPLAS + MEMBROS AVULSOS) =====
function renderSelectResponsavel() {
  const sel = document.getElementById('churrasco-responsavel');
  if (!sel) return;
  const optDuplas = duplas.length
    ? `<optgroup label="👥 Casais">${duplas.map(d => `<option value="dupla:${d.id}">${escapeHtml(d.nome)}</option>`).join('')}</optgroup>`
    : '';
  const optMembros = membros.length
    ? `<optgroup label="👤 Avulsos">${membros.map(m => `<option value="membro:${m.id}">${escapeHtml(m.nome)}</option>`).join('')}</optgroup>`
    : '';
  sel.innerHTML = '<option value="">Churrasqueiro responsável...</option>' + optDuplas + optMembros;
}

// ===== AGENDA =====
document.getElementById('form-agenda').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = document.getElementById('churrasco-data').value;
  const valorResp = document.getElementById('churrasco-responsavel').value; // "dupla:id" ou "membro:id"
  const obs = document.getElementById('churrasco-obs').value.trim();

  if (!valorResp) { alert('Escolha o churrasqueiro responsável.'); return; }

  const [tipo, idResp] = valorResp.split(':');
  let nomeResp = 'Desconhecido';
  if (tipo === 'dupla') {
    const d = duplas.find(x => x.id === idResp);
    nomeResp = d ? d.nome : 'Casal removido';
  } else {
    const m = membros.find(x => x.id === idResp);
    nomeResp = m ? m.nome : 'Membro removido';
  }

  await addDoc(collection(db, 'churrascos'), {
    data,
    responsavelTipo: tipo,            // "dupla" ou "membro"
    responsavelId: idResp,
    responsavelNome: nomeResp,
    obs,
    realizado: false,
    presentes: [],
    criadoPor: currentUser.uid,
    criadoPorNome: nomeAtual(),
    criadoEm: serverTimestamp()
  });
  await registrarLog('churrasco', 'Agendado', `Data ${formatarData(data)} — ${nomeResp}${obs ? ` | ${obs}` : ''}`);
  e.target.reset();
  alert('🔥 Churrasco agendado!');
});

// ===== AGENDA (paginado) =====
function renderAgenda() {
  const hoje = new Date().toISOString().split('T')[0];
  const proximos = churrascos.filter(c => !c.realizado && c.data >= hoje);
  const lista = document.getElementById('lista-agenda');
  if (!proximos.length) {
    lista.innerHTML = '<p class="hint">Nenhum churrasco agendado. Bora marcar um!</p>';
    paginar('lista-agenda', [], () => '');
    return;
  }
  paginar('lista-agenda', proximos, c => {
    const podeExcluir = isAdmin || c.criadoPor === currentUser.uid;
    return `
      <div class="evento-item">
        <div class="data">📅 ${formatarData(c.data)}</div>
        <div class="info">🔥 Churrasqueiro: <strong>${escapeHtml(c.responsavelNome)}</strong></div>
        ${c.obs ? `<div class="info">📝 ${escapeHtml(c.obs)}</div>` : ''}
        ${c.criadoPorNome ? `<div class="info" style="font-size:0.8rem;opacity:0.7;">— agendado por ${escapeHtml(c.criadoPorNome)}</div>` : ''}
        ${podeExcluir ? `<button class="btn-excluir" onclick="excluirChurrasco('${c.id}')">🗑️ Excluir</button>` : ''}
      </div>
    `;
  });
}


// ===== HISTÓRICO (paginado) =====
function renderHistorico() {
  const realizados = churrascos.filter(c => c.realizado).reverse();
  const lista = document.getElementById('lista-historico');
  if (!realizados.length) {
    lista.innerHTML = '<p class="hint">Nenhum churrasco realizado ainda.</p>';
    paginar('lista-historico', [], () => '');
    return;
  }
  paginar('lista-historico', realizados, c => {
    const presentesNomes = (c.presentes || []).map(id => {
      const m = membros.find(x => x.id === id);
      return m ? m.nome : '?';
    }).join(', ');
    const podeExcluir = isAdmin || c.criadoPor === currentUser.uid;
    return `
      <div class="evento-item">
        <div class="data">✅ ${formatarData(c.data)}</div>
        <div class="info">🔥 ${escapeHtml(c.responsavelNome)}</div>
        <div class="info">👥 Presentes (${(c.presentes||[]).length}): ${escapeHtml(presentesNomes) || '—'}</div>
        ${podeExcluir ? `<button class="btn-excluir" onclick="excluirChurrasco('${c.id}')">🗑️ Excluir</button>` : ''}
      </div>
    `;
  });
}

window.excluirChurrasco = async (id) => {
  const c = churrascos.find(x => x.id === id);
  if (!c) return;
  if (!isAdmin && c.criadoPor !== currentUser.uid) {
    return alert('🚫 Só quem criou (ou o admin) pode excluir');
  }
  if (!confirm('Excluir este churrasco?')) return;
  await deleteDoc(doc(db, 'churrascos', id));
  await registrarLog('churrasco', 'Excluído', `Data ${formatarData(c.data)} — ${c.responsavelNome}`);
};

// ===== PRESENÇA (POR MEMBRO) =====
function renderSelectPresenca() {
  const sel = document.getElementById('select-churrasco-presenca');
  if (!sel) return;
  const naoRealizados = churrascos.filter(c => !c.realizado);
  sel.innerHTML = '<option value="">Selecione o churrasco...</option>' +
    naoRealizados.map(c => `<option value="${c.id}">${formatarData(c.data)} — ${escapeHtml(c.responsavelNome)}</option>`).join('');
}

document.getElementById('select-churrasco-presenca').addEventListener('change', (e) => {
  const id = e.target.value;
  const div = document.getElementById('lista-presenca-membros');
  const btn = document.getElementById('btn-salvar-presenca');
  if (!id) { div.innerHTML = ''; btn.classList.add('hidden'); return; }
  const churrasco = churrascos.find(c => c.id === id);
  const presentes = churrasco.presentes || [];
  div.innerHTML = membros.map(m => `
    <div class="presenca-item">
      <input type="checkbox" id="pres-${m.id}" value="${m.id}" ${presentes.includes(m.id) ? 'checked' : ''} />
      <label for="pres-${m.id}">${escapeHtml(m.nome)}</label>
    </div>
  `).join('') || '<p class="hint">Cadastre membros primeiro.</p>';
  btn.classList.remove('hidden');
  btn.dataset.churrascoId = id;
});

document.getElementById('btn-salvar-presenca').addEventListener('click', async () => {
  const id = document.getElementById('btn-salvar-presenca').dataset.churrascoId;
  if (!id) return;
  const churrasco = churrascos.find(c => c.id === id);
  const presentes = Array.from(document.querySelectorAll('#lista-presenca-membros input:checked')).map(i => i.value);
  if (!confirm('Salvar presença e marcar churrasco como REALIZADO?')) return;
  await updateDoc(doc(db, 'churrascos', id), {
    presentes,
    realizado: true,
    atualizadoEm: serverTimestamp(),
    finalizadoPor: nomeAtual()
  });
  await registrarLog(
    'churrasco',
    'Presença salva / Realizado',
    `${churrasco ? `Data ${formatarData(churrasco.data)} — ${churrasco.responsavelNome}` : id} (${presentes.length} presentes)`
  );
  alert('✅ Presença salva! Rankings atualizados.');
  document.getElementById('select-churrasco-presenca').value = '';
  document.getElementById('lista-presenca-membros').innerHTML = '';
  document.getElementById('btn-salvar-presenca').classList.add('hidden');
});

// ===== RANKINGS (paginado) =====
function renderRankings() {
  const realizados = churrascos.filter(c => c.realizado);
  const totalRealizados = realizados.length;

  const contagemChurras = {};
  realizados.forEach(c => {
    const tipo = c.responsavelTipo || 'membro';
    const chave = `${tipo}:${c.responsavelId}`;
    if (!contagemChurras[chave]) contagemChurras[chave] = { nome: c.responsavelNome || '?', total: 0 };
    contagemChurras[chave].total += 1;
  });
  const rankingChurras = Object.values(contagemChurras).sort((a, b) => b.total - a.total);

  const listaRank = document.getElementById('lista-ranking');
  if (listaRank) {
    if (!rankingChurras.length) {
      listaRank.innerHTML = '<p class="hint">Sem dados ainda.</p>';
      paginar('lista-ranking', [], () => '');
    } else {
      paginar('lista-ranking', rankingChurras, r =>
        `<li><span class="nome">${escapeHtml(r.nome)}</span><span class="valor">${r.total} 🔥</span></li>`
      );
    }
  }

  const contagemFaltas = {};
  realizados.forEach(c => {
    const presentes = c.presentes || [];
    membros.forEach(m => {
      if (!presentes.includes(m.id)) contagemFaltas[m.id] = (contagemFaltas[m.id] || 0) + 1;
    });
  });
  const rankingSumido = membros.map(m => ({
    nome: m.nome, faltas: contagemFaltas[m.id] || 0, total: totalRealizados
  })).sort((a, b) => b.faltas - a.faltas);

  const listaSumido = document.getElementById('lista-sumido');
  if (listaSumido) {
    if (!rankingSumido.length || !totalRealizados) {
      listaSumido.innerHTML = '<p class="hint">Sem churrascos realizados ainda.</p>';
      paginar('lista-sumido', [], () => '');
    } else {
      paginar('lista-sumido', rankingSumido, r =>
        `<li><span class="nome">${escapeHtml(r.nome)}</span><span class="valor">${r.faltas}/${r.total} 👻</span></li>`
      );
    }
  }
}


// ===== HOME =====
function renderHome() {
  const hoje = new Date().toISOString().split('T')[0];
  const proximos = churrascos.filter(c => !c.realizado && c.data >= hoje);
  const prox = proximos[0];
  const divProx = document.getElementById('proximo-churrasco');
  if (divProx) divProx.innerHTML = prox
    ? `<div class="evento-item" style="margin:0;">
         <div class="data">📅 ${formatarData(prox.data)}</div>
         <div class="info">🔥 Churrasqueiro: <strong>${escapeHtml(prox.responsavelNome)}</strong></div>
         ${prox.obs ? `<div class="info">📝 ${escapeHtml(prox.obs)}</div>` : ''}
       </div>`
    : '<p class="hint">Nenhum churrasco agendado. Bora marcar um! 🔥</p>';

  const realizados = churrascos.filter(c => c.realizado);
  const elTotal = document.getElementById('total-churrascos');
  if (elTotal) elTotal.textContent = realizados.length;

  // Mestre por chave composta
  const contagem = {};
  realizados.forEach(c => {
    const tipo = c.responsavelTipo || 'membro';
    const chave = `${tipo}:${c.responsavelId}`;
    if (!contagem[chave]) contagem[chave] = { nome: c.responsavelNome || '?', total: 0 };
    contagem[chave].total += 1;
  });
  let mestreNome = null, max = 0;
  for (const chave in contagem) {
    if (contagem[chave].total > max) { max = contagem[chave].total; mestreNome = contagem[chave].nome; }
  }
  const elMestre = document.getElementById('mestre-churrasco');
  if (elMestre) elMestre.textContent = mestreNome ? `🥇 ${mestreNome} (${max})` : '—';

  // Sumido por membro
  const faltas = {};
  realizados.forEach(c => {
    const p = c.presentes || [];
    membros.forEach(m => { if (!p.includes(m.id)) faltas[m.id] = (faltas[m.id] || 0) + 1; });
  });
  let sumido = null, maxF = 0;
  for (const id in faltas) if (faltas[id] > maxF) { maxF = faltas[id]; sumido = id; }
  const sumidoObj = membros.find(m => m.id === sumido);
  const elSum = document.getElementById('sumido-vez');
  if (elSum) elSum.textContent = sumidoObj && maxF > 0 ? `👻 ${sumidoObj.nome} (${maxF})` : '—';
}

// ===== FINANCEIRO =====
document.getElementById('form-financeiro').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isAdmin) { alert('🚫 Só o admin pode atualizar o saldo!'); return; }
  const saldo = parseFloat(document.getElementById('financeiro-saldo').value);
  const status = document.getElementById('financeiro-status');
  if (isNaN(saldo)) { status.style.color = '#ff7a33'; status.textContent = '❌ Informe um valor válido.'; return; }

  try {
    await setDoc(doc(db, 'config', 'financeiro'), {
      saldo,
      atualizadoEm: serverTimestamp(),
      atualizadoPor: nomeAtual()
    });
    await registrarLog('financeiro', 'Saldo atualizado', formatarReal(saldo));
    status.style.color = '#7aff7a';
    status.textContent = '✅ Saldo atualizado!';
    e.target.reset();
  } catch (err) {
    console.error(err);
    status.style.color = '#ff7a33';
    status.textContent = '❌ ' + err.message;
  }
});

function formatarReal(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function renderFinanceiroHome(dados) {
  const elSaldo = document.getElementById('caixinha-saldo');
  const elData = document.getElementById('caixinha-data');
  if (!elSaldo) return;
  if (!dados || dados.saldo == null) {
    elSaldo.textContent = '—';
    if (elData) elData.textContent = '';
    return;
  }
  elSaldo.textContent = formatarReal(dados.saldo);
  if (elData) {
    const d = dados.atualizadoEm?.toDate?.();
    elData.textContent = d ? `Atualizado em ${d.toLocaleDateString('pt-BR')}` : '';
  }
}

function renderFinanceiroAdmin(dados) {
  const div = document.getElementById('financeiro-atual');
  if (!div) return;
  if (!isAdmin) { div.innerHTML = ''; return; }
  if (!dados || dados.saldo == null) {
    div.innerHTML = '<p class="hint">Nenhum saldo registrado ainda.</p>';
    return;
  }
  const d = dados.atualizadoEm?.toDate?.();
  div.innerHTML = `
    <div class="evento-item" style="margin:0;">
      <div class="info">💰 Saldo atual: <strong>${formatarReal(dados.saldo)}</strong></div>
      ${d ? `<div class="info">📅 Atualizado em ${d.toLocaleString('pt-BR')}</div>` : ''}
      ${dados.atualizadoPor ? `<div class="info" style="font-size:0.8rem;opacity:0.7;">— por ${escapeHtml(dados.atualizadoPor)}</div>` : ''}
    </div>
  `;
}


// ============================================
// OFENSAS COM COMENTÁRIOS
// ============================================
function carregarOfensas() {
  const q = query(collection(db, "ofensas"), orderBy("criadoEm", "desc"));

  const unsub = onSnapshot(q, (snapshot) => {
    const lista = document.getElementById("lista-ofensas");

    if (snapshot.empty) {
      lista.innerHTML = '<p class="hint">Nenhuma ofensa ainda. Bora zoar a galera! 😈</p>';
      return;
    }

    lista.innerHTML = "";

    snapshot.forEach((docSnap) => {
      const ofensa = docSnap.data();
      const ofensaId = docSnap.id;
      const data = ofensa.criadoEm?.toDate?.() || new Date();
      const dataFormatada = data.toLocaleString('pt-BR');

      const podeExcluir = isAdmin || (currentUser && ofensa.uid === currentUser.uid);

      const imagemHtml = ofensa.fotoUrl
        ? `<img src="${ofensa.fotoUrl}" class="ofensa-img" alt="imagem da ofensa" loading="lazy" onclick="window.open('${ofensa.fotoUrl}','_blank')" />`
        : '';

      const div = document.createElement("div");
      div.className = "ofensa-item";
      div.innerHTML = `
        <span class="data-ofensa">📅 ${dataFormatada}</span>
        <span class="autor">${ofensa.autor || 'Anônimo'}</span>
        <p class="texto">${escapeHtml(ofensa.texto)}</p>
        ${imagemHtml}

        <div class="ofensa-acoes">
          <button class="btn-comentar" data-id="${ofensaId}">💬 Responder</button>
          <span class="contador-comentarios" id="contador-${ofensaId}">0 comentários</span>
          ${podeExcluir ? `<button class="btn-excluir" data-id="${ofensaId}" data-tipo="ofensa">🗑️ Excluir</button>` : ''}
        </div>

        <div class="form-comentario hidden" id="form-${ofensaId}">
          <textarea placeholder="✍️ Escreve sua resposta..." id="texto-${ofensaId}"></textarea>
          <button class="btn-mini" data-id="${ofensaId}">🔥 Postar Resposta</button>
        </div>

        <div class="lista-comentarios" id="comentarios-${ofensaId}"></div>
      `;

      lista.appendChild(div);
      carregarComentarios(ofensaId);
    });

    document.querySelectorAll('.btn-comentar').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.dataset.id;
        document.getElementById(`form-${id}`).classList.toggle('hidden');
      });
    });

    document.querySelectorAll('.form-comentario .btn-mini').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const ofensaId = e.target.dataset.id;
        const textarea = document.getElementById(`texto-${ofensaId}`);
        const texto = textarea.value.trim();

        if (!texto) {
          alert('Escreve algo aí, brother! 😅');
          return;
        }

        try {
          await addDoc(collection(db, "ofensas", ofensaId, "comentarios"), {
            texto: texto,
            autor: currentUser.email.split('@')[0],
            uid: currentUser.uid,
            criadoEm: serverTimestamp()
          });
          textarea.value = '';
          document.getElementById(`form-${ofensaId}`).classList.add('hidden');
        } catch (err) {
          console.error('Erro ao postar comentário:', err);
          alert('Erro ao postar. Tenta de novo!');
        }
      });
    });

    document.querySelectorAll('.btn-excluir[data-tipo="ofensa"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        if (!confirm('Excluir essa ofensa e todos os comentários?')) return;
        const id = e.target.dataset.id;
        try {
          await deleteDoc(doc(db, "ofensas", id));
        } catch (err) {
          console.error('Erro:', err);
          alert('Erro ao excluir!');
        }
      });
    });
  });

  unsubscribes.push(unsub);
}

// ============================================
// CARREGAR COMENTÁRIOS DE UMA OFENSA
// ============================================
function carregarComentarios(ofensaId) {
  const q = query(
    collection(db, "ofensas", ofensaId, "comentarios"),
    orderBy("criadoEm", "asc")
  );

  onSnapshot(q, (snapshot) => {
    const container = document.getElementById(`comentarios-${ofensaId}`);
    const contador = document.getElementById(`contador-${ofensaId}`);

    if (!container) return;

    container.innerHTML = "";
    if (contador) {
      contador.textContent = `💬 ${snapshot.size} ${snapshot.size === 1 ? 'comentário' : 'comentários'}`;
    }

    snapshot.forEach((docSnap) => {
      const c = docSnap.data();
      const cid = docSnap.id;
      const data = c.criadoEm?.toDate?.() || new Date();
      const dataFormatada = data.toLocaleString('pt-BR');

      const podeExcluir = isAdmin || (currentUser && c.uid === currentUser.uid);

      const div = document.createElement("div");
      div.className = "comentario-item";
      div.innerHTML = `
        <span class="autor-comentario">${c.autor || 'Anônimo'}</span>
        <span class="data-comentario">${dataFormatada}</span>
        <div class="texto-comentario">${escapeHtml(c.texto)}</div>
        ${podeExcluir ? `<button class="btn-excluir-mini" data-ofensa="${ofensaId}" data-comentario="${cid}">✕</button>` : ''}
      `;
      container.appendChild(div);
    });

    container.querySelectorAll('.btn-excluir-mini').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        if (!confirm('Excluir esse comentário?')) return;
        const ofId = e.target.dataset.ofensa;
        const coId = e.target.dataset.comentario;
        try {
          await deleteDoc(doc(db, "ofensas", ofId, "comentarios", coId));
        } catch (err) {
          console.error('Erro:', err);
        }
      });
    });
  });
}
// ============================================
// MURAL DE FOTOS
// ============================================
const modalAddFoto = document.getElementById('modal-add-foto');
const modalVerFoto = document.getElementById('modal-ver-foto');
let arquivoFotoSelecionado = null;

document.getElementById('btn-nova-foto').addEventListener('click', () => {
  modalAddFoto.classList.remove('hidden');
});
document.getElementById('fechar-add-foto').addEventListener('click', fecharModalAddFoto);
modalAddFoto.addEventListener('click', (e) => {
  if (e.target === modalAddFoto) fecharModalAddFoto();
});

function fecharModalAddFoto() {
  modalAddFoto.classList.add('hidden');
  document.getElementById('form-foto').reset();
  arquivoFotoSelecionado = null;
  document.getElementById('foto-preview').classList.add('hidden');
  document.getElementById('foto-dropzone-texto').classList.remove('hidden');
  document.getElementById('foto-status').textContent = '';
}

// Prévia da imagem selecionada
document.getElementById('foto-arquivo').addEventListener('change', (e) => {
  const arquivo = e.target.files?.[0];
  if (!arquivo) return;
  arquivoFotoSelecionado = arquivo;
  const preview = document.getElementById('foto-preview');
  preview.src = URL.createObjectURL(arquivo);
  preview.classList.remove('hidden');
  document.getElementById('foto-dropzone-texto').classList.add('hidden');
});

// Postar foto
document.getElementById('form-foto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const arquivo = arquivoFotoSelecionado;
  const legenda = document.getElementById('foto-legenda').value.trim();
  const status = document.getElementById('foto-status');
  const btn = document.getElementById('btn-postar-foto');

  if (!arquivo) { status.textContent = '❌ Selecione uma foto.'; return; }
  if (arquivo.size > 32 * 1024 * 1024) { status.textContent = '❌ Imagem muito grande (máx. 32MB).'; return; }

  btn.disabled = true;
  status.style.color = '#ff7a33';
  status.textContent = '📤 Enviando foto...';

  try {
    const fotoUrl = await uploadImagemImgBB(arquivo);
    const legendaFinal = legenda || 'Sem legenda';
    await addDoc(collection(db, 'fotos'), {
      fotoUrl,
      legenda: legendaFinal,
      autor: nomeAtual(),
      uid: currentUser.uid,
      criadoEm: serverTimestamp()
    });
    await registrarLog('foto', 'Postada', legendaFinal);
    fecharModalAddFoto();
  } catch (err) {
    console.error('Erro ao postar foto:', err);
    status.style.color = '#ff7a33';
    status.textContent = '❌ ' + err.message;
  } finally {
    btn.disabled = false;
  }
});

// Carregar galeria
// Carregar galeria (paginado)
let _fotosCache = [];
function carregarFotos() {
  const q = query(collection(db, 'fotos'), orderBy('criadoEm', 'desc'));
  const unsub = onSnapshot(q, (snapshot) => {
    _fotosCache = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    renderGaleriaFotos();
  });
  unsubscribes.push(unsub);
}

window._reRenderFotos = renderGaleriaFotos;

function renderGaleriaFotos() {
  const galeria = document.getElementById('galeria-fotos');
  if (!galeria) return;

  if (!_fotosCache.length) {
    galeria.innerHTML = '<p class="hint">Nenhuma foto ainda. Bora postar a primeira! 📸</p>';
    const navVazia = document.getElementById('pag-galeria-fotos');
    if (navVazia) { navVazia.classList.add('hidden'); navVazia.innerHTML = ''; }
    return;
  }

  // Barra de paginação
  let nav = document.getElementById('pag-galeria-fotos');
  if (!nav) {
    nav = document.createElement('div');
    nav.id = 'pag-galeria-fotos';
    nav.className = 'paginacao';
    galeria.parentNode.insertBefore(nav, galeria.nextSibling);
  }

  const totalPaginas = Math.ceil(_fotosCache.length / ITENS_POR_PAGINA);
  let pagina = estadoPaginacao['galeria-fotos'] ?? 0;
  if (pagina >= totalPaginas) pagina = totalPaginas - 1;
  if (pagina < 0) pagina = 0;
  estadoPaginacao['galeria-fotos'] = pagina;

  const inicio = pagina * ITENS_POR_PAGINA;
  const fatia = _fotosCache.slice(inicio, inicio + ITENS_POR_PAGINA);

  galeria.innerHTML = '';
  fatia.forEach((f) => {
    const id = f.id;
    const data = f.criadoEm?.toDate?.() || new Date();
    const dataFmt = data.toLocaleDateString('pt-BR');
    const podeExcluir = isAdmin || (currentUser && f.uid === currentUser.uid);

    const card = document.createElement('div');
    card.className = 'foto-card';
    card.innerHTML = `
      <img src="${f.fotoUrl}" class="foto-thumb" alt="foto" loading="lazy" />
      <div class="foto-legenda-box">
        <span class="foto-titulo">${escapeHtml(f.legenda || 'Sem legenda')}</span>
        <span class="foto-data">📅 ${dataFmt}</span>
      </div>
      ${podeExcluir ? `<button class="btn-excluir-foto" data-id="${id}">🗑️</button>` : ''}
    `;

    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-excluir-foto')) return;
      abrirModalVerFoto(id, f, dataFmt);
    });

    const btnDel = card.querySelector('.btn-excluir-foto');
    if (btnDel) {
      btnDel.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!confirm('Excluir essa foto e todos os comentários dela?')) return;
        try {
          const comSnap = await getDocs(collection(db, 'fotos', id, 'comentarios'));
          for (const com of comSnap.docs) {
            await deleteDoc(doc(db, 'fotos', id, 'comentarios', com.id));
          }
          await deleteDoc(doc(db, 'fotos', id));
          await registrarLog('foto', 'Excluída', f.legenda || 'Sem legenda');
        } catch (err) {
          console.error('Erro ao excluir foto:', err);
          alert('Erro ao excluir.');
        }
      });
    }

    galeria.appendChild(card);
  });

  // Controles de paginação
  if (totalPaginas <= 1) {
    nav.classList.add('hidden');
    nav.innerHTML = '';
    return;
  }
  nav.classList.remove('hidden');
  nav.innerHTML = `
    <button class="pag-btn" ${pagina === 0 ? 'disabled' : ''} data-pag-acao="ant" data-pag-alvo="galeria-fotos">⬅️</button>
    <span class="pag-info">Página ${pagina + 1} de ${totalPaginas}</span>
    <button class="pag-btn" ${pagina >= totalPaginas - 1 ? 'disabled' : ''} data-pag-acao="prox" data-pag-alvo="galeria-fotos">➡️</button>
  `;
}


// Abrir modal de visualização + comentários
let unsubComentariosFoto = null;
function abrirModalVerFoto(id, foto, dataFmt) {
  document.getElementById('ver-foto-img').src = foto.fotoUrl;
  document.getElementById('ver-foto-legenda').textContent = foto.legenda || 'Sem legenda';
  document.getElementById('ver-foto-data').textContent = `📅 ${dataFmt} — por ${foto.autor || 'Anônimo'}`;
  modalVerFoto.classList.remove('hidden');

  // ===== EDITAR LEGENDA (só quem postou ou admin) =====
  const podeEditar = isAdmin || (currentUser && foto.uid === currentUser.uid);
  const elLegenda = document.getElementById('ver-foto-legenda');
  let btnEditar = document.getElementById('btn-editar-legenda');

  // cria o botão uma única vez, ao lado da legenda
  if (!btnEditar) {
    btnEditar = document.createElement('button');
    btnEditar.id = 'btn-editar-legenda';
    btnEditar.className = 'btn-mini';
    btnEditar.style.marginLeft = '8px';
    btnEditar.textContent = '✏️ Editar';
    elLegenda.parentNode.insertBefore(btnEditar, elLegenda.nextSibling);
  }

  // mostra ou esconde conforme permissão
  btnEditar.classList.toggle('hidden', !podeEditar);

  // ação de editar
  btnEditar.onclick = () => {
    const novaLegenda = prompt('✏️ Editar legenda:', foto.legenda || '');
    if (novaLegenda === null) return; // cancelou
    const legendaLimpa = novaLegenda.trim() || 'Sem legenda';
    updateDoc(doc(db, 'fotos', id), { legenda: legendaLimpa, editadoEm: serverTimestamp() })
      .then(() => {
        elLegenda.textContent = legendaLimpa;
        foto.legenda = legendaLimpa;
        registrarLog('foto', 'Legenda editada', legendaLimpa);
      })
      .catch((err) => {
        console.error('Erro ao editar legenda:', err);
        alert('Erro ao salvar a legenda. Tenta de novo!');
      });
  };
  // ===== FIM EDITAR LEGENDA =====

  const btnComentar = document.getElementById('btn-comentar-foto');
  btnComentar.onclick = async () => {
    const textarea = document.getElementById('ver-foto-comentario');
    const texto = textarea.value.trim();
    if (!texto) { alert('Escreve algo aí, brother! 😅'); return; }
    try {
      await addDoc(collection(db, 'fotos', id, 'comentarios'), {
        texto,
        autor: nomeAtual(),
        uid: currentUser.uid,
        criadoEm: serverTimestamp()
      });
      await registrarLog('comentario_foto', 'Comentado', `Foto "${foto.legenda || 'Sem legenda'}": ${texto}`);
      textarea.value = '';
    } catch (err) {
      console.error('Erro ao comentar:', err);
      alert('Erro ao comentar. Tenta de novo!');
    }
  };

  if (unsubComentariosFoto) unsubComentariosFoto();
  const q = query(collection(db, 'fotos', id, 'comentarios'), orderBy('criadoEm', 'asc'));
  unsubComentariosFoto = onSnapshot(q, (snapshot) => {
    const container = document.getElementById('ver-foto-comentarios');
    if (!container) return;
    container.innerHTML = '';
    if (snapshot.empty) {
      container.innerHTML = '<p class="hint" style="padding:10px;">Nenhum comentário ainda.</p>';
      return;
    }
    snapshot.forEach((docSnap) => {
      const c = docSnap.data();
      const cid = docSnap.id;
      const d = c.criadoEm?.toDate?.() || new Date();
      const dFmt = d.toLocaleString('pt-BR');
      const podeExcluir = isAdmin || (currentUser && c.uid === currentUser.uid);

      const div = document.createElement('div');
      div.className = 'comentario-item';
      div.innerHTML = `
        <span class="autor-comentario">${escapeHtml(c.autor || 'Anônimo')}</span>
        <span class="data-comentario">${dFmt}</span>
        <div class="texto-comentario">${escapeHtml(c.texto)}</div>
        ${podeExcluir ? `<button class="btn-excluir-mini" data-com="${cid}">✕</button>` : ''}
      `;
      const btnDel = div.querySelector('.btn-excluir-mini');
      if (btnDel) {
        btnDel.addEventListener('click', async () => {
          if (!confirm('Excluir esse comentário?')) return;
          try {
            await deleteDoc(doc(db, 'fotos', id, 'comentarios', cid));
            await registrarLog('comentario_foto', 'Excluído', `Foto "${foto.legenda || 'Sem legenda'}": ${c.texto || ''}`);
          } catch (err) { console.error(err); }
        });
      }
      container.appendChild(div);
    });
  });
}

function fecharModalVerFoto() {
  modalVerFoto.classList.add('hidden');
  if (unsubComentariosFoto) { unsubComentariosFoto(); unsubComentariosFoto = null; }
  document.getElementById('ver-foto-comentario').value = '';
}
document.getElementById('fechar-ver-foto').addEventListener('click', fecharModalVerFoto);
modalVerFoto.addEventListener('click', (e) => {
  if (e.target === modalVerFoto) fecharModalVerFoto();
});

// Função auxiliar pra escapar HTML (segurança)
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
// ============================================
// PAGINAÇÃO REUTILIZÁVEL (5 itens por página)
// ============================================
const ITENS_POR_PAGINA = 5;
const estadoPaginacao = {}; // guarda a página atual de cada lista

/**
 * Renderiza uma lista paginada.
 * @param {string} containerId - id do elemento que recebe os itens
 * @param {Array} itens - array de dados já ordenado
 * @param {Function} renderItem - recebe um item e retorna string HTML
 * @param {number} [porPagina=ITENS_POR_PAGINA] - quantidade de itens por página
 */
function paginar(containerId, itens, renderItem, porPagina = ITENS_POR_PAGINA) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Cria (ou reaproveita) a barra de paginação logo após o container
  let nav = document.getElementById(`pag-${containerId}`);
  if (!nav) {
    nav = document.createElement('div');
    nav.id = `pag-${containerId}`;
    nav.className = 'paginacao';
    container.parentNode.insertBefore(nav, container.nextSibling);
  }

  if (!itens.length) {
    nav.classList.add('hidden');
    if (estadoPaginacao[containerId]) estadoPaginacao[containerId] = 0;
    return; // a função que chamou já cuidou da mensagem "sem dados"
  }

  const totalPaginas = Math.ceil(itens.length / porPagina);

  // Garante que a página atual existe e é válida
  let pagina = estadoPaginacao[containerId] ?? 0;
  if (pagina >= totalPaginas) pagina = totalPaginas - 1;
  if (pagina < 0) pagina = 0;
  estadoPaginacao[containerId] = pagina;

  // Fatia os itens da página atual
  const inicio = pagina * porPagina;
  const fatia = itens.slice(inicio, inicio + porPagina);

  container.innerHTML = fatia.map(renderItem).join('');

  // Religa os event listeners das fotos (cards do mural usam JS)
  if (typeof container.dataset.relistener === 'string') { /* noop */ }

  // Controles
  if (totalPaginas <= 1) {
    nav.classList.add('hidden');
    nav.innerHTML = '';
    return;
  }

  nav.classList.remove('hidden');
  nav.innerHTML = `
    <button class="pag-btn" ${pagina === 0 ? 'disabled' : ''} data-pag-acao="ant" data-pag-alvo="${containerId}">⬅️</button>
    <span class="pag-info">Página ${pagina + 1} de ${totalPaginas}</span>
    <button class="pag-btn" ${pagina >= totalPaginas - 1 ? 'disabled' : ''} data-pag-acao="prox" data-pag-alvo="${containerId}">➡️</button>
  `;
}

// Delegação de clique para as setinhas
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.pag-btn');
  if (!btn) return;
  const alvo = btn.dataset.pagAlvo;
  const acao = btn.dataset.pagAcao;
  if (!alvo) return;
  const atual = estadoPaginacao[alvo] ?? 0;
  estadoPaginacao[alvo] = acao === 'prox' ? atual + 1 : atual - 1;
  if (typeof window.reRenderPaginado === 'function') {
    window.reRenderPaginado(alvo);
  }
});

// Re-renderiza a lista certa quando troca de página
window.reRenderPaginado = (alvo) => {
  switch (alvo) {
    case 'lista-ranking':
    case 'lista-sumido':    renderRankings(); break;
    case 'lista-agenda':    renderAgenda();   break;
    case 'lista-historico': renderHistorico(); break;
    case 'galeria-fotos':   if (window._reRenderFotos) window._reRenderFotos(); break;
    case 'lista-relatorio': renderRelatorio(); break;
  }
};

// ============================================
// RELATÓRIO DE GRAVAÇÕES (SÓ ADMIN)
// ============================================
const RELATORIO_POR_PAGINA = 15;

const RELATORIO_TIPOS = {
  churrasco:         { label: '🔥 Churrasco' },
  foto:              { label: '📸 Foto' },
  comentario_foto:   { label: '💬 Comentário (Foto)' },
  membro:            { label: '👤 Membro' },
  dupla:             { label: '👥 Casal / Dupla' },
  financeiro:        { label: '💰 Financeiro' },
  ofensa:            { label: '😈 Ofensa (antiga)' },
  comentario_ofensa: { label: '💬 Comentário (Ofensa)' },
  log:               { label: '📝 Log de Atividade' }
};

function toDateSafe(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate();
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val.seconds === 'number') return new Date(val.seconds * 1000);
  if (typeof val === 'string') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function formatarDataHoraBR(dateObj) {
  if (!dateObj) return 'Sem data registrada';
  return dateObj.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

async function carregarRelatorio() {
  if (!isAdmin) return;

  const lista = document.getElementById('lista-relatorio');
  const avisoEl = document.getElementById('relatorio-aviso');
  const btnAtualizar = document.getElementById('btn-atualizar-relatorio');

  if (lista) lista.innerHTML = '<p class="hint">⏳ Buscando todas as gravações no Firebase...</p>';
  if (avisoEl) { avisoEl.classList.add('hidden'); avisoEl.textContent = ''; }
  if (btnAtualizar) btnAtualizar.disabled = true;

  const registros = [];
  const avisos = [];
  const uidParaNome = { [ADMIN_UID]: 'Admin' };

  const lerColecao = async (nome) => {
    try {
      return await getDocs(collection(db, nome));
    } catch (err) {
      console.warn(`Erro ao ler coleção "${nome}":`, err);
      avisos.push(`Coleção "${nome}" indisponível (${err.code || 'erro de permissão'}).`);
      return null;
    }
  };

  const resolverAutor = (uid, nomeDireto) => {
    if (nomeDireto) return nomeDireto;
    if (uid && uidParaNome[uid]) return uidParaNome[uid];
    if (uid) return `UID: ${uid.slice(0, 8)}...`;
    return 'Não informado';
  };

  try {
    const [membrosSnap, duplasSnap, churrascosSnap, fotosSnap, ofensasSnap, logsSnap, finResult] = await Promise.all([
      lerColecao('membros'),
      lerColecao('duplas'),
      lerColecao('churrascos'),
      lerColecao('fotos'),
      lerColecao('ofensas'),
      lerColecao('logs'),
      getDoc(doc(db, 'config', 'financeiro')).catch((err) => {
        console.warn('Erro ao ler config/financeiro:', err);
        avisos.push(`Documento "config/financeiro" indisponível (${err.code || 'erro de permissão'}).`);
        return null;
      })
    ]);

    // 1) Membros (monta mapa UID -> nome primeiro)
    if (membrosSnap) {
      membrosSnap.forEach((docSnap) => {
        const m = docSnap.data();
        if (m.uid && m.nome) uidParaNome[m.uid] = m.nome;
      });
      membrosSnap.forEach((docSnap) => {
        const m = docSnap.data();
        const dataObj = toDateSafe(m.criadoEm);
        registros.push({
          id: docSnap.id,
          tipo: 'membro',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: resolverAutor(m.criadoPor),
          detalhes: `Cadastro de membro: ${m.nome || 'Sem nome'}${m.email ? ` (${m.email})` : ''}`
        });
      });
    }

    // 2) Duplas / Casais
    if (duplasSnap) {
      duplasSnap.forEach((docSnap) => {
        const d = docSnap.data();
        const dataObj = toDateSafe(d.criadoEm);
        registros.push({
          id: docSnap.id,
          tipo: 'dupla',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: resolverAutor(d.criadoPor),
          detalhes: `Cadastro de casal/dupla: ${d.nome || `${d.membro1Nome || '?'} & ${d.membro2Nome || '?'}`}`
        });
      });
    }

    // 3) Churrascos
    if (churrascosSnap) {
      churrascosSnap.forEach((docSnap) => {
        const c = docSnap.data();
        const criadoObj = toDateSafe(c.criadoEm);
        const atualizadoObj = toDateSafe(c.atualizadoEm);
        const fallbackObj = !criadoObj && c.data ? new Date(`${c.data}T12:00:00`) : null;
        const dataObj = criadoObj || (fallbackObj && !isNaN(fallbackObj.getTime()) ? fallbackObj : null);
        const dataTexto = criadoObj
          ? formatarDataHoraBR(criadoObj)
          : (c.data ? `${formatarData(c.data)} (data do evento)` : 'Sem data registrada');

        const statusTxt = c.realizado
          ? `Realizado (${(c.presentes || []).length} presentes${atualizadoObj ? ` • finalizado em ${formatarDataHoraBR(atualizadoObj)}` : ''})`
          : 'Agendado';

        const partes = [
          `Evento em ${formatarData(c.data) || '—'}`,
          `Responsável: ${c.responsavelNome || '—'}`,
          statusTxt
        ];
        if (c.obs) partes.push(`Obs: ${c.obs}`);

        registros.push({
          id: docSnap.id,
          tipo: 'churrasco',
          dataObj,
          dataTexto,
          autor: resolverAutor(c.criadoPor, c.criadoPorNome),
          detalhes: partes.join(' • ')
        });
      });
    }

    // 4) Fotos + comentários das fotos
    if (fotosSnap) {
      const fotosDocs = fotosSnap.docs;
      fotosDocs.forEach((docSnap) => {
        const f = docSnap.data();
        const dataObj = toDateSafe(f.criadoEm);
        const editObj = toDateSafe(f.editadoEm);
        registros.push({
          id: docSnap.id,
          tipo: 'foto',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: resolverAutor(f.uid, f.autor),
          detalhes: `Legenda: "${f.legenda || 'Sem legenda'}"${editObj ? ` (editada em ${formatarDataHoraBR(editObj)})` : ''}`
        });
      });

      const comFotosSnaps = await Promise.all(
        fotosDocs.map((docSnap) =>
          getDocs(collection(db, 'fotos', docSnap.id, 'comentarios'))
            .then((snap) => ({ fotoDoc: docSnap, snap }))
            .catch(() => null)
        )
      );

      comFotosSnaps.forEach((item) => {
        if (!item) return;
        const legendaFoto = item.fotoDoc.data().legenda || 'Sem legenda';
        item.snap.forEach((comDoc) => {
          const com = comDoc.data();
          const dataObj = toDateSafe(com.criadoEm);
          registros.push({
            id: `${item.fotoDoc.id}/${comDoc.id}`,
            tipo: 'comentario_foto',
            dataObj,
            dataTexto: formatarDataHoraBR(dataObj),
            autor: resolverAutor(com.uid, com.autor),
            detalhes: `Na foto "${legendaFoto}": ${com.texto || ''}`
          });
        });
      });
    }

    // 5) Ofensas (antigas) + comentários
    if (ofensasSnap) {
      const ofensasDocs = ofensasSnap.docs;
      ofensasDocs.forEach((docSnap) => {
        const o = docSnap.data();
        const dataObj = toDateSafe(o.criadoEm);
        registros.push({
          id: docSnap.id,
          tipo: 'ofensa',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: resolverAutor(o.uid, o.autor),
          detalhes: o.texto || '(ofensa com imagem)'
        });
      });

      const comOfensasSnaps = await Promise.all(
        ofensasDocs.map((docSnap) =>
          getDocs(collection(db, 'ofensas', docSnap.id, 'comentarios'))
            .then((snap) => ({ ofDoc: docSnap, snap }))
            .catch(() => null)
        )
      );

      comOfensasSnaps.forEach((item) => {
        if (!item) return;
        item.snap.forEach((comDoc) => {
          const com = comDoc.data();
          const dataObj = toDateSafe(com.criadoEm);
          registros.push({
            id: `${item.ofDoc.id}/${comDoc.id}`,
            tipo: 'comentario_ofensa',
            dataObj,
            dataTexto: formatarDataHoraBR(dataObj),
            autor: resolverAutor(com.uid, com.autor),
            detalhes: com.texto || ''
          });
        });
      });
    }

    // 6) Financeiro (última gravação)
    if (finResult && finResult.exists()) {
      const fin = finResult.data();
      if (fin.saldo != null) {
        const dataObj = toDateSafe(fin.atualizadoEm);
        registros.push({
          id: 'config/financeiro',
          tipo: 'financeiro',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: fin.atualizadoPor || 'Admin',
          detalhes: `Saldo atual da caixinha: ${formatarReal(fin.saldo)} (última gravação)`
        });
      }
    }

    // 7) Logs de atividade (novas gravações, edições e exclusões)
    if (logsSnap) {
      logsSnap.forEach((docSnap) => {
        const l = docSnap.data();
        const dataObj = toDateSafe(l.criadoEm);
        const tipoOrigem = RELATORIO_TIPOS[l.tipo]?.label || l.tipo || 'Ação';
        registros.push({
          id: docSnap.id,
          tipo: 'log',
          dataObj,
          dataTexto: formatarDataHoraBR(dataObj),
          autor: resolverAutor(l.uid, l.autor),
          detalhes: `[${tipoOrigem} • ${l.acao || 'Registro'}] ${l.detalhes || ''}`.trim()
        });
      });
    }

    // Ordena do mais recente para o mais antigo (sem data vai para o final)
    registros.sort((a, b) => {
      const ta = a.dataObj ? a.dataObj.getTime() : -1;
      const tb = b.dataObj ? b.dataObj.getTime() : -1;
      return tb - ta;
    });

    _relatorioRegistros = registros;
    _relatorioCarregado = true;
    estadoPaginacao['lista-relatorio'] = 0;

    // Atualiza contadores gerais
    const elTotal = document.getElementById('rel-total');
    const elChurras = document.getElementById('rel-churrascos');
    const elMidia = document.getElementById('rel-midia');
    const elLogs = document.getElementById('rel-logs');
    if (elTotal) elTotal.textContent = registros.length;
    if (elChurras) elChurras.textContent = registros.filter(r => r.tipo === 'churrasco').length;
    if (elMidia) elMidia.textContent = registros.filter(r => r.tipo === 'foto' || r.tipo === 'comentario_foto').length;
    if (elLogs) elLogs.textContent = registros.filter(r => r.tipo === 'log').length;

    if (avisos.length && avisoEl) {
      avisoEl.textContent = `⚠️ Observação: ${avisos.join(' ')}`;
      avisoEl.classList.remove('hidden');
    }

    renderRelatorio();
  } catch (err) {
    console.error('Erro ao gerar relatório:', err);
    if (lista) lista.innerHTML = `<p class="hint">❌ Erro ao carregar relatório: ${escapeHtml(err.message)}</p>`;
  } finally {
    if (btnAtualizar) btnAtualizar.disabled = false;
  }
}

function obterRegistrosFiltrados() {
  const tipo = document.getElementById('rel-filtro-tipo')?.value || 'todos';
  const inicioVal = document.getElementById('rel-filtro-inicio')?.value || '';
  const fimVal = document.getElementById('rel-filtro-fim')?.value || '';
  const busca = (document.getElementById('rel-filtro-busca')?.value || '').trim().toLowerCase();

  const inicioMs = inicioVal ? new Date(`${inicioVal}T00:00:00`).getTime() : null;
  const fimMs = fimVal ? new Date(`${fimVal}T23:59:59.999`).getTime() : null;

  return _relatorioRegistros.filter((r) => {
    if (tipo !== 'todos' && r.tipo !== tipo) return false;
    if (inicioMs !== null && (!r.dataObj || r.dataObj.getTime() < inicioMs)) return false;
    if (fimMs !== null && (!r.dataObj || r.dataObj.getTime() > fimMs)) return false;
    if (busca) {
      const label = (RELATORIO_TIPOS[r.tipo]?.label || r.tipo).toLowerCase();
      const textoCompleto = `${r.dataTexto} ${label} ${r.autor} ${r.detalhes}`.toLowerCase();
      if (!textoCompleto.includes(busca)) return false;
    }
    return true;
  });
}

function renderRelatorio() {
  const lista = document.getElementById('lista-relatorio');
  const resumo = document.getElementById('relatorio-resumo-filtro');
  if (!lista) return;

  const filtrados = obterRegistrosFiltrados();
  if (resumo) {
    resumo.textContent = `Exibindo ${filtrados.length} de ${_relatorioRegistros.length} registro(s)`;
  }

  if (!filtrados.length) {
    lista.innerHTML = '<p class="hint">Nenhum registro encontrado para os filtros selecionados.</p>';
    paginar('lista-relatorio', [], () => '', RELATORIO_POR_PAGINA);
    return;
  }

  paginar('lista-relatorio', filtrados, (r) => {
    const meta = RELATORIO_TIPOS[r.tipo] || { label: r.tipo };
    return `
      <div class="relatorio-item">
        <div class="relatorio-item-topo">
          <span class="relatorio-data">📅 ${escapeHtml(r.dataTexto)}</span>
          <span class="relatorio-badge tipo-${escapeHtml(r.tipo)}">${escapeHtml(meta.label)}</span>
        </div>
        <div class="relatorio-autor">👤 Por: <strong>${escapeHtml(r.autor)}</strong></div>
        <div class="relatorio-detalhes">${escapeHtml(r.detalhes)}</div>
      </div>
    `;
  }, RELATORIO_POR_PAGINA);
}

function exportarRelatorioCSV() {
  if (!isAdmin) return;
  const filtrados = obterRegistrosFiltrados();
  if (!filtrados.length) {
    alert('Nenhum registro para exportar.');
    return;
  }

  const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const cabecalho = ['Data', 'Hora', 'Tipo', 'Autor', 'Detalhes', 'ID'].map(escCsv).join(';');

  const linhas = filtrados.map((r) => {
    const dataCol = r.dataObj ? r.dataObj.toLocaleDateString('pt-BR') : r.dataTexto;
    const horaCol = r.dataObj ? r.dataObj.toLocaleTimeString('pt-BR') : '';
    const tipoCol = RELATORIO_TIPOS[r.tipo]?.label || r.tipo;
    return [dataCol, horaCol, tipoCol, r.autor, r.detalhes, r.id].map(escCsv).join(';');
  });

  const csv = '\uFEFF' + [cabecalho, ...linhas].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const hoje = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `relatorio-brothers-e-grebas-${hoje}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Eventos dos controles da aba Relatório
document.getElementById('btn-atualizar-relatorio')?.addEventListener('click', () => {
  carregarRelatorio();
});

document.getElementById('btn-exportar-relatorio')?.addEventListener('click', () => {
  exportarRelatorioCSV();
});

['rel-filtro-tipo', 'rel-filtro-inicio', 'rel-filtro-fim', 'rel-filtro-busca'].forEach((elId) => {
  const el = document.getElementById(elId);
  if (!el) return;
  const evento = elId === 'rel-filtro-busca' ? 'input' : 'change';
  el.addEventListener(evento, () => {
    estadoPaginacao['lista-relatorio'] = 0;
    renderRelatorio();
  });
});

document.getElementById('btn-limpar-filtros-rel')?.addEventListener('click', () => {
  const tipo = document.getElementById('rel-filtro-tipo');
  const inicio = document.getElementById('rel-filtro-inicio');
  const fim = document.getElementById('rel-filtro-fim');
  const busca = document.getElementById('rel-filtro-busca');
  if (tipo) tipo.value = 'todos';
  if (inicio) inicio.value = '';
  if (fim) fim.value = '';
  if (busca) busca.value = '';
  estadoPaginacao['lista-relatorio'] = 0;
  renderRelatorio();
});

// ============================================
// ANIVERSÁRIOS DA GALERA
// ============================================
const ANIVERSARIOS = [
  { nome: 'Flávio',         dia: 16, mes: 1 },
  { nome: 'Buka',           dia: 17, mes: 1 },
  { nome: 'Taciana',        dia: 18, mes: 1 },
  { nome: 'Bitão',          dia: 21, mes: 1 },
  { nome: 'Karen',          dia: 8,  mes: 2 },
  { nome: 'Pâmila',         dia: 27, mes: 2 },
  { nome: 'Ritchely Maria', dia: 23, mes: 3 },
  { nome: 'Cibelle',        dia: 5,  mes: 4 },
  { nome: 'Cidão',          dia: 5,  mes: 5 },
  { nome: 'Danielle',       dia: 27, mes: 6 },
  { nome: 'Jardel',         dia: 1,  mes: 7 },
  { nome: 'Murilo',         dia: 6,  mes: 7 },
  { nome: 'Fagner',         dia: 7,  mes: 9 },
  { nome: 'Janine',         dia: 24, mes: 10 },
  { nome: 'Thiago',         dia: 25, mes: 10 },
  { nome: 'Raquel',         dia: 14, mes: 11 },
  { nome: 'Marcos',         dia: 6,  mes: 12 },
  { nome: 'Tanaka',         dia: 7,  mes: 12 },
  { nome: 'Francis',        dia: 12, mes: 12 }
];

const MESES_NOMES = [
  '', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const MESES_ABREV = [
  '', 'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN',
  'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'
];

function normalizarTexto(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function diasAteAniversario(dia, mes, hojeRef) {
  if (!dia || !mes) return null;
  const hoje = new Date(hojeRef.getFullYear(), hojeRef.getMonth(), hojeRef.getDate());
  let proximo = new Date(hoje.getFullYear(), mes - 1, dia);
  if (proximo < hoje) {
    proximo = new Date(hoje.getFullYear() + 1, mes - 1, dia);
  }
  return Math.round((proximo - hoje) / 86400000);
}

function cardAniversarioHtml(item, mesAtual) {
  const temData = Boolean(item.dia && item.mes);
  const diaStr = temData ? String(item.dia).padStart(2, '0') : '—';
  const mesStr = temData ? MESES_ABREV[item.mes] : '???';
  const ehHoje = item.diasRestantes === 0;
  const ehAmanha = item.diasRestantes === 1;
  const ehMesAtual = temData && item.mes === mesAtual;

  let classeCard = 'aniv-card';
  if (!temData) classeCard += ' sem-data';
  else if (ehHoje) classeCard += ' hoje';
  else if (ehMesAtual) classeCard += ' este-mes';

  let badgeHtml = '';
  if (!temData) {
    badgeHtml = '<span class="aniv-badge neutro">📌 Data a confirmar</span>';
  } else if (ehHoje) {
    badgeHtml = '<span class="aniv-badge hoje">🎂 É HOJE! Parabéns!</span>';
  } else if (ehAmanha) {
    badgeHtml = '<span class="aniv-badge amanha">🎈 Amanhã!</span>';
  } else {
    badgeHtml = `<span class="aniv-badge neutro">⏳ Em ${item.diasRestantes} dias</span>`;
    if (ehMesAtual) {
      badgeHtml = `<span class="aniv-badge">🎉 Este mês</span> ` + badgeHtml;
    }
  }

  return `
    <div class="${classeCard}">
      <div class="aniv-data-box">
        <span class="aniv-dia">${diaStr}</span>
        <span class="aniv-mes-abrev">${mesStr}</span>
      </div>
      <div class="aniv-info">
        <div class="aniv-nome" title="${escapeHtml(item.nome)}">${escapeHtml(item.nome)}</div>
        <div class="aniv-meta">${badgeHtml}</div>
      </div>
    </div>
  `;
}

function renderAniversarios() {
  const containerProx = document.getElementById('proximos-aniversarios');
  const containerLista = document.getElementById('lista-aniversarios');
  if (!containerProx || !containerLista) return;

  const agora = new Date();
  const mesAtual = agora.getMonth() + 1;

  const enriquecidos = ANIVERSARIOS.map((a) => ({
    ...a,
    diasRestantes: diasAteAniversario(a.dia, a.mes, agora)
  }));

  // 1) Próximos aniversários (aniversariantes de hoje + próximos 3)
  const comDataOrdenadosPorProximidade = enriquecidos
    .filter((a) => a.diasRestantes !== null)
    .sort((a, b) => a.diasRestantes - b.diasRestantes || a.nome.localeCompare(b.nome, 'pt-BR'));

  const hojeLista = comDataOrdenadosPorProximidade.filter((a) => a.diasRestantes === 0);
  const proximos = comDataOrdenadosPorProximidade.slice(0, Math.max(3, hojeLista.length));

  if (!proximos.length) {
    containerProx.innerHTML = '<p class="hint">Nenhum aniversário com data cadastrada.</p>';
  } else {
    containerProx.innerHTML = `
      <div class="aniv-destaque-grid">
        ${proximos.map((item) => cardAniversarioHtml(item, mesAtual)).join('')}
      </div>
    `;
  }

  // 2) Lista completa filtrável
  const filtroMes = document.getElementById('aniv-filtro-mes')?.value || 'todos';
  const busca = normalizarTexto(document.getElementById('aniv-filtro-busca')?.value || '').trim();

  const filtrados = enriquecidos.filter((a) => {
    if (busca && !normalizarTexto(a.nome).includes(busca)) return false;
    if (filtroMes === 'atual') return a.mes === mesAtual;
    if (filtroMes !== 'todos') return a.mes === Number(filtroMes);
    return true;
  });

  if (!filtrados.length) {
    containerLista.innerHTML = '<p class="hint">Nenhum aniversariante encontrado para esse filtro.</p>';
    return;
  }

  // Agrupa por mês em ordem cronológica (Jan -> Dez) + grupo "Data a confirmar" no final
  const gruposHtml = [];
  for (let m = 1; m <= 12; m++) {
    const doMes = filtrados
      .filter((a) => a.mes === m)
      .sort((a, b) => a.dia - b.dia || a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!doMes.length) continue;

    const ehAtual = m === mesAtual;
    gruposHtml.push(`
      <div class="aniv-mes-grupo">
        <div class="aniv-mes-titulo ${ehAtual ? 'mes-atual' : ''}">
          <span>${ehAtual ? '🎉 ' : '📅 '}${MESES_NOMES[m]}${ehAtual ? ' (Mês atual)' : ''}</span>
          <span>${doMes.length} ${doMes.length === 1 ? 'aniversariante' : 'aniversariantes'}</span>
        </div>
        <div class="aniv-grid">
          ${doMes.map((item) => cardAniversarioHtml(item, mesAtual)).join('')}
        </div>
      </div>
    `);
  }

  const semData = filtrados.filter((a) => !a.mes || !a.dia);
  if (semData.length) {
    gruposHtml.push(`
      <div class="aniv-mes-grupo">
        <div class="aniv-mes-titulo">
          <span>📌 Data a confirmar</span>
          <span>${semData.length}</span>
        </div>
        <div class="aniv-grid">
          ${semData.map((item) => cardAniversarioHtml(item, mesAtual)).join('')}
        </div>
      </div>
    `);
  }

  containerLista.innerHTML = gruposHtml.join('');
}

document.getElementById('aniv-filtro-mes')?.addEventListener('change', renderAniversarios);
document.getElementById('aniv-filtro-busca')?.addEventListener('input', renderAniversarios);

// ===== UTILS =====
function formatarData(d) {
  if (!d || typeof d !== 'string' || !d.includes('-')) return d || '';
  const [ano, mes, dia] = d.split('-');
  return `${dia}/${mes}/${ano}`;
}
