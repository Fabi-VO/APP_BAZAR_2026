// Import the functions you need from the SDKs you need. Firebase
import {
  getDoc,
  setDoc,
  onSnapshot,
  enableIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


import { auth, db, tiendaDocRef } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const modalLogin = document.getElementById("modal-login");
const formLogin = document.getElementById("form-login");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginError = document.getElementById("login-error");
const btnLoginSubmit = document.getElementById("btn-login-submit");

let appIniciada = false;

function mostrarLogin(mensajeError = "") {
  modalLogin?.classList.remove("hidden");
  if (loginError) {
    loginError.textContent = mensajeError;
    loginError.classList.toggle("hidden", !mensajeError);
  }
}

function ocultarLogin() {
  modalLogin?.classList.add("hidden");
  if (loginError) {
    loginError.textContent = "";
    loginError.classList.add("hidden");
  }
}

formLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!loginEmail || !loginPassword || !btnLoginSubmit) return;

  btnLoginSubmit.disabled = true;
  ocultarLogin();

  try {
    await signInWithEmailAndPassword(
      auth,
      loginEmail.value.trim(),
      loginPassword.value
    );
    loginPassword.value = "";
  } catch (err) {
    let msg = "No se pudo iniciar sesión. Revisa el correo y la contraseña.";
    if (err?.code === "auth/invalid-credential" || err?.code === "auth/wrong-password" || err?.code === "auth/user-not-found") {
      msg = "Correo o contraseña incorrectos.";
    } else if (err?.code === "auth/too-many-requests") {
      msg = "Demasiados intentos. Espera un momento e intenta de nuevo.";
    }
    mostrarLogin(msg);
  } finally {
    btnLoginSubmit.disabled = false;
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    ocultarLogin();
    // Solo inicializamos listeners y sincronización una vez por sesión activa
    if (!appIniciada) {
      appIniciada = true;
      iniciarTienda(user); // <-- aquí llamas a tu función principal que arma la UI y el onSnapshot
    }
  } else {
    mostrarLogin();
  }
});



const STORAGE_KEY = "tienda_mvp_state_v1";

const CATEGORIAS = [
  "Todas",
  "Papelería e Impresiones",
  "Víveres",
  "Lácteos y Carnes",
  "Limpieza y Hogar",
  "Otros"
];

const PRODUCTOS_INICIALES = [
  { id: "p1", nombre: "Copia B/N", precio: 0.05, categoria: "Papelería e Impresiones", stock: null },
  { id: "p2", nombre: "Impresión B/N", precio: 0.10, categoria: "Papelería e Impresiones", stock: null },
  { id: "p3", nombre: "Impresión Color", precio: 0.25, categoria: "Papelería e Impresiones", stock: null },
  { id: "p4", nombre: "Lápiz / Esfero", precio: 0.35, categoria: "Papelería e Impresiones", stock: 30 },
  { id: "p5", nombre: "Papel Higiénico", precio: 0.75, categoria: "Limpieza y Hogar", stock: 20 },
  { id: "p6", nombre: "Fideo (funda)", precio: 0.80, categoria: "Víveres", stock: 25 },
  { id: "p7", nombre: "Arroz (libra)", precio: 0.65, categoria: "Víveres", stock: 40 },
  { id: "p8", nombre: "Queso", precio: 1.50, categoria: "Lácteos y Carnes", stock: null },
  { id: "p9", nombre: "Pollo", precio: 1.50, categoria: "Lácteos y Carnes", stock: null },
];

function hoyISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function diasDesde(fechaISO) {
  const inicio = new Date(fechaISO + "T00:00:00");
  const ahora = new Date(hoyISO() + "T00:00:00");
  const diff = Math.floor((ahora - inicio) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function crearDatosDemo() {
  const hace3Dias = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  const ayer = new Date(Date.now() - 1 * 86400000).toISOString().slice(0, 10);

  return {
    productos: PRODUCTOS_INICIALES,
    ventas: [
      {
        id: "v_demo_1",
        fecha: ayer,
        hora: "16:20",
        metodo: "efectivo",
        total: 14.50,
        items: [
          { nombre: "Impresión Color", precio: 0.25, cantidad: 10, categoria: "Papelería e Impresiones" },
          { nombre: "Arroz (libra)", precio: 0.65, cantidad: 8, categoria: "Víveres" },
          { nombre: "Queso / Pollo", precio: 1.50, cantidad: 4, categoria: "Lácteos y Carnes" }
        ]
      }
    ],
    salidas: [
      {
        id: "s_demo_1",
        fecha: ayer,
        hora: "11:10",
        tipo: "Proveedor",
        monto: 6.00,
        nota: "Queso fresco"
      }
    ],
    fiados: [
      {
        id: "f_demo_1",
        cliente: "Hermana del culto",
        saldo: 3.00,
        fechaInicio: hace3Dias,
        detalle: "Víveres y copias",
        estado: "pendiente"
      }
    ]
  };
}


let productoInventarioActivoId = null;

function cambiarVista(vista) {
  const vistaCaja = document.getElementById("vista-caja");
  const vistaInventario = document.getElementById("vista-inventario");
  if (!vistaCaja || !vistaInventario) return;

  if (vista === "inventario") {
    vistaCaja.classList.add("hidden");
    vistaInventario.classList.remove("hidden");
    renderInventario();
  } else {
    vistaInventario.classList.add("hidden");
    vistaCaja.classList.remove("hidden");
    renderAll();
  }
}

document.getElementById("btn-ver-inventario")?.addEventListener("click", () => {
  cambiarVista("inventario");
});

document.getElementById("btn-volver-caja")?.addEventListener("click", () => {
  cambiarVista("caja");
});



let state = {
  productos: PRODUCTOS_INICIALES,
  ventas: [],
  salidas: [],
  fiados: [],
  carrito: [],
  categoriaActiva: "Todas",
  productoSeleccionado: null
};

let graficaVentas = null;
let ignorarSiguienteSnapshot = false;

function guardarLocalSolo() {
  const { carrito, categoriaActiva, productoSeleccionado, ...persistente } = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(persistente));
}

async function guardarEstado() {
  guardarLocalSolo();
  if (!tiendaDocRef || !auth.currentUser) return;

  try {
    ignorarSiguienteSnapshot = true;
    await setDoc(
      tiendaDocRef,
      {
        productos: state.productos,
        ventas: state.ventas,
        salidas: state.salidas,
        fiados: state.fiados,
        updatedAt: Date.now()
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Error guardando en Firestore:", err);
  }
}

function cargarEstado() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    state.productos = parsed.productos || PRODUCTOS_INICIALES;
    state.ventas = parsed.ventas || [];
    state.salidas = parsed.salidas || [];
    state.fiados = parsed.fiados || [];
  } catch {
    // Si hay corrupción local, conserva estado inicial limpio
  }
}

async function initFirebase() {
  try {
    try {
      await enableIndexedDbPersistence(db);
    } catch {
      // Evita aviso si hay más de una pestaña abierta
    }

    const snap = await getDoc(tiendaDocRef);
    if (!snap.exists()) {
      ignorarSiguienteSnapshot = true;
      await setDoc(tiendaDocRef, {
        productos: state.productos,
        ventas: state.ventas,
        salidas: state.salidas,
        fiados: state.fiados,
        updatedAt: Date.now()
      });
    }

    onSnapshot(tiendaDocRef, (docSnap) => {
      if (!docSnap.exists()) return;
      if (ignorarSiguienteSnapshot) {
        ignorarSiguienteSnapshot = false;
        return;
      }
      const data = docSnap.data();
      state.productos = data.productos || PRODUCTOS_INICIALES;
      state.ventas = data.ventas || [];
      state.salidas = data.salidas || [];
      state.fiados = data.fiados || [];
      guardarLocalSolo();
      renderAll();
    });
  } catch (err) {
    console.error("Error conectando con Firestore:", err);
  }
}

function money(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

// --- Selección rápida y medidas ---
function limpiarSeleccionProducto() {
  state.productoSeleccionado = null;
  const barra = document.getElementById("barra-medidas");
  if (barra) barra.classList.add("hidden");
}

function seleccionarProductoParaMedida(prod) {
  state.productoSeleccionado = prod;
  document.getElementById("libre-nombre").value = prod.nombre;
  document.getElementById("libre-monto").value = Number(prod.precio).toFixed(2);
  document.getElementById("libre-categoria").value = prod.categoria;
  document.getElementById("sugerencias-producto").classList.add("hidden");

  const barra = document.getElementById("barra-medidas");
  if (!barra) return;

  document.getElementById("medida-prod-nombre").textContent =
    `${prod.nombre} (${money(prod.precio)} base)`;

  const stockTxt =
    prod.stock !== null && prod.stock !== undefined
      ? `Stock: ${Number(prod.stock).toFixed(2).replace(/\.00$/, "")}`
      : "Sin control de stock";
  document.getElementById("medida-prod-stock").textContent = stockTxt;
  barra.classList.remove("hidden");
}

function aplicarMedidaRapida(tipoMedida) {
  const prod = state.productoSeleccionado;
  const nombreInput = document.getElementById("libre-nombre").value.trim();
  const montoActual = parseFloat(document.getElementById("libre-monto").value) || 0;
  const cat = document.getElementById("libre-categoria").value;

  const basePrecio = prod ? Number(prod.precio) : montoActual;
  if (!(basePrecio > 0)) {
    alert("Escribe o elige primero un producto con precio base.");
    return;
  }

  let factor = 1;
  let etiqueta = "";
  let descStock = 1;

  if (tipoMedida === "4oz") {
    factor = 0.25;
    descStock = 0.25;
    etiqueta = "4 oz";
  } else if (tipoMedida === "1/2lb") {
    factor = 0.5;
    descStock = 0.5;
    etiqueta = "1/2 lb";
  } else if (tipoMedida === "1lb") {
    factor = 1;
    descStock = 1;
    etiqueta = "1 lb";
  } else if (tipoMedida === "1ud") {
    factor = 1;
    descStock = 1;
    etiqueta = "1 ud.";
  }

  const precioCalculado = Number((basePrecio * factor).toFixed(2));
  const baseNombre = prod ? prod.nombre : nombreInput;
  const nombreFinal = etiqueta ? `${baseNombre} (${etiqueta})` : baseNombre;

  agregarAlCarrito({
    productoId: prod ? prod.id : null,
    nombre: nombreFinal,
    precio: precioCalculado,
    cantidad: 1,
    descStock: prod && prod.stock !== null && prod.stock !== undefined ? descStock : 0,
    categoria: cat
  });
}

function renderSugerencias(texto) {
  const box = document.getElementById("sugerencias-producto");
  if (!box) return;

  const q = texto.trim().toLowerCase();
  if (!q) {
    box.classList.add("hidden");
    return;
  }

  const matches = state.productos.filter(
    (p) => p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q)
  );

  if (matches.length === 0) {
    box.classList.add("hidden");
    return;
  }

  box.innerHTML = "";
  matches.slice(0, 6).forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sugerencia-item";
    const stockInfo =
      p.stock !== null && p.stock !== undefined
        ? ` · Stock: ${Number(p.stock).toFixed(2).replace(/\.00$/, "")}`
        : "";
    btn.innerHTML = `
      <span><strong>${p.nombre}</strong> <small class="muted">${p.categoria}${stockInfo}</small></span>
      <strong>${money(p.precio)}</strong>
    `;
    btn.addEventListener("click", () => seleccionarProductoParaMedida(p));
    box.appendChild(btn);
  });

  box.classList.remove("hidden");
}

// --- Carrito ---
function agregarAlCarrito(item) {
  const existente = state.carrito.find(
    (x) => x.nombre === item.nombre && Number(x.precio) === Number(item.precio)
  );
  if (existente) {
    existente.cantidad += item.cantidad || 1;
  } else {
    state.carrito.push({
      productoId: item.productoId || null,
      nombre: item.nombre,
      precio: Number(item.precio),
      cantidad: item.cantidad || 1,
      descStock: Number(item.descStock || 0),
      categoria: item.categoria || "Otros"
    });
  }
  renderCarrito();
}

function cambiarCantidad(index, delta) {
  const item = state.carrito[index];
  if (!item) return;
  item.cantidad += delta;
  if (item.cantidad <= 0) {
    state.carrito.splice(index, 1);
  }
  renderCarrito();
}

function totalCarrito() {
  return state.carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
}

function calcularVuelto() {
  const recibido = parseFloat(document.getElementById("efectivo-recibido").value) || 0;
  const total = totalCarrito();
  const vuelto = recibido > total ? recibido - total : 0;
  document.getElementById("vuelto-calculado").textContent = money(vuelto);
}


function tieneStockSuficiente(items) {
  for (const it of items) {
    if (!it.productoId || !(it.descStock > 0)) continue;
    const prod = state.productos.find((p) => p.id === it.productoId);
    if (!prod || prod.stock === null || prod.stock === undefined) continue;

    const requerido = Number((it.descStock * (it.cantidad || 1)).toFixed(2));
    const disponible = Number(prod.stock || 0);

    if (disponible <= 0) {
      alert(`"${prod.nombre}" está agotado. Registra una entrada en Inventario antes de vender.`);
      return false;
    }
    if (requerido > disponible) {
      alert(`Solo quedan ${disponible} de "${prod.nombre}" (intentas vender ${requerido}).`);
      return false;
    }
  }
  return true;
}

function descontarInventarioVenta(items) {
  items.forEach((it) => {
    if (!it.productoId || !(it.descStock > 0)) return;
    const prod = state.productos.find((p) => p.id === it.productoId);
    if (!prod || prod.stock === null || prod.stock === undefined) return;

    const resta = it.descStock * (it.cantidad || 1);
    prod.stock = Math.max(0, Number((Number(prod.stock) - resta).toFixed(2)));
  });
}

function registrarVenta(metodo, clienteFiado = "") {
  const total = totalCarrito();
  if (total <= 0) {
    alert("Agrega al menos un producto o monto antes de cobrar.");
    return;
  }

  if (!tieneStockSuficiente(state.carrito)) {
    return;
  }

  const ahora = new Date();
  const hora = ahora.toTimeString().slice(0, 5);
  const fecha = hoyISO();

  state.ventas.push({
    id: "v_" + Date.now(),
    fecha,
    hora,
    metodo,
    total: Number(total.toFixed(2)),
    items: state.carrito.map((x) => ({ ...x }))
  });

  registrarMovimientosSalidaPorVenta(state.carrito);
  descontarInventarioVenta(state.carrito);

  if (metodo === "fiado") {
    state.fiados.push({
      id: "f_" + Date.now(),
      cliente: clienteFiado.trim() || "Cliente sin nombre",
      saldo: Number(total.toFixed(2)),
      fechaInicio: fecha,
      detalle: state.carrito.map((x) => `${x.cantidad}x ${x.nombre}`).join(", "),
      estado: "pendiente"
    });
  }

  state.carrito = [];
  limpiarSeleccionProducto();
  document.getElementById("efectivo-recibido").value = "";
  guardarEstado();
  renderAll();
  renderInventario();
}


// --- Renderizado ---
function renderCategorias() {
  const cont = document.getElementById("filtros-categoria");
  cont.innerHTML = "";
  CATEGORIAS.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (state.categoriaActiva === cat ? " active" : "");
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.categoriaActiva = cat;
      renderCategorias();
      renderCatalogo();
    });
    cont.appendChild(btn);
  });
}

function renderCatalogo() {
  const grid = document.getElementById("catalogo-grid");
  grid.innerHTML = "";

  const filtrados =
    state.categoriaActiva === "Todas"
      ? state.productos
      : state.productos.filter((p) => p.categoria === state.categoriaActiva);

  filtrados.forEach((prod) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "prod-btn";
    const stockTag =
      prod.stock !== null && prod.stock !== undefined
        ? `<div class="prod-cat">Stock: ${Number(prod.stock).toFixed(2).replace(/\.00$/, "")}</div>`
        : `<div class="prod-cat">${prod.categoria}</div>`;

    btn.innerHTML = `
      <div>
        <div class="prod-nombre">${prod.nombre}</div>
        ${stockTag}
      </div>
      <div class="prod-precio">${money(prod.precio)}</div>
    `;
    btn.addEventListener("click", () => {
      seleccionarProductoParaMedida(prod);
      agregarAlCarrito({
        productoId: prod.id,
        nombre: prod.nombre,
        precio: prod.precio,
        cantidad: 1,
        descStock: prod.stock !== null && prod.stock !== undefined ? 1 : 0,
        categoria: prod.categoria
      });
    });
    grid.appendChild(btn);
  });
}

function renderCarrito() {
  const lista = document.getElementById("lista-carrito");
  lista.innerHTML = "";

  if (state.carrito.length === 0) {
    lista.innerHTML = `<li class="vacio">Agrega un producto o escribe un monto libre para cobrar.</li>`;
  } else {
    state.carrito.forEach((item, idx) => {
      const li = document.createElement("li");
      li.className = "carrito-item";
      li.innerHTML = `
        <div class="carrito-item-info">
          <strong>${item.nombre}</strong>
          <small>${money(item.precio)} c/u · Subtotal: ${money(item.precio * item.cantidad)}</small>
        </div>
        <div class="carrito-controles">
          <button type="button" class="qty-btn" data-idx="${idx}" data-d="-1">-</button>
          <span>${item.cantidad}</span>
          <button type="button" class="qty-btn" data-idx="${idx}" data-d="1">+</button>
        </div>
      `;
      lista.appendChild(li);
    });

    lista.querySelectorAll(".qty-btn").forEach((b) => {
      b.addEventListener("click", () => {
        cambiarCantidad(Number(b.dataset.idx), Number(b.dataset.d));
      });
    });
  }

  document.getElementById("carrito-total").textContent = money(totalCarrito());
  calcularVuelto();
}

function renderBannerFiados() {
  const banner = document.getElementById("banner-fiados");
  const pendientes = state.fiados.filter((f) => f.estado === "pendiente" && f.saldo > 0);

  if (pendientes.length === 0) {
    banner.classList.add("hidden");
    return;
  }

  banner.classList.remove("hidden");
  document.getElementById("fiados-contador").textContent =
    `${pendientes.length} ${pendientes.length === 1 ? "fiado pendiente" : "fiados pendientes"}`;

  const masAntiguo = [...pendientes].sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))[0];
  const dias = diasDesde(masAntiguo.fechaInicio);
  const textoDias = dias === 0 ? "hoy" : `hace ${dias} ${dias === 1 ? "día" : "días"}`;

  document.getElementById("fiados-destacado").textContent =
    `${masAntiguo.cliente} debe ${money(masAntiguo.saldo)} desde ${textoDias} (clic para ver detalles)`;
}

function renderGraficaVentas(ventasPorDia, promedioDiario) {
  const canvas = document.getElementById("grafica-ventas");
  const resumen = document.getElementById("grafica-resumen");
  if (!canvas || typeof Chart === "undefined") return;

  const fechasOrdenadas = Object.keys(ventasPorDia).sort();
  const ultimasFechas = fechasOrdenadas.slice(-7);
  const valores = ultimasFechas.map((f) => Number(ventasPorDia[f].toFixed(2)));

  if (resumen) {
    resumen.textContent =
      ultimasFechas.length > 0 ? `Prom.: ${money(promedioDiario)}/día` : "Sin datos aún";
  }

  if (graficaVentas) {
    graficaVentas.destroy();
  }

  graficaVentas = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: ultimasFechas,
      datasets: [
        {
          label: "Ventas ($)",
          data: valores,
          backgroundColor: "rgba(29, 78, 216, 0.75)",
          borderColor: "#1d4ed8",
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (val) => `$${val}`
          }
        }
      }
    }
  });
}

function renderKPIsYEstadisticas() {
  const hoy = hoyISO();
  const ventasHoy = state.ventas.filter((v) => v.fecha === hoy);
  const salidasHoy = state.salidas.filter((s) => s.fecha === hoy);

  const totalVentasHoy = ventasHoy.reduce((acc, v) => acc + v.total, 0);
  const totalSalidasHoy = salidasHoy.reduce((acc, s) => acc + s.monto, 0);
  const netoHoy = totalVentasHoy - totalSalidasHoy;

  const ventasPorDia = {};
  state.ventas.forEach((v) => {
    ventasPorDia[v.fecha] = (ventasPorDia[v.fecha] || 0) + v.total;
  });

  const diasConVenta = Object.keys(ventasPorDia);
  const promedioDiario =
    diasConVenta.length > 0
      ? diasConVenta.reduce((acc, d) => acc + ventasPorDia[d], 0) / diasConVenta.length
      : 0;

  document.getElementById("kpi-ventas-hoy").textContent = money(totalVentasHoy);
  document.getElementById("kpi-salidas-hoy").textContent = `-${money(totalSalidasHoy)}`;
  document.getElementById("kpi-neto-hoy").textContent = money(netoHoy);
  document.getElementById("kpi-promedio-diario").textContent = money(promedioDiario);

  renderGraficaVentas(ventasPorDia, promedioDiario);

  const acumuladoItems = {};
  state.ventas.forEach((v) => {
    v.items.forEach((it) => {
      if (!acumuladoItems[it.nombre]) {
        acumuladoItems[it.nombre] = { nombre: it.nombre, cantidad: 0, ingreso: 0 };
      }
      acumuladoItems[it.nombre].cantidad += it.cantidad;
      acumuladoItems[it.nombre].ingreso += it.precio * it.cantidad;
    });
  });

  const ranking = Object.values(acumuladoItems)
    .sort((a, b) => b.ingreso - a.ingreso)
    .slice(0, 6);

  const topLista = document.getElementById("lista-top-productos");
  topLista.innerHTML = "";
  if (ranking.length === 0) {
    topLista.innerHTML = `<li class="muted">Aún no hay ventas registradas.</li>`;
  } else {
    ranking.forEach((r, i) => {
      const li = document.createElement("li");
      li.className = "ranking-item";
      li.innerHTML = `
        <span><strong>#${i + 1} ${r.nombre}</strong> <small class="muted">(${r.cantidad} ud.)</small></span>
        <strong>${money(r.ingreso)}</strong>
      `;
      topLista.appendChild(li);
    });
  }

  const movs = [
    ...ventasHoy.map((v) => ({
      hora: v.hora,
      texto: `Venta (${v.metodo}) · ${v.items.map((x) => x.nombre).join(", ")}`,
      monto: `+${money(v.total)}`,
      clase: "success"
    })),
    ...salidasHoy.map((s) => ({
      hora: s.hora,
      texto: `Salida [${s.tipo}]${s.nota ? " — " + s.nota : ""}`,
      monto: `-${money(s.monto)}`,
      clase: "danger"
    }))
  ].sort((a, b) => b.hora.localeCompare(a.hora));

  const movLista = document.getElementById("lista-movimientos-hoy");
  movLista.innerHTML = "";
  if (movs.length === 0) {
    movLista.innerHTML = `<li class="muted">Sin movimientos registrados hoy.</li>`;
  } else {
    movs.forEach((m) => {
      const li = document.createElement("li");
      li.className = "mov-item";
      li.innerHTML = `
        <span><small class="muted">${m.hora}</small> ${m.texto}</span>
        <strong class="${m.clase}">${m.monto}</strong>
      `;
      movLista.appendChild(li);
    });
  }
}

function renderModalFiados() {
  const cont = document.getElementById("fiados-lista-detalle");
  cont.innerHTML = "";
  const pendientes = state.fiados.filter((f) => f.estado === "pendiente" && f.saldo > 0);

  if (pendientes.length === 0) {
    cont.innerHTML = `<p class="muted">No hay cuentas pendientes por cobrar.</p>`;
    return;
  }

  pendientes.forEach((f) => {
    const dias = diasDesde(f.fechaInicio);
    const card = document.createElement("div");
    card.className = "fiado-card";
    card.innerHTML = `
      <div>
        <strong>${f.cliente}</strong> · <span class="danger">${money(f.saldo)}</span>
        <div class="muted">Desde hace ${dias} ${dias === 1 ? "día" : "días"} (${f.fechaInicio})${f.detalle ? " · " + f.detalle : ""}</div>
      </div>
      <div class="fiado-acciones">
        <input type="number" step="0.01" min="0.01" max="${f.saldo}" placeholder="Abono $" id="abono-${f.id}" />
        <button type="button" class="btn btn-small btn-success" data-abonar="${f.id}">Abonar</button>
        <button type="button" class="btn btn-small btn-outline" data-saldar="${f.id}">Saldar</button>
      </div>
    `;
    cont.appendChild(card);
  });

  cont.querySelectorAll("[data-abonar]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.abonar;
      const input = document.getElementById("abono-" + id);
      const montoAbono = parseFloat(input.value) || 0;
      const fiado = state.fiados.find((x) => x.id === id);
      if (!fiado || montoAbono <= 0) return;

      const realAbono = Math.min(montoAbono, fiado.saldo);
      fiado.saldo = Number((fiado.saldo - realAbono).toFixed(2));
      if (fiado.saldo <= 0) {
        fiado.saldo = 0;
        fiado.estado = "pagado";
      }

      state.ventas.push({
        id: "v_abono_" + Date.now(),
        fecha: hoyISO(),
        hora: new Date().toTimeString().slice(0, 5),
        metodo: "abono fiado",
        total: realAbono,
        items: [{ nombre: `Abono fiado: ${fiado.cliente}`, precio: realAbono, cantidad: 1, categoria: "Otros" }]
      });

      guardarEstado();
      renderAll();
      renderModalFiados();
    });
  });

  cont.querySelectorAll("[data-saldar]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.saldar;
      const fiado = state.fiados.find((x) => x.id === id);
      if (!fiado) return;

      const restante = fiado.saldo;
      fiado.saldo = 0;
      fiado.estado = "pagado";

      if (restante > 0) {
        state.ventas.push({
          id: "v_saldar_" + Date.now(),
          fecha: hoyISO(),
          hora: new Date().toTimeString().slice(0, 5),
          metodo: "abono fiado",
          total: restante,
          items: [{ nombre: `Pago total fiado: ${fiado.cliente}`, precio: restante, cantidad: 1, categoria: "Otros" }]
        });
      }

      guardarEstado();
      renderAll();
      renderModalFiados();
    });
  });
}


function normalizarMovimientosProducto(prod) {
  if (Array.isArray(prod.movimientos)) return prod.movimientos;
  if (typeof prod.stock === "number") {
    return [
      {
        id: "mov_init_" + prod.id,
        fecha: new Date().toISOString(),
        tipo: "entrada",
        cantidad: Number(prod.stock),
        costoUnitario: Number(prod.precioCompra ?? 0),
        nota: "Stock inicial"
      }
    ];
  }
  return [];
}

function obtenerEstadoStock(prod) {
  if (prod.stock === null || prod.stock === undefined) {
    return { etiqueta: "Sin control", clase: "muted" };
  }
  const stockNum = Number(prod.stock);
  const minimo = Number(prod.stockMinimo ?? 3);
  if (stockNum <= 0) return { etiqueta: "Agotado", clase: "danger" };
  if (stockNum <= minimo) return { etiqueta: "Stock bajo", clase: "warning" };
  return { etiqueta: "Disponible", clase: "success" };
}

function registrarEntradaStock(productoId, cantidad, precioCompraNuevo = null, nota = "Ingreso de mercadería") {
  const cant = parseFloat(cantidad);
  if (Number.isNaN(cant) || cant <= 0) return;

  state.productos = state.productos.map((prod) => {
    if (prod.id !== productoId) return prod;

    const costoUnitario =
      precioCompraNuevo !== null && !Number.isNaN(parseFloat(precioCompraNuevo))
        ? Number(parseFloat(precioCompraNuevo).toFixed(2))
        : Number(prod.precioCompra ?? 0);

    const stockBase = prod.stock === null || prod.stock === undefined ? 0 : Number(prod.stock);
    const nuevoStock = Number((stockBase + cant).toFixed(2));
    const movsPrevios = normalizarMovimientosProducto(prod);

    return {
      ...prod,
      precioCompra: costoUnitario,
      stock: nuevoStock,
      movimientos: [
        {
          id: "mov_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          fecha: new Date().toISOString(),
          tipo: "entrada",
          cantidad: Number(cant.toFixed(2)),
          costoUnitario,
          nota
        },
        ...movsPrevios
      ]
    };
  });

  guardarEstado();
  renderAll();
  renderInventario();
}

function registrarMovimientosSalidaPorVenta(items) {
  items.forEach((it) => {
    if (!it.productoId || !(it.descStock > 0)) return;
    const prod = state.productos.find((p) => p.id === it.productoId);
    if (!prod || prod.stock === null || prod.stock === undefined) return;

    const cantVendida = Number((it.descStock * (it.cantidad || 1)).toFixed(2));
    if (cantVendida <= 0) return;

    const movsPrevios = normalizarMovimientosProducto(prod);
    prod.movimientos = [
      {
        id: "mov_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        fecha: new Date().toISOString(),
        tipo: "venta",
        cantidad: -cantVendida,
        precioUnitario: Number(it.precio || prod.precio || 0),
        nota: `Venta: ${it.nombre}`
      },
      ...movsPrevios
    ];
  });
}

function calcularVendidoUltimos7Dias(prod) {
  const hace7Dias = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const movs = normalizarMovimientosProducto(prod);

  const total = movs
    .filter((m) => m.tipo === "venta" && new Date(m.fecha).getTime() >= hace7Dias)
    .reduce((acc, m) => acc + Math.abs(Number(m.cantidad) || 0), 0);

  return Number(total.toFixed(2));
}

function renderDetalleInventarioProducto() {
  const box = document.getElementById("inventario-detalle-producto");
  if (!box) return;

  const prod = state.productos.find((p) => p.id === productoInventarioActivoId);
  if (!prod) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }

  const historial = [...normalizarMovimientosProducto(prod)].sort(
    (a, b) => new Date(b.fecha) - new Date(a.fecha)
  );

  const historialHtml = historial.length
    ? historial
        .slice(0, 8)
        .map((m) => {
          const signo = Number(m.cantidad) > 0 ? "+" : "";
          const cantFmt = Number(m.cantidad).toFixed(2).replace(/\.00$/, "");
          const fechaFmt = new Date(m.fecha).toLocaleDateString("es-EC", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
          });
          const costoTxt =
            m.tipo === "entrada" && m.costoUnitario > 0
              ? ` · Compra: ${money(m.costoUnitario)}`
              : "";
          return `<li><small>${fechaFmt} · <strong>${signo}${cantFmt}</strong> (${m.tipo}${costoTxt}) — ${m.nota || ""}</small></li>`;
        })
        .join("")
    : `<li><small class="muted">Sin movimientos registrados aún.</small></li>`;

  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="inv-top">
      <div>
        <strong>${prod.nombre}</strong> <small class="muted">(${prod.categoria})</small>
      </div>
      <button type="button" class="btn btn-small btn-ghost" id="btn-cerrar-detalle-inv">Ocultar</button>
    </div>

    <form class="inv-form-entrada" data-prod-id="${prod.id}">
      <input type="number" name="cantEntrada" step="0.01" min="0.01" placeholder="+ Cant." required />
      <input type="number" name="precioCompra" step="0.01" min="0" placeholder="Compra $" />
      <input type="text" name="notaEntrada" placeholder="Nota (ej. Proveedor)" style="width: 160px;" />
      <button type="submit" class="btn btn-small btn-primary">+ Registrar Entrada</button>
    </form>

    <ul class="inv-historial">${historialHtml}</ul>
  `;

  document.getElementById("btn-cerrar-detalle-inv")?.addEventListener("click", () => {
    productoInventarioActivoId = null;
    renderDetalleInventarioProducto();
  });

  box.querySelector(".inv-form-entrada")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const cant = parseFloat(e.target.querySelector('input[name="cantEntrada"]')?.value);
    const compraRaw = e.target.querySelector('input[name="precioCompra"]')?.value;
    const compra = compraRaw === "" ? null : parseFloat(compraRaw);
    const nota = e.target.querySelector('input[name="notaEntrada"]')?.value.trim() || "Ingreso de stock";

    if (Number.isNaN(cant) || cant <= 0) return;
    registrarEntradaStock(prod.id, cant, compra, nota);
    e.target.reset();
  });
}

function renderInventario() {
  const vistaInventario = document.getElementById("vista-inventario");
  const tbody = document.getElementById("inventario-lista");
  if (!vistaInventario || !tbody || vistaInventario.classList.contains("hidden")) return;

  const texto = (document.getElementById("buscar-inventario")?.value || "").trim().toLowerCase();
  const estadoFiltro = document.getElementById("filtro-estado-inventario")?.value || "todos";

  const lista = state.productos.filter((p) => {
    const matchNombre =
      !texto ||
      p.nombre.toLowerCase().includes(texto) ||
      (p.categoria || "").toLowerCase().includes(texto);
    if (!matchNombre) return false;

    const estado = obtenerEstadoStock(p);
    if (estadoFiltro === "ok") return estado.etiqueta === "Disponible";
    if (estadoFiltro === "bajo") return estado.etiqueta === "Stock bajo";
    if (estadoFiltro === "agotado") return estado.etiqueta === "Agotado";
    return true;
  });

  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="muted">No hay productos que coincidan con el filtro.</td></tr>`;
    renderDetalleInventarioProducto();
    return;
  }

  tbody.innerHTML = lista
    .map((p) => {
      const estado = obtenerEstadoStock(p);
      const vendido7d = calcularVendidoUltimos7Dias(p);
      const stockTexto =
        p.stock === null || p.stock === undefined
          ? "Sin control"
          : `${Number(p.stock).toFixed(2).replace(/\.00$/, "")}`;
      const compraTexto =
        p.precioCompra !== undefined && p.precioCompra !== null && Number(p.precioCompra) > 0
          ? money(p.precioCompra)
          : "—";
      const ventaTexto = money(p.precio);

      return `
        <tr data-id="${p.id}">
          <td>
            <strong>${p.nombre}</strong>
            <div><small class="muted">${p.categoria}</small></div>
          </td>
          <td><span class="inv-badge ${estado.clase}">${estado.etiqueta}</span></td>
          <td><strong>${stockTexto}</strong></td>
          <td>${vendido7d}</td>
          <td>${compraTexto}</td>
          <td>${ventaTexto}</td>
          <td>
            <button type="button" class="btn btn-small btn-outline btn-ver-mov-prod" data-id="${p.id}">
              Entrada / Hist.
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".btn-ver-mov-prod").forEach((btn) => {
    btn.addEventListener("click", () => {
      productoInventarioActivoId = btn.dataset.id;
      renderDetalleInventarioProducto();
    });
  });

  renderDetalleInventarioProducto();
}

function renderAll() {
  document.getElementById("fecha-actual").textContent = new Date().toLocaleDateString("es-EC", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  renderBannerFiados();
  renderKPIsYEstadisticas();
  renderCategorias();
  renderCatalogo();
  renderCarrito();
}

// --- Eventos ---
document.getElementById("buscar-inventario")?.addEventListener("input", renderInventario);
document.getElementById("filtro-estado-inventario")?.addEventListener("change", renderInventario);

document.getElementById("libre-nombre")?.addEventListener("input", (e) => {
  const valor = e.target.value;
  if (state.productoSeleccionado && valor.trim().toLowerCase() !== state.productoSeleccionado.nombre.toLowerCase()) {
    limpiarSeleccionProducto();
  }
  renderSugerencias(valor);
});

document.getElementById("btn-limpiar-seleccion")?.addEventListener("click", () => {
  limpiarSeleccionProducto();
  document.getElementById("libre-nombre").value = "";
  document.getElementById("libre-monto").value = "";
});

document.querySelectorAll("[data-medida]").forEach((btn) => {
  btn.addEventListener("click", () => aplicarMedidaRapida(btn.dataset.medida));
});

document.getElementById("form-item-libre")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = document.getElementById("libre-nombre").value.trim();
  const monto = parseFloat(document.getElementById("libre-monto").value);
  const categoria = document.getElementById("libre-categoria").value;
  if (!nombre || !(monto > 0)) return;

  const prod = state.productoSeleccionado;
  agregarAlCarrito({
    productoId: prod ? prod.id : null,
    nombre,
    precio: monto,
    cantidad: 1,
    descStock: prod && prod.stock !== null && prod.stock !== undefined ? 1 : 0,
    categoria
  });

  e.target.reset();
  limpiarSeleccionProducto();
  document.getElementById("sugerencias-producto").classList.add("hidden");
  document.getElementById("libre-nombre").focus();
});

document.getElementById("efectivo-recibido")?.addEventListener("input", calcularVuelto);
document.getElementById("btn-limpiar-carrito")?.addEventListener("click", () => {
  state.carrito = [];
  renderCarrito();
});

document.getElementById("btn-cobrar-efectivo")?.addEventListener("click", () => {
  registrarVenta("efectivo");
});

document.getElementById("btn-cobrar-fiado")?.addEventListener("click", () => {
  if (totalCarrito() <= 0) {
    alert("Agrega lo que el cliente llevó antes de fiar.");
    return;
  }
  const cliente = prompt("¿A quién se le fía? (Ej. Hermana del culto)");
  if (cliente === null) return;
  registrarVenta("fiado", cliente);
});

function abrirModal(id) {
  document.getElementById(id)?.classList.remove("hidden");
}
function cerrarModal(id) {
  document.getElementById(id)?.classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => cerrarModal(btn.dataset.close));
});

document.getElementById("btn-ver-fiados")?.addEventListener("click", () => {
  renderModalFiados();
  abrirModal("modal-fiados");
});
document.getElementById("banner-fiados")?.addEventListener("click", (e) => {
  if (e.target.id !== "btn-ver-fiados") {
    renderModalFiados();
    abrirModal("modal-fiados");
  }
});

document.getElementById("btn-abrir-fiado")?.addEventListener("click", () => abrirModal("modal-nuevo-fiado"));
document.getElementById("form-nuevo-fiado")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const cliente = document.getElementById("fiado-cliente").value.trim();
  const monto = parseFloat(document.getElementById("fiado-monto").value);
  const detalle = document.getElementById("fiado-detalle").value.trim();
  if (!cliente || !(monto > 0)) return;

  state.fiados.push({
    id: "f_" + Date.now(),
    cliente,
    saldo: Number(monto.toFixed(2)),
    fechaInicio: hoyISO(),
    detalle,
    estado: "pendiente"
  });

  guardarEstado();
  renderAll();
  e.target.reset();
  cerrarModal("modal-nuevo-fiado");
});

document.getElementById("btn-abrir-salida")?.addEventListener("click", () => abrirModal("modal-salida-caja"));
document.getElementById("form-salida-caja")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const tipo = document.getElementById("salida-tipo").value;
  const monto = parseFloat(document.getElementById("salida-monto").value);
  const nota = document.getElementById("salida-nota").value.trim();
  if (!(monto > 0)) return;

  state.salidas.push({
    id: "s_" + Date.now(),
    fecha: hoyISO(),
    hora: new Date().toTimeString().slice(0, 5),
    tipo,
    monto: Number(monto.toFixed(2)),
    nota
  });

  guardarEstado();
  renderAll();
  e.target.reset();
  cerrarModal("modal-salida-caja");
});

document.getElementById("btn-nuevo-producto")?.addEventListener("click", () => abrirModal("modal-nuevo-producto"));
document.getElementById("form-nuevo-producto")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = document.getElementById("prod-nombre").value.trim();
  const precio = parseFloat(document.getElementById("prod-precio").value);
  const categoria = document.getElementById("prod-categoria").value;
  const stockInput = document.getElementById("prod-stock");
  const rawStock = stockInput ? stockInput.value : "";
  const stock = rawStock === "" ? null : Math.max(0, Number(rawStock));

  if (!nombre || !(precio > 0)) return;

  const movimientosIniciales =
    stock !== null
      ? [
          {
            id: "mov_" + Date.now(),
            fecha: new Date().toISOString(),
            tipo: "entrada",
            cantidad: stock,
            costoUnitario: 0,
            nota: "Stock inicial"
          }
        ]
      : [];

  state.productos.push({
    id: "p_" + Date.now(),
    nombre,
    precio: Number(precio.toFixed(2)),
    precioCompra: 0,
    categoria,
    stock,
    movimientos: movimientosIniciales
  });

  guardarEstado();
  renderCatalogo();
  renderInventario();
  e.target.reset();
  cerrarModal("modal-nuevo-producto");
});

document.getElementById("btn-reset-demo")?.addEventListener("click", () => {
  const demo = crearDatosDemo();
  state.productos = demo.productos;
  state.ventas = demo.ventas;
  state.salidas = demo.salidas;
  state.fiados = demo.fiados;
  state.carrito = [];
  limpiarSeleccionProducto();
  guardarEstado();
  renderAll();
  renderInventario();
});

function iniciarTienda(_user) {
  cargarEstado();
  renderAll();
  initFirebase();
}