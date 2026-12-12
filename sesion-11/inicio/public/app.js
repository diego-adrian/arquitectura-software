// Frontend de Cupo (v0). JavaScript sin frameworks.
const API = '/api'; // misma máquina y mismo puerto que sirve esta página

let token = localStorage.getItem('cupo.token');
let usuario = JSON.parse(localStorage.getItem('cupo.usuario') || 'null');
let oferta = null;

const $ = (id) => document.getElementById(id);

function mensaje(texto, tipo = 'ok') {
  $('mensaje').textContent = texto;
  $('mensaje').className = tipo;
}

async function api(ruta, opciones = {}) {
  const respuesta = await fetch(API + ruta, {
    ...opciones,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.message || 'Error ' + respuesta.status);
  return datos;
}

function seleccionados() {
  return [...document.querySelectorAll('#tabla-oferta input:checked')].map((c) => c.value);
}

function creditosDe(ids) {
  return ids
    .map((id) => oferta.materias.find((m) => m.paralelos.some((p) => p.id === id)))
    .reduce((total, m) => total + m.creditos, 0);
}

// El total lo calcula el servidor (aranceles, descuentos y recargos): el frontend solo lo muestra
async function actualizarResumen() {
  const paralelos = seleccionados();
  const creditos = creditosDe(paralelos);
  const monto = paralelos.length ? (await api(`/inscripciones/cotizacion?paralelos=${paralelos.join(',')}`)).monto : 0;
  $('resumen').textContent = `Créditos: ${creditos} / ${oferta.maxCreditos} · Total a pagar: Bs ${monto.toFixed(2)}`;
  $('btn-inscribir').disabled = creditos === 0 || creditos > oferta.maxCreditos;
}

function fila(materia, paralelo) {
  const tr = document.createElement('tr');
  const celdas = [
    paralelo.id,
    materia.nombre,
    materia.creditos,
    paralelo.docente,
    paralelo.horarios.map((h) => `${h.dia} ${h.inicio}-${h.fin}`).join(', '),
    `${paralelo.disponibles} / ${paralelo.cupo}`,
  ];
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.value = paralelo.id;
  check.disabled = paralelo.disponibles <= 0;
  check.addEventListener('change', actualizarResumen);
  const tdCheck = document.createElement('td');
  tdCheck.append(check);
  tr.append(tdCheck);
  for (const texto of celdas) {
    const td = document.createElement('td');
    td.textContent = texto;
    tr.append(td);
  }
  if (paralelo.disponibles <= 0) tr.lastChild.className = 'lleno';
  return tr;
}

async function cargarOferta() {
  oferta = await api('/oferta');
  $('gestion').textContent = oferta.gestion;
  $('tabla-oferta').replaceChildren(...oferta.materias.flatMap((m) => m.paralelos.map((p) => fila(m, p))));
  actualizarResumen();
}

async function cargarMia() {
  try {
    const mia = await api('/inscripciones/mia');
    $('vista-oferta').hidden = true;
    $('vista-mia').hidden = false;
    const lista = document.createElement('ul');
    for (const id of mia.paralelos) {
      const li = document.createElement('li');
      li.textContent = id + ' ';
      const retirar = document.createElement('button');
      retirar.textContent = 'Retirar';
      retirar.addEventListener('click', async () => {
        try {
          await api(`/inscripciones/${mia.id}/paralelos/${id}`, { method: 'DELETE' });
          mensaje(`Retiraste ${id}`);
          cargarMia();
        } catch (e) {
          mensaje(e.message, 'error');
        }
      });
      li.append(retirar);
      lista.append(li);
    }
    const resumen = document.createElement('p');
    resumen.textContent = `${mia.creditos} créditos · Bs ${Number(mia.monto).toFixed(2)} · ${mia.estado}`;
    $('mia').replaceChildren(resumen, lista);
    if (mia.estado === 'PENDIENTE_PAGO') {
      const pagar = document.createElement('button');
      pagar.textContent = 'Pagar ahora';
      pagar.addEventListener('click', async () => {
        try {
          await api(`/inscripciones/${mia.id}/pago`, { method: 'POST' });
          mensaje('¡Pago registrado! Revisa tu correo.');
          cargarMia();
        } catch (e) {
          mensaje(e.message, 'error');
        }
      });
      $('mia').append(pagar);
    }
  } catch {
    $('vista-mia').hidden = true;
    $('vista-oferta').hidden = false;
    await cargarOferta();
  }
}

async function cargarKardex() {
  const kardex = await api('/kardex');
  $('kardex').replaceChildren(
    ...kardex.materias.map((m) => {
      const li = document.createElement('li');
      li.textContent = `${m.sigla} · ${m.nota} · ${m.estado} (${m.gestion})`;
      return li;
    }),
  );
}

async function cargarReportes() {
  const reporte = await api('/reportes/ocupacion');
  const filas = reporte.paralelos
    .map((p) => `<tr><td>${p.id}</td><td>${p.docente}</td><td>${p.inscritos} / ${p.cupo}</td><td>${p.ocupacion}%</td></tr>`)
    .join('');
  $('reportes').innerHTML =
    `<p>Inscritos: ${reporte.totalInscritos} · Recaudado: Bs ${reporte.recaudado.toFixed(2)}</p>` +
    `<table><thead><tr><th>Paralelo</th><th>Docente</th><th>Inscritos</th><th>Ocupación</th></tr></thead><tbody>${filas}</tbody></table>`;
  $('vista-reportes').hidden = false;
}

async function entrar() {
  $('vista-login').hidden = true;
  $('sesion').hidden = false;
  $('saludo').textContent = `${usuario.nombre} (${usuario.rol})`;
  $('btn-reportes').hidden = usuario.rol !== 'director';
  if (usuario.rol === 'estudiante') {
    $('vista-kardex').hidden = false;
    await Promise.all([cargarMia(), cargarKardex()]);
  }
}

$('form-login').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const datos = Object.fromEntries(new FormData(evento.target));
  try {
    const respuesta = await fetch(API + '/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(datos),
    });
    const cuerpo = await respuesta.json();
    if (!respuesta.ok) throw new Error(cuerpo.message);
    token = cuerpo.token;
    usuario = cuerpo.usuario;
    localStorage.setItem('cupo.token', token);
    localStorage.setItem('cupo.usuario', JSON.stringify(usuario));
    mensaje('');
    await entrar();
  } catch (e) {
    mensaje(e.message, 'error');
  }
});

$('btn-inscribir').addEventListener('click', async () => {
  const paralelos = seleccionados();
  $('btn-inscribir').disabled = true;
  mensaje('Procesando el pago QR...');
  try {
    const resultado = await api('/inscripciones', { method: 'POST', body: JSON.stringify({ paralelos }) });
    if (resultado.estado === 'PENDIENTE_PAGO') mensaje(resultado.mensaje, 'error');
    else mensaje('¡Inscripción confirmada! Revisa tu correo.');
    await cargarMia();
  } catch (e) {
    mensaje(e.message, 'error');
    $('btn-inscribir').disabled = false;
  }
});

$('btn-reportes').addEventListener('click', () => cargarReportes().catch((e) => mensaje(e.message, 'error')));

$('btn-salir').addEventListener('click', () => {
  localStorage.clear();
  location.reload();
});

if (token && usuario) {
  entrar().catch(() => {
    localStorage.clear();
    location.reload();
  });
}
