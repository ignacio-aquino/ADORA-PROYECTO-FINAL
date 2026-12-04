const CLAVE = 'adora-carrito';
const $ = (s) => document.querySelector(s);
const precio = (n) => '$' + n.toLocaleString('es-AR');

let carrito = [];
try { carrito = JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { carrito = []; }

/* ---------- Productos (Fetch API) ---------- */
let productos = [];

async function cargarProductos() {
    const cont = $('#lista-productos');
    try {
        const resp = await fetch('productos.json');
        if (!resp.ok) throw new Error(resp.status);
        productos = await resp.json();
        cont.innerHTML = '';
        mostrar(categoriaActual);
    } catch (error) {
        cont.innerHTML = '<p class="mensaje">No pudimos cargar los productos. Probá de nuevo más tarde.</p>';
    }
    cont.removeAttribute('aria-busy');
}

function crearCard(p) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
        ${p.imagen ? `<img src="${p.imagen}" alt="${p.alt}" loading="lazy" width="400" height="400">` : `<div class="card__vacia" role="img" aria-label="${p.alt}">${p.icono}</div>`}
        <div class="card__info">
            <h3>${p.titulo}</h3>
            ${p.incluye.length ? `<p>Incluye:</p><ul>${p.incluye.map((i) => `<li>${i}</li>`).join('')}</ul>` : ''}
            <span class="precio">${precio(p.precio)}</span>
            <button type="button" class="boton" data-id="${p.id}">Agregar al carrito</button>
        </div>`;
    return card;
}

$('#lista-productos').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-id]');
    if (btn) agregar(Number(btn.dataset.id));
});

/* ---------- Carrito ---------- */
function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(carrito)); } catch { /* sin storage */ }
}

function agregar(id) {
    const existente = carrito.find((i) => i.id === id);
    if (existente) {
        existente.cant++;
    } else {
        const p = productos.find((x) => x.id === id);
        carrito.push({ id, titulo: p.titulo, precio: p.precio, imagen: p.imagen, icono: p.icono, cant: 1 });
    }
    $('#carrito-msg').textContent = '';
    actualizar();
    aviso(`Agregaste "${productos.find((x) => x.id === id).titulo}" al carrito`);
}

function cambiarCantidad(id, delta) {
    const item = carrito.find((i) => i.id === id);
    if (!item) return;
    item.cant += delta;
    if (item.cant < 1) carrito = carrito.filter((i) => i.id !== id);
    actualizar();
}

function eliminar(id) {
    carrito = carrito.filter((i) => i.id !== id);
    actualizar();
}

function actualizar() {
    guardar();
    const cantidad = carrito.reduce((s, i) => s + i.cant, 0);
    const total = carrito.reduce((s, i) => s + i.precio * i.cant, 0);

    $('#carrito-contador').textContent = cantidad;
    $('#carrito-total').textContent = precio(total);
    $('#carrito-vacio').hidden = cantidad > 0;
    $('#carrito-pie').hidden = cantidad === 0;

    $('#carrito-lista').innerHTML = carrito.map((i) => `
        <li class="item">
            ${i.imagen ? `<img src="${i.imagen}" alt="" width="60" height="80">` : `<span class="item__ico" aria-hidden="true">${i.icono}</span>`}
            <div class="item__datos">
                <strong>${i.titulo}</strong>
                <span>${precio(i.precio)} c/u</span>
                <div class="item__cant">
                    <button type="button" data-accion="menos" data-id="${i.id}" aria-label="Restar una unidad de ${i.titulo}">−</button>
                    <span aria-label="Cantidad">${i.cant}</span>
                    <button type="button" data-accion="mas" data-id="${i.id}" aria-label="Sumar una unidad de ${i.titulo}">+</button>
                </div>
            </div>
            <div class="item__sub">
                <span>${precio(i.precio * i.cant)}</span>
                <button type="button" data-accion="quitar" data-id="${i.id}" aria-label="Eliminar ${i.titulo} del carrito">Eliminar</button>
            </div>
        </li>`).join('');
}

$('#carrito-lista').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accion]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.accion === 'mas') cambiarCantidad(id, 1);
    if (btn.dataset.accion === 'menos') cambiarCantidad(id, -1);
    if (btn.dataset.accion === 'quitar') eliminar(id);
});

$('#btn-vaciar').addEventListener('click', () => {
    carrito = [];
    actualizar();
});

$('#btn-comprar').addEventListener('click', () => {
    const total = carrito.reduce((s, i) => s + i.precio * i.cant, 0);
    carrito = [];
    actualizar();
    $('#carrito-msg').textContent = `¡Gracias por tu compra! Total simulado: ${precio(total)}.`;
});

let temporizador;
function aviso(texto) {
    const el = $('#aviso');
    el.textContent = texto;
    el.classList.add('aviso--visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(() => el.classList.remove('aviso--visible'), 2200);
}

/* ---------- Formulario: validación + envío a Formspree ---------- */
const form = $('#formulario');
const reglas = {
    nombre: (v) => v.trim().length >= 2 || 'Ingresá tu nombre (mínimo 2 letras).',
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Ingresá un correo válido, por ejemplo nombre@correo.com.',
    mensaje: (v) => v.trim().length >= 10 || 'El mensaje debe tener al menos 10 caracteres.'
};

function validar(campo) {
    const resultado = reglas[campo.name](campo.value);
    const ok = resultado === true;
    $('#error-' + campo.name).textContent = ok ? '' : resultado;
    campo.setAttribute('aria-invalid', String(!ok));
    return ok;
}

const campos = [...form.querySelectorAll('input, textarea')];
campos.forEach((c) => c.addEventListener('blur', () => validar(c)));

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const estado = $('#estado-form');
    const validos = campos.map(validar);
    if (!validos.every(Boolean)) {
        campos[validos.indexOf(false)].focus();
        estado.textContent = 'Revisá los campos marcados.';
        return;
    }
    try {
        const resp = await fetch(form.action, {
            method: 'POST',
            body: new FormData(form),
            headers: { Accept: 'application/json' }
        });
        if (!resp.ok) throw new Error(resp.status);
        form.reset();
        estado.textContent = '¡Mensaje enviado! Te respondemos pronto.';
    } catch {
        estado.textContent = 'No pudimos enviar el mensaje. Intentá de nuevo.';
    }
});

/* ---------- Categorías y menú de Productos ---------- */
const NOMBRES = { todos: 'Todos los productos', rostro: 'Rostro', ojos: 'Ojos', labios: 'Labios', cejas: 'Cejas', boxes: 'Boxes' };
let categoriaActual = 'todos';

function mostrar(cat) {
    categoriaActual = cat;
    const cont = $('#lista-productos');
    const lista = cat === 'todos' ? productos : productos.filter((p) => p.categoria === cat);
    cont.innerHTML = '';
    lista.forEach((p) => cont.append(crearCard(p)));
    if (!lista.length) cont.innerHTML = '<p class="mensaje">Todavía no hay productos en esta categoría.</p>';
    document.querySelectorAll('[data-categoria]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.categoria === cat)));
    $('#filtro-estado').textContent = `Mostrando: ${NOMBRES[cat]} (${lista.length})`;
}

const menu = $('.menu-productos');
const btnMenu = $('#btn-productos');

function cerrarMenu() {
    menu.classList.remove('abierto');
    btnMenu.setAttribute('aria-expanded', 'false');
}

btnMenu.addEventListener('click', () => {
    menu.classList.remove('forzar-cierre');
    btnMenu.setAttribute('aria-expanded', String(menu.classList.toggle('abierto')));
});
menu.addEventListener('mouseenter', () => btnMenu.setAttribute('aria-expanded', 'true'));
menu.addEventListener('mouseleave', () => {
    menu.classList.remove('forzar-cierre');
    btnMenu.setAttribute('aria-expanded', String(menu.classList.contains('abierto')));
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenu(); });

document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-categoria]');
    if (btn) {
        if (productos.length) mostrar(btn.dataset.categoria);
        cerrarMenu();
        menu.classList.add('forzar-cierre');
        $('#productos').scrollIntoView({ behavior: 'smooth' });
    } else if (!e.target.closest('.menu-productos')) {
        cerrarMenu();
    }
});

/* ---------- Inicio ---------- */
actualizar();
cargarProductos();
