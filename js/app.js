// Import the functions you need from the SDKs you need. Firebase
import {
  getDoc,
  setDoc,
  onSnapshot,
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
    if (
      err?.code === "auth/invalid-credential" ||
      err?.code === "auth/wrong-password" ||
      err?.code === "auth/user-not-found"
    ) {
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
    if (!appIniciada) {
      appIniciada = true;
      iniciarTienda(user);
    }
  } else {
    mostrarLogin();
  }
});

const STORAGE_KEY = "tienda_mvp_state_v1";
const CLAVE_IMPORTAR_JSON = "12345"; // Cambia esta clave por la que tú quieras

const CATEGORIAS = [
  "Todas",
  "Papelería e Impresiones",
  "Bebidas",
  "Galletas",
  "Helados",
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
  { id: "p10", nombre: "Huevos", precio: 0.20, categoria: "Lácteos y Carnes", stock: 30, tipoVenta: "huevos" },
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
        hora: "15:00",
        detalle: "Víveres y copias",
        estado: "pendiente"
      }
    ]
  };
}

let productoInventarioActivoId = null;

function sincronizarBotonesPorVista(vistaActiva) {
  const esCaja = vistaActiva === "caja";
  const esInventario = vistaActiva === "inventario";

  const btnFiado = document.getElementById("btn-abrir-fiado");
  const btnNuevoProd = document.getElementById("btn-nuevo-producto");
  const btnSalida = document.getElementById("btn-abrir-salida");

  if (btnFiado) btnFiado.classList.toggle("hidden", !esCaja);
  if (btnNuevoProd) btnNuevoProd.classList.toggle("hidden", !esInventario);
  if (btnSalida) btnSalida.classList.toggle("hidden", !esInventario);
}

function cambiarVista(vista) {
  const vistaCaja = document.getElementById("vista-caja");
  const vistaInventario = document.getElementById("vista-inventario");
  const vistaEstadisticas = document.getElementById("vista-estadisticas");
  const vistaCompras = document.getElementById("vista-compras");
  if (!vistaCaja || !vistaInventario) return;

  vistaCaja.classList.add("hidden");
  vistaInventario.classList.add("hidden");
  vistaEstadisticas?.classList.add("hidden");
  vistaCompras?.classList.add("hidden");

  const vistaFinal =
    vista === "inventario" || vista === "estadisticas" || vista === "compras"
      ? vista
      : "caja";

  if (vistaFinal === "inventario") {
    vistaInventario.classList.remove("hidden");
    renderInventario();
  } else if (vistaFinal === "estadisticas") {
    vistaEstadisticas?.classList.remove("hidden");
    renderKPIsYEstadisticas();
  } else if (vistaFinal === "compras") {
    vistaCompras?.classList.remove("hidden");
    renderComprasMensuales();
  } else {
    vistaCaja.classList.remove("hidden");
    renderAll();
  }

  sincronizarBotonesPorVista(vistaFinal);
}

document.getElementById("btn-ver-inventario")?.addEventListener("click", () => {
  cambiarVista("inventario");
});

document.getElementById("btn-ver-estadisticas")?.addEventListener("click", () => {
  cambiarVista("estadisticas");
});

document.getElementById("btn-ver-compras")?.addEventListener("click", () => {
  cambiarVista("compras");
});

document.getElementById("btn-volver-caja")?.addEventListener("click", () => {
  cambiarVista("caja");
});

document.getElementById("btn-volver-caja-stats")?.addEventListener("click", () => {
  cambiarVista("caja");
});

document.getElementById("btn-volver-caja-compras")?.addEventListener("click", () => {
  cambiarVista("caja");
});

let state = {
  productos: PRODUCTOS_INICIALES,
  ventas: [],
  salidas: [],
  fiados: [],
  compras: [],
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
        compras: state.compras,
        fiados: state.fiados,
        updatedAt: Date.now()
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Error guardando en Firestore:", err);
  }
}

function exportarRespaldoJSON() {
  const respaldo = {
    version: 1,
    exportadoEn: new Date().toISOString(),
    datos: {
      productos: state.productos || [],
      ventas: state.ventas || [],
      salidas: state.salidas || [],
      compras: state.compras || [],
      fiados: state.fiados || []
    }
  };

  const jsonStr = JSON.stringify(respaldo, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `respaldo-tienda-${hoyISO()}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importarRespaldoJSON(archivo, modo = "reemplazar") {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();

    lector.onload = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target.result || ""));
        const fuente = parsed?.datos && typeof parsed.datos === "object" ? parsed.datos : parsed;

        if (!fuente || !Array.isArray(fuente.productos)) {
          throw new Error("El archivo JSON no contiene un listado válido de productos.");
        }

        if (modo === "fusionar_productos") {
          const mapaExistentes = new Map(
            (state.productos || []).map((p) => [normalizarTexto(p.nombre), p])
          );

          fuente.productos.forEach((nuevoProd) => {
            if (!nuevoProd?.nombre) return;
            const clave = normalizarTexto(nuevoProd.nombre);
            const precioNum = Number(nuevoProd.precio);
            const limpio = {
              id: nuevoProd.id || "p_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              nombre: String(nuevoProd.nombre).trim(),
              precio: Number.isNaN(precioNum) ? 0 : Number(precioNum.toFixed(2)),
              precioCompra: Number(nuevoProd.precioCompra ?? 0) || 0,
              categoria: nuevoProd.categoria || "Otros",
              stock:
                nuevoProd.stock === null || nuevoProd.stock === undefined || nuevoProd.stock === ""
                  ? null
                  : Number(nuevoProd.stock),
              stockMinimo: Number(nuevoProd.stockMinimo ?? 3),
              imagen: nuevoProd.imagen || null,
              movimientos: Array.isArray(nuevoProd.movimientos) ? nuevoProd.movimientos : []
            };
            mapaExistentes.set(clave, { ...(mapaExistentes.get(clave) || {}), ...limpio });
          });

          state.productos = Array.from(mapaExistentes.values());
        } else {
          state.productos = fuente.productos;
          if (Array.isArray(fuente.ventas)) state.ventas = fuente.ventas;
          if (Array.isArray(fuente.salidas)) state.salidas = fuente.salidas;
          if (Array.isArray(fuente.fiados)) state.fiados = fuente.fiados;
          if (Array.isArray(fuente.compras)) state.compras = fuente.compras;
        }

        state.carrito = [];
        limpiarSeleccionProducto();
        productoInventarioActivoId = null;

        await guardarEstado();
        renderAll();
        renderInventario();
        resolve(state.productos.length);
      } catch (err) {
        reject(err);
      }
    };

    lector.onerror = () => reject(new Error("No se pudo leer el archivo JSON."));
    lector.readAsText(archivo);
  });
}

function cargarEstado() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    state.productos = parsed.productos || PRODUCTOS_INICIALES;
    state.ventas = parsed.ventas || [];
    state.salidas = parsed.salidas || [];
    state.compras = parsed.compras || [];
    state.fiados = parsed.fiados || [];
  } catch {
    // Si hay corrupción local, conserva estado inicial limpio
  }
}

async function initFirebase() {
  try {
    const snap = await getDoc(tiendaDocRef);
    if (!snap.exists()) {
      ignorarSiguienteSnapshot = true;
      await setDoc(tiendaDocRef, {
        productos: state.productos,
        ventas: state.ventas,
        salidas: state.salidas,
        compras: state.compras,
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
      state.compras = data.compras || [];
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

function normalizarTexto(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// --- Selección rápida y medidas ---
function limpiarSeleccionProducto() {
  state.productoSeleccionado = null;
  const barra = document.getElementById("barra-medidas");
  if (barra) barra.classList.add("hidden");
}

function esProductoHuevos(prod) {
  if (!prod) return false;
  if (prod.tipoVenta === "huevos" || prod.esHuevo === true) return true;
  const nom = normalizarTexto(prod.nombre || "");
  return nom.includes("huevo") || nom.includes("huevos");
}

function esProductoSellado(prod) {
  if (!prod) return false;
  const nom = normalizarTexto(prod.nombre || "");
  return (
    nom.includes("1kg") ||
    nom.includes("1 kg") ||
    nom.includes("kg") ||
    nom.includes("funda") ||
    nom.includes("sellad")
  );
}

function esProductoPorPeso(prod) {
  if (!prod || esProductoSellado(prod)) return false;
  const cat = normalizarTexto(prod.categoria || "");
  const nom = normalizarTexto(prod.nombre || "");
  return (
    cat.includes("viveres") ||
    cat.includes("lacteos") ||
    cat.includes("carnes") ||
    nom.includes("libra") ||
    nom.includes("queso") ||
    nom.includes("pollo") ||
    nom.includes("arroz")
  );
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

  const esHuevo = esProductoHuevos(prod);
  const permitePeso = !esHuevo && esProductoPorPeso(prod);

  barra
    .querySelectorAll('[data-medida="4oz"], [data-medida="1/2lb"], [data-medida="1lb"]')
    .forEach((btn) => {
      btn.classList.toggle("hidden", !permitePeso);
    });

  barra
    .querySelectorAll('[data-medida="3ud"], [data-medida="6ud"]')
    .forEach((btn) => {
      btn.classList.toggle("hidden", !esHuevo);
    });

const btn1ud = barra.querySelector('[data-medida="1ud"]');
if (btn1ud) {
  btn1ud.textContent = esHuevo ? "1 ud. ($0.20)" : "1 Unidad";
}
  
  barra.classList.remove("hidden");
}

function aplicarMedidaRapida(tipoMedida) {
  const prod = state.productoSeleccionado;
  if (!prod) {
    alert("Selecciona primero un producto existente del catálogo.");
    return;
  }

  const montoRaw = String(document.getElementById("libre-monto").value || "").replace(",", ".");
  const montoActual = parseFloat(montoRaw) || 0;
  const cat = prod.categoria;
  const esHuevo = esProductoHuevos(prod);

  const basePrecio =
    Number(prod.precio) > 0
      ? Number(prod.precio)
      : esHuevo
        ? 0.2
        : montoActual;

  if (!(basePrecio > 0)) {
    alert("El producto seleccionado no tiene un precio base válido.");
    return;
  }

  const sellado = esProductoSellado(prod);
  const mapas = {
    "4oz": { factor: 0.25, descStock: 0.25, etiqueta: "4 oz" },
    "1/2lb": { factor: 0.5, descStock: 0.5, etiqueta: "1/2 lb" },
    "1lb": { factor: 1, descStock: 1, etiqueta: "1 lb" },
    "1ud": { factor: 1, descStock: 1, etiqueta: "1 ud." },
    "3ud": { precioFijo: 0.5, descStock: 3, etiqueta: "3 uds." },
    "6ud": { precioFijo: 1.0, descStock: 6, etiqueta: "6 uds." }
  };

  const medidaSegura = sellado ? "1ud" : tipoMedida;
  const cfg = mapas[medidaSegura] || mapas["1ud"];

  const precioCalculado =
    esHuevo && medidaSegura === "1ud"
      ? 0.2
      : cfg.precioFijo !== undefined
        ? Number(cfg.precioFijo.toFixed(2))
        : Number((basePrecio * cfg.factor).toFixed(2));

  const nombreFinal = sellado ? prod.nombre : `${prod.nombre} (${cfg.etiqueta})`;

  agregarAlCarrito({
    productoId: prod.id,
    nombre: nombreFinal,
    precio: precioCalculado,
    cantidad: 1,
    descStock: prod.stock !== null && prod.stock !== undefined ? cfg.descStock : 0,
    categoria: cat
  });

  limpiarSeleccionProducto();
  document.getElementById("libre-nombre").value = "";
  document.getElementById("libre-monto").value = "";
}

function renderSugerencias(texto) {
  const box = document.getElementById("sugerencias-producto");
  if (!box) return;

  const q = normalizarTexto(texto);
  if (!q) {
    box.classList.add("hidden");
    return;
  }

  const matches = state.productos
    .filter(
      (p) =>
        normalizarTexto(p.nombre).includes(q) ||
        normalizarTexto(p.categoria || "").includes(q)
    )
    .sort((a, b) => {
      const aEnNombre = normalizarTexto(a.nombre).includes(q) ? 0 : 1;
      const bEnNombre = normalizarTexto(b.nombre).includes(q) ? 0 : 1;
      return aEnNombre - bEnNombre;
    });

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
      <span style="display:flex;align-items:center;gap:8px;min-width:0;">
        ${renderMiniaturaHtml(p, 28)}
        <span><strong>${p.nombre}</strong> <small class="muted">${p.categoria}${stockInfo}</small></span>
      </span>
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

function establecerCantidad(index, nuevaCantidad) {
  const item = state.carrito[index];
  if (!item) return;

  const cant = parseFloat(nuevaCantidad);
  if (Number.isNaN(cant) || cant <= 0) {
    state.carrito.splice(index, 1);
  } else {
    item.cantidad = Number(cant.toFixed(2));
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
  const requeridoPorProducto = {};

  for (const it of items) {
    if (!it.productoId || !(it.descStock > 0)) continue;
    const req = Number((it.descStock * (it.cantidad || 1)).toFixed(2));
    requeridoPorProducto[it.productoId] = Number(
      ((requeridoPorProducto[it.productoId] || 0) + req).toFixed(2)
    );
  }

  for (const [productoId, requeridoTotal] of Object.entries(requeridoPorProducto)) {
    const prod = state.productos.find((p) => p.id === productoId);
    if (!prod || prod.stock === null || prod.stock === undefined) continue;

    const disponible = Number(prod.stock || 0);

    if (disponible <= 0) {
      alert(`"${prod.nombre}" está agotado. Registra una entrada en Inventario antes de vender.`);
      return false;
    }
    if (requeridoTotal > disponible) {
      alert(
        `Solo quedan ${disponible} de "${prod.nombre}" y en el ticket pides ${requeridoTotal} en total.`
      );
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

function anularMovimiento(tipoMov, idMov) {
  if (!confirm("¿Seguro que deseas anular este movimiento?")) return;

  if (tipoMov === "venta") {
    const venta = state.ventas.find((v) => v.id === idMov);
    if (!venta) return;

    if (venta.metodo === "abono fiado" && venta.fiadoId) {
      const fiado = state.fiados.find((f) => f.id === venta.fiadoId);
      if (fiado) {
        fiado.saldo = Number((Number(fiado.saldo || 0) + Number(venta.total || 0)).toFixed(2));
        if (fiado.saldo > 0) {
          fiado.estado = "pendiente";
        }
      }
    } else if (Array.isArray(venta.items)) {
      venta.items.forEach((it) => {
        if (!it.productoId || !(it.descStock > 0)) return;
        const prod = state.productos.find((p) => p.id === it.productoId);
        if (!prod || prod.stock === null || prod.stock === undefined) return;
        const devolver = Number((it.descStock * (it.cantidad || 1)).toFixed(2));
        prod.stock = Number((Number(prod.stock || 0) + devolver).toFixed(2));

        const movsPrevios = normalizarMovimientosProducto(prod);
        prod.movimientos = [
          {
            id: "mov_anul_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            fecha: new Date().toISOString(),
            tipo: "anulacion",
            cantidad: devolver,
            nota: `Anulación venta: ${it.nombre}`
          },
          ...movsPrevios
        ];
      });
    }

    state.ventas = state.ventas.filter((v) => v.id !== idMov);
  } else if (tipoMov === "salida") {
    state.salidas = state.salidas.filter((s) => s.id !== idMov);
  } else if (tipoMov === "fiado") {
    const fiado = state.fiados.find((f) => f.id === idMov);
    if (fiado && Array.isArray(fiado.items)) {
      fiado.items.forEach((it) => {
        if (!it.productoId || !(it.descStock > 0)) return;
        const prod = state.productos.find((p) => p.id === it.productoId);
        if (!prod || prod.stock === null || prod.stock === undefined) return;
        const devolver = Number((it.descStock * (it.cantidad || 1)).toFixed(2));
        prod.stock = Number((Number(prod.stock || 0) + devolver).toFixed(2));
      });
    }
    state.fiados = state.fiados.filter((f) => f.id !== idMov);
  }

  guardarEstado();
  renderAll();
  renderInventario();
}

function registrarVenta(metodo, clienteFiado = "") {
  const total = totalCarrito();
  if (total <= 0) {
    alert("Agrega al menos un producto antes de cobrar.");
    return;
  }

  if (!tieneStockSuficiente(state.carrito)) {
    return;
  }

  const ahora = new Date();
  const hora = ahora.toTimeString().slice(0, 5);
  const fecha = hoyISO();
  const itemsCopia = state.carrito.map((x) => ({ ...x }));

  registrarMovimientosSalidaPorVenta(itemsCopia);
  descontarInventarioVenta(itemsCopia);

  if (metodo === "fiado") {
    state.fiados.push({
      id: "f_" + Date.now(),
      cliente: clienteFiado.trim() || "Cliente sin nombre",
      saldo: Number(total.toFixed(2)),
      fechaInicio: fecha,
      hora,
      detalle: itemsCopia.map((x) => `${x.cantidad}x ${x.nombre}`).join(", "),
      items: itemsCopia,
      estado: "pendiente"
    });
  } else {
    state.ventas.push({
      id: "v_" + Date.now(),
      fecha,
      hora,
      metodo: "efectivo",
      total: Number(total.toFixed(2)),
      items: itemsCopia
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
  if (!cont) return;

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
  if (!grid) return;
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
      if (esProductoPorPeso(prod)) {
        seleccionarProductoParaMedida(prod);
        return;
      }

      limpiarSeleccionProducto();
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
  if (!lista) return;
  lista.innerHTML = "";

  if (state.carrito.length === 0) {
    lista.innerHTML = `<li class="vacio">Selecciona un producto existente para cobrar.</li>`;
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
          <input
            type="number"
            class="qty-input"
            data-idx="${idx}"
            step="0.01"
            min="0"
            value="${item.cantidad}"
            aria-label="Cantidad de ${item.nombre}"
            style="width: 58px; text-align: center;"
          />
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

    lista.querySelectorAll(".qty-input").forEach((inp) => {
      const idx = Number(inp.dataset.idx);
      inp.addEventListener("change", () => {
        establecerCantidad(idx, inp.value);
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          establecerCantidad(idx, inp.value);
        }
      });
    });
  }

  document.getElementById("carrito-total").textContent = money(totalCarrito());
  calcularVuelto();
}

function renderBannerFiados() {
  const banner = document.getElementById("banner-fiados");
  if (!banner) return;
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

  const elVentasHoy = document.getElementById("kpi-ventas-hoy");
  const elSalidasHoy = document.getElementById("kpi-salidas-hoy");
  const elNetoHoy = document.getElementById("kpi-neto-hoy");
  const elPromedio = document.getElementById("kpi-promedio-diario");

  if (elVentasHoy) elVentasHoy.textContent = money(totalVentasHoy);
  if (elSalidasHoy) elSalidasHoy.textContent = `-${money(totalSalidasHoy)}`;
  if (elNetoHoy) elNetoHoy.textContent = money(netoHoy);
  if (elPromedio) elPromedio.textContent = money(promedioDiario);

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
  if (topLista) {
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
  }

  const fiadosHoy = state.fiados.filter((f) => f.fechaInicio === hoy);

  const movs = [
    ...ventasHoy.map((v) => ({
      tipoMov: "venta",
      idMov: v.id,
      hora: v.hora || "00:00",
      texto: `Venta (${v.metodo}) · ${v.items.map((x) => x.nombre).join(", ")}`,
      monto: `+${money(v.total)}`,
      clase: "success"
    })),
    ...salidasHoy.map((s) => ({
      tipoMov: "salida",
      idMov: s.id,
      hora: s.hora || "00:00",
      texto: `Salida [${s.tipo}]${s.nota ? " — " + s.nota : ""}`,
      monto: `-${money(s.monto)}`,
      clase: "danger"
    })),
    ...fiadosHoy.map((f) => ({
      tipoMov: "fiado",
      idMov: f.id,
      hora: f.hora || "00:00",
      texto: `Fiado anotado · ${f.cliente}${f.detalle ? " (" + f.detalle + ")" : ""}`,
      monto: `${money(f.saldo)} (por cobrar)`,
      clase: "muted"
    }))
  ].sort((a, b) => b.hora.localeCompare(a.hora));

  const movLista = document.getElementById("lista-movimientos-hoy");
  if (movLista) {
    movLista.innerHTML = "";
    if (movs.length === 0) {
      movLista.innerHTML = `<li class="muted">Sin movimientos registrados hoy.</li>`;
    } else {
      movs.forEach((m) => {
        const li = document.createElement("li");
        li.className = "mov-item";
        li.innerHTML = `
          <span><small class="muted">${m.hora}</small> ${m.texto}</span>
          <span style="display: flex; align-items: center; gap: 8px;">
            <strong class="${m.clase}">${m.monto}</strong>
            <button type="button" class="btn btn-small btn-ghost btn-anular-mov" data-tipo="${m.tipoMov}" data-id="${m.idMov}" title="Anular movimiento">Anular</button>
          </span>
        `;
        movLista.appendChild(li);
      });

      movLista.querySelectorAll(".btn-anular-mov").forEach((btn) => {
        btn.addEventListener("click", () => {
          anularMovimiento(btn.dataset.tipo, btn.dataset.id);
        });
      });
    }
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
        <input type="number" step="0.01" min="0.01" placeholder="Abono $" id="abono-${f.id}" />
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

      const saldoPendiente = Number(fiado.saldo || 0);
      const realAbono = Math.min(montoAbono, saldoPendiente);
      const vuelto = montoAbono > saldoPendiente ? Number((montoAbono - saldoPendiente).toFixed(2)) : 0;

      fiado.saldo = Number((saldoPendiente - realAbono).toFixed(2));
      if (fiado.saldo <= 0) {
        fiado.saldo = 0;
        fiado.estado = "pagado";
      }

      state.ventas.push({
        id: "v_abono_" + Date.now(),
        fecha: hoyISO(),
        hora: new Date().toTimeString().slice(0, 5),
        metodo: "abono fiado",
        fiadoId: fiado.id,
        total: realAbono,
        items: [{ nombre: `Abono fiado: ${fiado.cliente}`, precio: realAbono, cantidad: 1, categoria: "Otros" }]
      });

      guardarEstado();
      renderAll();
      renderModalFiados();

      if (vuelto > 0) {
        alert(`Deuda saldada para ${fiado.cliente}. Vuelto a entregar: ${money(vuelto)}`);
      }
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
          fiadoId: fiado.id,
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

function comprimirImagenProducto(archivo, maxSize = 112, calidad = 0.72) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const escala = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * escala));
        const h = Math.max(1, Math.round(img.height * escala));

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        resolve(canvas.toDataURL("image/jpeg", calidad));
      };
      img.onerror = () => reject(new Error("No se pudo leer la imagen."));
      img.src = ev.target.result;
    };
    lector.onerror = () => reject(new Error("Error cargando el archivo."));
    lector.readAsDataURL(archivo);
  });
}

function actualizarImagenProducto(productoId, imagenDataUrl) {
  state.productos = state.productos.map((prod) =>
    prod.id === productoId ? { ...prod, imagen: imagenDataUrl || null } : prod
  );

  if (state.productoSeleccionado?.id === productoId) {
    state.productoSeleccionado = {
      ...state.productoSeleccionado,
      imagen: imagenDataUrl || null
    };
  }

  guardarEstado();
  renderAll();
  renderInventario();
}


let camaraStream = null;
let camaraFacingMode = "environment"; // "environment" = trasera en celular, "user" = frontal/webcam
let camaraProductoId = null;

function detenerCamara() {
  if (camaraStream) {
    camaraStream.getTracks().forEach((track) => track.stop());
    camaraStream = null;
  }
  const video = document.getElementById("video-camara-prod");
  if (video) video.srcObject = null;
}

function cerrarModalCamara() {
  detenerCamara();
  camaraProductoId = null;
  document.getElementById("modal-camara-producto")?.classList.add("hidden");
}

async function iniciarStreamCamara() {
  detenerCamara();
  const video = document.getElementById("video-camara-prod");
  const estado = document.getElementById("camara-estado");
  if (!video) return;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (estado) {
      estado.textContent = "Tu navegador no permite acceso a la cámara. Usa 'Subir foto'.";
    }
    return;
  }

  try {
    if (estado) estado.textContent = "Abriendo cámara...";
    try {
      camaraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: camaraFacingMode } },
        audio: false
      });
    } catch {
      // Fallback para laptops o equipos que no aceptan facingMode
      camaraStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
    }

    video.srcObject = camaraStream;
    await video.play();
    if (estado) estado.textContent = "Enfoca el producto y presiona 'Capturar Foto'.";
  } catch (err) {
    console.error("Error abriendo cámara:", err);
    if (estado) {
      estado.textContent = "No se pudo acceder a la cámara. Revisa los permisos del navegador.";
    }
  }
}

function abrirCamaraParaProducto(productoId) {
  camaraProductoId = productoId;
  document.getElementById("modal-camara-producto")?.classList.remove("hidden");
  iniciarStreamCamara();
}

function capturarFotoDesdeVideo(maxSize = 112, calidad = 0.72) {
  const video = document.getElementById("video-camara-prod");
  if (!video || !video.videoWidth || !video.videoHeight) return null;

  const canvas = document.createElement("canvas");
  const escala = Math.min(1, maxSize / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(1, Math.round(video.videoWidth * escala));
  const h = Math.max(1, Math.round(video.videoHeight * escala));

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(video, 0, 0, w, h);

  return canvas.toDataURL("image/jpeg", calidad);
}


function renderMiniaturaHtml(prod, px = 28) {
  if (prod?.imagen) {
    return `<img src="${prod.imagen}" alt="${String(prod.nombre || "").replace(/"/g, "&quot;")}" style="width:${px}px;height:${px}px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0;background:#fff;" />`;
  }
  const inicial = String(prod?.nombre || "?").trim().charAt(0).toUpperCase() || "?";
  const fontSize = Math.max(11, Math.round(px * 0.42));
  return `<span style="width:${px}px;height:${px}px;border-radius:6px;background:#f1f5f9;color:#64748b;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:${fontSize}px;border:1px solid #e2e8f0;flex-shrink:0;">${inicial}</span>`;
}

function editarNombreProducto(productoId, nuevoNombre) {
  const limpio = String(nuevoNombre || "").trim();
  if (!limpio) return;

  state.productos = state.productos.map((prod) =>
    prod.id === productoId ? { ...prod, nombre: limpio } : prod
  );

  if (state.productoSeleccionado?.id === productoId) {
    state.productoSeleccionado = { ...state.productoSeleccionado, nombre: limpio };
  }

  guardarEstado();
  renderAll();
  renderInventario();
}

function eliminarProductoInventario(productoId) {
  const prod = state.productos.find((p) => p.id === productoId);
  if (!prod) return;

  if (!confirm(`¿Eliminar "${prod.nombre}" del inventario? (Las ventas ya cobradas se conservan)`)) {
    return;
  }

  state.productos = state.productos.filter((p) => p.id !== productoId);

  if (productoInventarioActivoId === productoId) {
    productoInventarioActivoId = null;
  }
  if (state.productoSeleccionado?.id === productoId) {
    limpiarSeleccionProducto();
  }

  guardarEstado();
  renderAll();
  renderInventario();
}

function actualizarPrecioProducto(productoId, nuevoPrecio) {
  const precioNum = Number(parseFloat(nuevoPrecio).toFixed(2));
  if (Number.isNaN(precioNum) || !(precioNum > 0)) return;

  state.productos = state.productos.map((prod) =>
    prod.id === productoId ? { ...prod, precio: precioNum } : prod
  );

  guardarEstado();
  renderAll();
  renderInventario();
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
    .filter((m) => new Date(m.fecha).getTime() >= hace7Dias)
    .reduce((acc, m) => {
      if (m.tipo === "venta") {
        return acc + Math.abs(Number(m.cantidad) || 0);
      }
      if (m.tipo === "anulacion") {
        return acc - Math.abs(Number(m.cantidad) || 0);
      }
      return acc;
    }, 0);

  return Math.max(0, Number(total.toFixed(2)));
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
        <strong>${prod.nombre}</strong> <small class="muted">(${prod.categoria}) · Actual: ${money(prod.precio)}</small>
      </div>
      <button type="button" class="btn btn-small btn-ghost" id="btn-cerrar-detalle-inv">Ocultar</button>
    </div>

    <form class="inv-form-entrada" data-prod-id="${prod.id}">
      <input type="number" name="cantEntrada" step="0.01" min="0.01" placeholder="+ Cant." required />
      <input type="number" name="precioCompra" step="0.01" min="0" placeholder="Compra $" />
      <input type="text" name="notaEntrada" placeholder="Nota (ej. Proveedor)" style="width: 160px;" />
      <button type="submit" class="btn btn-small btn-primary">+ Registrar Entrada</button>
    </form>

    <form class="inv-form-precio" data-prod-id="${prod.id}" style="margin-top: 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
      <label for="nuevo-precio-${prod.id}"><small class="muted">Nuevo precio venta ($):</small></label>
      <input
        id="nuevo-precio-${prod.id}"
        type="number"
        name="nuevoPrecio"
        step="0.01"
        min="0.01"
        value="${Number(prod.precio).toFixed(2)}"
        required
        style="width: 95px;"
      />
      <button type="submit" class="btn btn-small btn-outline">Actualizar Precio</button>
    </form>

    <form class="inv-form-nombre" data-prod-id="${prod.id}" style="margin-top: 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
      <label for="nuevo-nombre-${prod.id}"><small class="muted">Nombre:</small></label>
      <input
        id="nuevo-nombre-${prod.id}"
        type="text"
        name="nuevoNombre"
        value="${String(prod.nombre).replace(/"/g, "&quot;")}"
        required
        style="width: 190px;"
      />
      <button type="submit" class="btn btn-small btn-outline">Guardar Nombre</button>
      <button type="button" class="btn btn-small btn-ghost danger" id="btn-eliminar-prod-inv">Eliminar Producto</button>
    </form>

  <div style="margin-top: 10px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
        ${renderMiniaturaHtml(prod, 64)}
        <label class="btn btn-small btn-outline" style="cursor: pointer; margin: 0;">
          ${prod.imagen ? "Subir otra foto" : "+ Subir foto"}
          <input type="file" id="input-foto-prod-inv" accept="image/*" style="display: none;" />
        </label>
        <button type="button" class="btn btn-small btn-primary" id="btn-tomar-foto-prod-inv">
          Tomar foto
        </button>
        ${
          prod.imagen
            ? `<button type="button" class="btn btn-small btn-ghost danger" id="btn-quitar-foto-prod-inv">Quitar foto</button>`
            : ""
        }
      </div>

    <ul class="inv-historial">${historialHtml}</ul>
  `;

  document.getElementById("btn-cerrar-detalle-inv")?.addEventListener("click", () => {
    productoInventarioActivoId = null;
    renderDetalleInventarioProducto();
  });

  document.getElementById("btn-tomar-foto-prod-inv")?.addEventListener("click", () => {
    abrirCamaraParaProducto(prod.id);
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

  box.querySelector(".inv-form-precio")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nuevoPrecio = e.target.querySelector('input[name="nuevoPrecio"]')?.value;
    actualizarPrecioProducto(prod.id, nuevoPrecio);
  });

  box.querySelector(".inv-form-nombre")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nuevoNombre = e.target.querySelector('input[name="nuevoNombre"]')?.value;
    editarNombreProducto(prod.id, nuevoNombre);
  });

  document.getElementById("btn-eliminar-prod-inv")?.addEventListener("click", () => {
    eliminarProductoInventario(prod.id);
  });

  document.getElementById("input-foto-prod-inv")?.addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      const miniatura = await comprimirImagenProducto(archivo, 112, 0.72);
      actualizarImagenProducto(prod.id, miniatura);
    } catch {
      alert("No se pudo procesar la imagen. Intenta con otra.");
    }
  });

  document.getElementById("btn-quitar-foto-prod-inv")?.addEventListener("click", () => {
    actualizarImagenProducto(prod.id, null);
  });
}

function renderInventario() {
  const vistaInventario = document.getElementById("vista-inventario");
  const tbody = document.getElementById("inventario-lista");
  if (!vistaInventario || !tbody || vistaInventario.classList.contains("hidden")) return;

  const btnNuevoProd = document.getElementById("btn-nuevo-producto");
  if (btnNuevoProd) {
    const cabeceraInv = vistaInventario.querySelector(".inv-top, header, .card-header");
    if (cabeceraInv && !cabeceraInv.contains(btnNuevoProd)) {
      cabeceraInv.appendChild(btnNuevoProd);
    }
    btnNuevoProd.style.display = "";
  }

  let barraRespaldo = document.getElementById("barra-respaldo-json");
  if (!barraRespaldo) {
    barraRespaldo = document.createElement("div");
    barraRespaldo.id = "barra-respaldo-json";
    barraRespaldo.style.cssText =
      "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;";
    barraRespaldo.innerHTML = `
      <button type="button" class="btn btn-small btn-outline" id="btn-exportar-json">
        Exportar JSON
      </button>
      <label class="btn btn-small btn-outline" style="cursor:pointer;margin:0;">
        Importar JSON
        <input type="file" id="input-importar-json" accept=".json,application/json" style="display:none;" />
      </label>
      <small class="muted">Respalda o carga catálogo y datos</small>
    `;
    tbody.closest("table")?.parentElement?.insertBefore(barraRespaldo, tbody.closest("table"));

    document.getElementById("btn-exportar-json")?.addEventListener("click", () => {
      exportarRespaldoJSON();
    });

    document
      .getElementById("input-importar-json")
      ?.addEventListener("change", async (e) => {
        const archivo = e.target.files?.[0];
        e.target.value = "";
        if (!archivo) return;

        const claveIngresada = prompt("Ingresa la clave para importar/modificar el catálogo JSON:");
        if (claveIngresada === null) return;
        if (claveIngresada !== CLAVE_IMPORTAR_JSON) {
          alert("Clave incorrecta. No se modificó el catálogo.");
          return;
        }

        const confirmar = confirm(
          `¿Seguro que deseas importar "${archivo.name}" y reemplazar los datos actuales?`
        );
        if (!confirmar) return;

        try {
          const totalProds = await importarRespaldoJSON(archivo, "reemplazar");
          alert(`Respaldo importado correctamente (${totalProds} productos cargados).`);
        } catch (err) {
          alert(err?.message || "No se pudo importar el archivo JSON.");
        }
      });
  }

  const texto = normalizarTexto(document.getElementById("buscar-inventario")?.value || "");
  const estadoFiltro = document.getElementById("filtro-estado-inventario")?.value || "todos";

  const lista = state.productos.filter((p) => {
    const matchNombre =
      !texto ||
      normalizarTexto(p.nombre).includes(texto) ||
      normalizarTexto(p.categoria || "").includes(texto);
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
            <div style="display:flex;align-items:center;gap:10px;">
              ${renderMiniaturaHtml(p, 44)}
              <div>
                <strong>${p.nombre}</strong>
                <div><small class="muted">${p.categoria}</small></div>
              </div>
            </div>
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
  const fechaEl = document.getElementById("fecha-actual");
  if (fechaEl) {
    fechaEl.textContent = new Date().toLocaleDateString("es-EC", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  }
  renderBannerFiados();
  renderKPIsYEstadisticas();
  renderCarrito();
}


function mesClaveDesdeFecha(fechaISO = "") {
  return String(fechaISO || hoyISO()).slice(0, 7);
}

function formatearNombreMes(mesClave) {
  const [anio, mes] = String(mesClave).split("-");
  if (!anio || !mes) return mesClave;
  return new Date(Number(anio), Number(mes) - 1, 1).toLocaleDateString("es-EC", {
    month: "long",
    year: "numeric"
  });
}

function renderComprasMensuales() {
  const compras = Array.isArray(state.compras) ? state.compras : [];
  const inputFecha = document.getElementById("compra-fecha");
  if (inputFecha && !inputFecha.value) {
    inputFecha.value = hoyISO();
  }

  const mesActual = mesClaveDesdeFecha(hoyISO());
  const porMes = {};
  compras.forEach((c) => {
    const clave = mesClaveDesdeFecha(c.fecha);
    if (!porMes[clave]) porMes[clave] = { total: 0, count: 0 };
    porMes[clave].total += Number(c.monto || 0);
    porMes[clave].count += 1;
  });

  const elLabel = document.getElementById("kpi-compras-mes-label");
  if (elLabel) elLabel.textContent = `Total ${formatearNombreMes(mesActual)}`;
  document.getElementById("kpi-compras-mes-total").textContent = money(porMes[mesActual]?.total || 0);
  document.getElementById("kpi-compras-mes-count").textContent = String(porMes[mesActual]?.count || 0);
  document.getElementById("kpi-compras-total-hist").textContent = money(
    compras.reduce((acc, c) => acc + Number(c.monto || 0), 0)
  );

  const mesesOrdenados = Object.keys(porMes).sort().reverse();
  const selectMes = document.getElementById("filtro-mes-compras");
  if (selectMes) {
    const valorPrevio = selectMes.value;
    selectMes.innerHTML = `<option value="todos">Todos los meses</option>`;
    mesesOrdenados.forEach((clave) => {
      const opt = document.createElement("option");
      opt.value = clave;
      opt.textContent = formatearNombreMes(clave);
      selectMes.appendChild(opt);
    });
    if ([...selectMes.options].some((o) => o.value === valorPrevio)) {
      selectMes.value = valorPrevio;
    }
  }

  const listaMeses = document.getElementById("lista-resumen-meses-compras");
  if (listaMeses) {
    listaMeses.innerHTML = mesesOrdenados.length
      ? mesesOrdenados
          .map(
            (clave) => `
              <li class="ranking-item">
                <strong style="text-transform:capitalize;">${formatearNombreMes(clave)}</strong>
                <span><small class="muted">${porMes[clave].count} comp.</small> <strong>${money(porMes[clave].total)}</strong></span>
              </li>
            `
          )
          .join("")
      : `<li class="muted">Sin compras registradas aún.</li>`;
  }

  const filtroMes = selectMes?.value || "todos";
  const filtradas = compras
    .filter((c) => filtroMes === "todos" || mesClaveDesdeFecha(c.fecha) === filtroMes)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

  const tbody = document.getElementById("compras-lista-detalle");
  if (tbody) {
    tbody.innerHTML = filtradas.length
      ? filtradas
          .map(
            (c) => `
              <tr>
                <td>${c.fecha}</td>
                <td><strong>${c.proveedor}</strong></td>
                <td>${c.nota || "—"}</td>
                <td><strong>${money(c.monto)}</strong></td>
                <td>
                  <button type="button" class="btn btn-small btn-ghost danger btn-borrar-compra" data-id="${c.id}">
                    Eliminar
                  </button>
                </td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="5" class="muted">No hay compras en este filtro.</td></tr>`;

    tbody.querySelectorAll(".btn-borrar-compra").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!confirm("¿Eliminar este registro de compra?")) return;
        state.compras = state.compras.filter((c) => c.id !== btn.dataset.id);
        guardarEstado();
        renderComprasMensuales();
      });
    });
  }
}


// --- Eventos ---
document.getElementById("buscar-inventario")?.addEventListener("input", renderInventario);
document.getElementById("filtro-estado-inventario")?.addEventListener("change", renderInventario);


document.getElementById("form-compra-mensual")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = document.getElementById("compra-fecha").value || hoyISO();
  const proveedor = document.getElementById("compra-proveedor").value.trim();
  const monto = parseFloat(document.getElementById("compra-monto").value);
  const nota = document.getElementById("compra-nota").value.trim();
  if (!proveedor || !(monto > 0)) return;

  state.compras = Array.isArray(state.compras) ? state.compras : [];
  state.compras.push({
    id: "c_" + Date.now(),
    fecha,
    proveedor,
    monto: Number(monto.toFixed(2)),
    nota
  });

  guardarEstado();
  e.target.reset();
  document.getElementById("compra-fecha").value = hoyISO();
  renderComprasMensuales();
});

document.getElementById("filtro-mes-compras")?.addEventListener("change", renderComprasMensuales);


document.getElementById("libre-nombre")?.addEventListener("input", (e) => {
  const valor = e.target.value;
  if (
    state.productoSeleccionado &&
    normalizarTexto(valor) !== normalizarTexto(state.productoSeleccionado.nombre)
  ) {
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
  const nombreInput = document.getElementById("libre-nombre");
  const montoInput = document.getElementById("libre-monto");
  const nombre = nombreInput.value.trim();
  if (!nombre) return;

  const prod =
    state.productoSeleccionado &&
    normalizarTexto(nombre) === normalizarTexto(state.productoSeleccionado.nombre)
      ? state.productoSeleccionado
      : state.productos.find((p) => normalizarTexto(p.nombre) === normalizarTexto(nombre));

  if (!prod) {
    alert("Solo puedes agregar productos que ya existan en el catálogo. Agrégalos primero desde Inventario.");
    return;
  }

  const precioBase = Number(prod.precio);
  const montoEscrito = parseFloat(String(montoInput.value || "").replace(",", "."));
  const precioFinal = !Number.isNaN(montoEscrito) && montoEscrito > 0 ? montoEscrito : precioBase;

  agregarAlCarrito({
    productoId: prod.id,
    nombre: prod.nombre,
    precio: precioFinal,
    cantidad: 1,
    descStock: prod.stock !== null && prod.stock !== undefined ? 1 : 0,
    categoria: prod.categoria
  });

  e.target.reset();
  limpiarSeleccionProducto();
  document.getElementById("sugerencias-producto").classList.add("hidden");
  nombreInput.focus();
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
    hora: new Date().toTimeString().slice(0, 5),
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

document.getElementById("btn-nuevo-producto")?.addEventListener("click", () => {
  abrirModal("modal-nuevo-producto");
});

document.getElementById("form-nuevo-producto")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = document.getElementById("prod-nombre").value.trim();
  const precio = parseFloat(document.getElementById("prod-precio").value);
  const categoria = document.getElementById("prod-categoria").value;
  const stockInput = document.getElementById("prod-stock");
  const rawStock = stockInput ? stockInput.value.trim() : "";
  const stockNum = Number(rawStock);
  const stock = rawStock === "" || Number.isNaN(stockNum) ? null : Math.max(0, stockNum);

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
    stockMinimo: 3,
    movimientos: movimientosIniciales
  });

  guardarEstado();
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
  sincronizarBotonesPorVista("caja");
  cargarEstado();
  renderAll();
  initFirebase();
}


document.getElementById("btn-cerrar-camara")?.addEventListener("click", cerrarModalCamara);
document.getElementById("btn-cancelar-camara")?.addEventListener("click", cerrarModalCamara);

document.getElementById("btn-cambiar-camara")?.addEventListener("click", () => {
  camaraFacingMode = camaraFacingMode === "environment" ? "user" : "environment";
  iniciarStreamCamara();
});

document.getElementById("btn-capturar-foto-camara")?.addEventListener("click", () => {
  if (!camaraProductoId) return;
  const miniatura = capturarFotoDesdeVideo(112, 0.72);
  if (!miniatura) {
    alert("La cámara aún está cargando. Intenta de nuevo en un segundo.");
    return;
  }
  actualizarImagenProducto(camaraProductoId, miniatura);
  cerrarModalCamara();
});

