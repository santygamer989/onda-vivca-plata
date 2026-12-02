// ============================================================================
// Onda Viva | Bitácora de Relevos (HTML + CSS + JavaScript Puro)
// Cumple Nivel 1, Nivel 2 y Nivel 3 de Web Challenge 2026
// ============================================================================

/**
 * Seleccionor de elemento por ID - helper de DOM
 * @param {string} id - ID del elemento DOM
 * @returns {HTMLElement|null} Elemento encontrado o null
 */
const $ = (id) => document.getElementById(id);

/** Límite máximo de relevos por semana */
const MAX_RELEVOS_SEMANA = 3;

/** Claves de localStorage para persistencia de datos */
const STORAGE_KEYS = {
  canales: "ov_comp_canales",
  programas: "ov_comp_programas",
  locutores: "ov_comp_locutores",
  relevos: "ov_comp_relevos",
  directora: "ov_comp_directora",
};

/** Días de la semana con sus claves numéricas (1=Lunes, 0=Domingo) */
const DIAS_SEMANA = [
  { key: 1, nombre: "Lunes", corta: "LUN" },
  { key: 2, nombre: "Martes", corta: "MAR" },
  { key: 3, nombre: "Miércoles", corta: "MIÉ" },
  { key: 4, nombre: "Jueves", corta: "JUE" },
  { key: 5, nombre: "Viernes", corta: "VIE" },
  { key: 6, nombre: "Sábado", corta: "SÁB" },
  { key: 0, nombre: "Domingo", corta: "DOM" },
];

/** Items del checklist de cabina (4 puntos críticos antes de emitir) */
const CHECKLIST_ITEMS = [
  { key: "microfonos", label: "Micrófonos y audífonos listos", corta: "Micros" },
  { key: "consola", label: "Consola y niveles revisados", corta: "Consola" },
  { key: "pautas", label: "Pautas / guion entregados", corta: "Pautas" },
  { key: "musica", label: "Lista musical / cortinas cargadas", corta: "Música" },
];

/**
 * Crea un checklist vacío inicializado en false
 * @returns {Object} Objeto con microfonos, consola, pautas, musica en false
 */
function crearChecklistVacio() {
  return { microfonos: false, consola: false, pautas: false, musica: false };
}

function contarChecklistListos(checklist) {
  const obj = checklist || crearChecklistVacio();
  const listos = CHECKLIST_ITEMS.filter((it) => Boolean(obj[it.key])).length;
  return { listos, total: CHECKLIST_ITEMS.length };
}

// Añadido: Actualiza el contador visual de checklist en tiempo real
// y devuelve el string de estado "X/4 listos" para mostrar en UI
function actualizarContadorChecklist(checklist, elementoContador) {
  const obj = checklist || crearChecklistVacio();
  const listos = contarChecklistListos(obj).listos;
  if (elementoContador) {
    elementoContador.textContent = `${listos}/4 listos`;
    // Feedback visual: verde cuando completo, gris cuando parcial
    if (elementoContador.parentElement) {
      const parent = elementoContador.parentElement;
      parent.style.background = listos === 4 ? "rgba(34, 197, 94, 0.15)" : "rgba(245, 158, 11, 0.08)";
      parent.style.borderRadius = "8px";
    }
  }
  return `${listos}/4 listos`;
}

// Añadido: Inicializa listeners de checklist en una tarjeta de relevo
// Debe llamarse después de renderizar cada tarjeta de historial
function inicializarChecklistTarjeta(relevoObj, contenedor) {
  if (!contenedor) return;

  // Busca los checkboxes dentro de este contenedor
  const chkMicrofonos = contenedor.querySelector(`input[value="microfonos"]`);
  const chkConsola = contenedor.querySelector(`input[value="consola"]`);
  const chkPautas = contenedor.querySelector(`input[value="pautas"]`);
  const chkMusica = contenedor.querySelector(`input[value="musica"]`);

  // Establecer valores iniciales desde el objeto relevo
  if (chkMicrofonos) chkMicrofonos.checked = Boolean(relevoObj.checklist?.microfonos);
  if (chkConsola) chkConsola.checked = Boolean(relevoObj.checklist?.consola);
  if (chkPautas) chkPautas.checked = Boolean(relevoObj.checklist?.pautas);
  if (chkMusica) chkMusica.checked = Boolean(relevoObj.checklist?.musica);

  // Agregar listeners de cambio en tiempo real
  const checkboxes = [chkMicrofonos, chkConsola, chkPautas, chkMusica].filter(Boolean);

  checkboxes.forEach((chk) => {
    chk.addEventListener("change", () => {
      // Actualizar objeto checklist en tiempo real
      if (!relevoObj.checklist) relevoObj.checklist = crearChecklistVacio();
      relevoObj.checklist[chk.value] = chk.checked;

      // Actualizar contador visual
      const contador = contenedor.querySelector(".checklist-contador");
      if (contador) {
        contador.textContent = actualizarContadorChecklist(relevoObj.checklist, contador);
      }

      // Persistir en localStorage inmediatamente
      guardarTodo();
    });
  });

  // Retornar función para forzar actualización del contador
  return { actualizar: () => actualizarContadorChecklist(relevoObj.checklist), getChecklist: () => relevoObj.checklist };
}

async function copiarTextoPortapapeles(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const area = document.createElement("textarea");
    area.value = texto;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
}

// ---------------------------------------------------------------------------
// Utilidades de texto, fecha y hora
// ---------------------------------------------------------------------------
/**
 * Escapa caracteres HTML para prevenir XSS
 * @param {string} valor - Texto a escapar
 * @returns {string} Texto escapado para HTML
 */
function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Convierte hora en formato "HH:MM" a minutos desde medianoche
 * @param {string} hhmm - Hora en formato 24h "HH:MM"
 * @returns {number|null} Minutos (0-1439) o null si es inválida
 */
function parseHora(hhmm) {
  if (!hhmm) return null;
  const [hStr, mStr] = String(hhmm).split(":");
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Formatea hora "HH:MM" a formato legible 12h con AM/PM
 * @param {string} hhmm - Hora en formato 24h "HH:MM"
 * @returns {string} Hora formateada "h:mm AM/PM" o string vacío
 */
function formatoLegible(hhmm) {
  const min = parseHora(hhmm);
  if (min === null) return "";
  const h = Math.floor(min / 60) % 12 || 12;
  const m = min % 60;
  const ampm = min >= 720 ? "PM" : "AM";
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

/**
 * Genera un rango de horario legible
 * @param {string} inicio - Hora inicio "HH:MM"
 * @param {string} fin - Hora fin "HH:MM"
 * @returns {string} Rango "8:00 AM - 12:00 PM"
 */
function rangoLegible(inicio, fin) {
  return `${formatoLegible(inicio)} - ${formatoLegible(fin)}`;
}

/**
 * Calcula duración en horas entre dos horas
 * Maneja cruces de medianoche automáticamente
 * @param {string} inicio - Hora inicio "HH:MM"
 * @param {string} fin - Hora fin "HH:MM"
 * @returns {number} Duración en horas (puede ser decimal)
 */
function duracionHoras(inicio, fin) {
  const a = parseHora(inicio);
  const b = parseHora(fin);
  if (a === null || b === null) return 0;
  let diff = b - a;
  if (diff <= 0) diff += 1440;
  return diff / 60;
}

/**
 * Valida que un rango horario sea lógico
 * @param {string} inicio - Hora inicio "HH:MM"
 * @param {string} fin - Hora fin "HH:MM"
 * @returns {Object} { valido: boolean, msg?: string }
 */
function validarRangoHorario(inicio, fin) {
  const a = parseHora(inicio);
  const b = parseHora(fin);
  if (a === null || b === null) {
    return { valido: false, msg: "Ingresa horas válidas de inicio y fin." };
  }
  if (b === a) {
    return { valido: false, msg: "La hora de fin no puede ser igual a la de inicio." };
  }
  return { valido: true };
}

function fechaLocal(d = new Date()) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function mesLocal(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function parseFechaLocal(yyyyMmDd) {
  const [y, m, d] = String(yyyyMmDd || "").split("-").map(Number);
  if (!y || !m || !d) return new Date(NaN);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

// ---------------------------------------------------------------------------
// FIX #2: Fecha "HOY" estricta - solo comparaciones de fecha exacta YYYY-MM
// ---------------------------------------------------------------------------
// Define HOY como la fecha de referencia actual, formateada YYYY-MM
// "Relevo hoy" SOLO aparece cuando r.fecha === HOY (match exacto)
// Nunca para fechas pasadas ni futuras distintas

const HOY = fechaLocal(new Date()); // Ej: "2026-11-30"

// Helper: compara si una fecha de relevo es "hoy" (exacto, no pasada ni futura)
function esHoy(fechaRelevo) {
  if (!fechaRelevo) return false;
  // Solo es "hoy" si la fecha coincide exactamente con HOY
  // Y no es una fecha posterior o anterior diferente
  return String(fechaRelevo) === String(HOY);
}

// Helper: Obtiene la fecha HOY para comparaciones
function obtenerHOY() {
  return HOY;
}

function inicioSemana(ref = new Date()) {
  const dia = ref.getDay();
  const offset = dia === 0 ? 6 : dia - 1;
  const lunes = new Date(ref);
  lunes.setDate(ref.getDate() - offset);
  lunes.setHours(0, 0, 0, 0);
  return lunes;
}

function finSemana(ref = new Date()) {
  const lunes = inicioSemana(ref);
  const domingo = new Date(lunes);
  domingo.setDate(lunes.getDate() + 6);
  domingo.setHours(23, 59, 59, 999);
  return domingo;
}

function nombreDia(key) {
  return DIAS_SEMANA.find((d) => d.key === Number(key))?.nombre || "";
}

function diasLegibles(dias) {
  if (!dias || dias.length === 0 || dias.length === 7) return "Todos los días";
  return DIAS_SEMANA.filter((d) => dias.includes(d.key))
    .map((d) => d.corta)
    .join(" · ");
}

// ---------------------------------------------------------------------------
// Estado global y persistencia en localStorage
// ---------------------------------------------------------------------------
let canales = JSON.parse(localStorage.getItem(STORAGE_KEYS.canales) || "[]");
let programas = JSON.parse(localStorage.getItem(STORAGE_KEYS.programas) || "[]");
let locutores = JSON.parse(localStorage.getItem(STORAGE_KEYS.locutores) || "[]").map((l) => ({
  ...l,
  rol: (l.programasId || []).length > 0 ? "Titular" : "Suplente",
}));
let relevos = JSON.parse(localStorage.getItem(STORAGE_KEYS.relevos) || "[]");
let directoraConfig = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.directora);
    if (!raw) return { nombre: "Directora", telefono: "", correo: "" };
    const p = JSON.parse(raw);
    return {
      nombre: typeof p?.nombre === "string" && p.nombre.trim() ? p.nombre : "Directora",
      telefono: typeof p?.telefono === "string" ? p.telefono : "",
      correo: typeof p?.correo === "string" ? p.correo : "",
    };
  } catch {
    return { nombre: "Directora", telefono: "", correo: "" };
  }
})();

let locutorPerfilId = null;
let relevoCubrirId = null;
let accionConfirmar = null;
let toastTimer = null;
let semanaCalendarioOffset = 0;
const alertasPreventivasOcultas = new Set();
const alertasPreventivasSonadas = new Set();
let filtroTitularModo = "todos";
let soloConRelevoHoyHistorial = false;
let soloConRelevoHoyLocutores = false;

function minutosAHora24(min) {
  if (min === null || min === undefined || Number.isNaN(min)) return "";
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function generarFechasEnRango(fechaIni, fechaFin, diasPermitidos) {
  const ini = parseFechaLocal(fechaIni);
  const fin = parseFechaLocal(fechaFin);
  if (Number.isNaN(ini.getTime()) || Number.isNaN(fin.getTime()) || fin < ini) return [];
  const res = [];
  const cursor = new Date(ini);
  let pasos = 0;
  while (cursor <= fin && pasos < 60) {
    if (!diasPermitidos || diasPermitidos.length === 0 || diasPermitidos.includes(cursor.getDay())) {
      res.push(fechaLocal(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
    pasos++;
  }
  return res;
}

function guardarTodo() {
  try {
    localStorage.setItem(STORAGE_KEYS.canales, JSON.stringify(canales));
    localStorage.setItem(STORAGE_KEYS.programas, JSON.stringify(programas));
    localStorage.setItem(STORAGE_KEYS.locutores, JSON.stringify(locutores));
    localStorage.setItem(STORAGE_KEYS.relevos, JSON.stringify(relevos));
    localStorage.setItem(STORAGE_KEYS.directora, JSON.stringify(directoraConfig));
  } catch (err) {
    mostrarToast("No se pudo guardar en este navegador (espacio de almacenamiento lleno).", true);
  }
}

// ---------------------------------------------------------------------------
// Notificaciones y modal de confirmación
// ---------------------------------------------------------------------------
function mostrarToast(mensaje, esError = false) {
  const el = $("toastNotificacion");
  el.innerHTML = "";
  const span = document.createElement("span");
  span.textContent = mensaje;
  const btnClose = document.createElement("button");
  btnClose.type = "button";
  btnClose.className = "toast-close";
  btnClose.setAttribute("aria-label", "Cerrar aviso");
  btnClose.textContent = "×";
  btnClose.addEventListener("click", () => {
    clearTimeout(toastTimer);
    el.classList.add("oculto");
  });
  el.appendChild(span);
  el.appendChild(btnClose);
  el.style.borderColor = esError ? "rgba(248, 113, 113, 0.6)" : "rgba(52, 211, 153, 0.5)";
  el.classList.remove("oculto");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("oculto"), esError ? 7000 : 5200);
}

function sincronizarScrollModal() {
  const hayAbierto = Boolean(
    document.querySelector(".modal-overlay:not(.oculto), .cabina-overlay:not(.oculto)")
  );
  document.body.classList.toggle("modal-abierto", hayAbierto);
}

function pedirConfirmacion(titulo, mensaje, onConfirm, textoAceptar = "Confirmar") {
  $("tituloConfirmar").textContent = titulo;
  $("mensajeConfirmar").textContent = mensaje;
  $("btnAceptarConfirmar").textContent = textoAceptar;
  accionConfirmar = onConfirm;
  $("modalConfirmar").classList.remove("oculto");
  sincronizarScrollModal();
}

function cerrarConfirmacion() {
  $("modalConfirmar").classList.add("oculto");
  $("btnAceptarConfirmar").textContent = "Confirmar";
  accionConfirmar = null;
  sincronizarScrollModal();
}

// ---------------------------------------------------------------------------
// Validaciones de negocio: choques y tope de 3 relevos por semana
// ---------------------------------------------------------------------------
function programaChocaConOtro(nuevoProg, ignorarId = null) {
  const iniA = parseHora(nuevoProg.inicio);
  const finA = parseHora(nuevoProg.fin);
  return programas.find((p) => {
    if (ignorarId !== null && p.id === ignorarId) return false;
    if (p.canal.toLowerCase() !== nuevoProg.canal.toLowerCase()) return false;
    if (!p.dias.some((d) => nuevoProg.dias.includes(d))) return false;
    const iniB = parseHora(p.inicio);
    const finB = parseHora(p.fin);
    return iniA < finB && finA > iniB;
  });
}

function calcularRelevosSemana(nombre, fechaRef, ignorarId = null) {
  const refDate = parseFechaLocal(fechaRef);
  const base = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const lunes = inicioSemana(base);
  const domingo = finSemana(base);
  const objetivo = nombre.trim().toLowerCase();

  return relevos.filter((r) => {
    if (ignorarId && r.id === ignorarId) return false;
    if (r.estado !== "Cubierto") return false;
    if ((r.relevo || "").trim().toLowerCase() !== objetivo) return false;
    const f = parseFechaLocal(r.fecha);
    return !Number.isNaN(f.getTime()) && f >= lunes && f <= domingo;
  }).length;
}

function calcularHorasSemana(nombre, fechaRef, ignorarId = null) {
  const refDate = parseFechaLocal(fechaRef);
  const base = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const lunes = inicioSemana(base);
  const domingo = finSemana(base);
  const objetivo = nombre.trim().toLowerCase();

  return relevos
    .filter((r) => {
      if (ignorarId && r.id === ignorarId) return false;
      if (r.estado !== "Cubierto") return false;
      if ((r.relevo || "").trim().toLowerCase() !== objetivo) return false;
      const f = parseFechaLocal(r.fecha);
      return !Number.isNaN(f.getTime()) && f >= lunes && f <= domingo;
    })
    .reduce((sum, r) => sum + duracionHoras(r.inicio, r.fin), 0);
}

function verificarOcupadoEnHorario(
  nombre,
  fecha,
  inicio,
  fin,
  ignorarId = null,
  ignorarTurnoProgId = null
) {
  const iniA = parseHora(inicio);
  const finA = parseHora(fin);
  if (iniA === null || finA === null) return { ocupado: false };
  const objetivo = (nombre || "").trim().toLowerCase();
  if (!objetivo) return { ocupado: false };

  // 1. Choque con otro relevo cubierto ese mismo día
  const choqueRelevo = relevos.find((r) => {
    if (ignorarId && r.id === ignorarId) return false;
    if (r.fecha !== fecha) return false;
    if (r.estado !== "Cubierto") return false;
    if ((r.relevo || "").trim().toLowerCase() !== objetivo) return false;
    const iniB = parseHora(r.inicio);
    const finB = parseHora(r.fin);
    if (iniB === null || finB === null) return false;
    return iniA < finB && finA > iniB;
  });

  if (choqueRelevo) {
    return {
      ocupado: true,
      motivo: `ya cubre "${choqueRelevo.programaNombre}" (${rangoLegible(
        choqueRelevo.inicio,
        choqueRelevo.fin
      )})`,
    };
  }

  // 2. Choque con su propio turno fijo en esa fecha y hora
  const loc = locutores.find((l) => l.nombre.trim().toLowerCase() === objetivo);
  const fechaObj = parseFechaLocal(fecha);
  const dia = Number.isNaN(fechaObj.getTime()) ? -1 : fechaObj.getDay();

  if (loc && dia !== -1) {
    const choqueTurno = (loc.programasId || []).find((t) => {
      if (ignorarTurnoProgId !== null && t.id === ignorarTurnoProgId) return false;
      const prog = programas.find((p) => p.id === t.id);
      const diasT = t.dias && t.dias.length > 0 ? t.dias : prog?.dias || [];
      if (!diasT.includes(dia)) return false;
      const iniT = parseHora(t.inicio || prog?.inicio);
      const finT = parseHora(t.fin || prog?.fin);
      if (iniT === null || finT === null) return false;
      return iniA < finT && finA > iniT;
    });

    if (choqueTurno) {
      const prog = programas.find((p) => p.id === choqueTurno.id);
      return {
        ocupado: true,
        motivo: `tiene su programa "${prog?.nombre || "Turno asignado"}" (${rangoLegible(
          choqueTurno.inicio || prog?.inicio || "",
          choqueTurno.fin || prog?.fin || ""
        )})`,
      };
    }
  }

  // 3. Choque con un relevo donde figura como titular ausente en ese mismo horario
  const choqueAusencia = relevos.find((r) => {
    if (ignorarId && r.id === ignorarId) return false;
    if (r.fecha !== fecha) return false;
    if ((r.titular || "").trim().toLowerCase() !== objetivo) return false;
    const iniB = parseHora(r.inicio);
    const finB = parseHora(r.fin);
    if (iniB === null || finB === null) return false;
    return iniA < finB && finA > iniB;
  });

  if (choqueAusencia) {
    return {
      ocupado: true,
      motivo: `tiene ausencia registrada en "${choqueAusencia.programaNombre}" (${rangoLegible(
        choqueAusencia.inicio,
        choqueAusencia.fin
      )})`,
    };
  }

  return { ocupado: false };
}

function verificarCruceTurnoLocutor(loc, nuevoTurno) {
  const iniA = parseHora(nuevoTurno.inicio);
  const finA = parseHora(nuevoTurno.fin);
  if (iniA === null || finA === null) return { cruce: false };

  // 1. Cruce con otros turnos fijos del mismo presentador
  for (const t of loc.programasId || []) {
    if (t.id === nuevoTurno.id) continue;
    const prog = programas.find((p) => p.id === t.id);
    const diasT = t.dias && t.dias.length > 0 ? t.dias : prog?.dias || [];
    const diasComunes = nuevoTurno.dias.filter((d) => diasT.includes(d));
    if (diasComunes.length === 0) continue;

    const iniT = parseHora(t.inicio || prog?.inicio);
    const finT = parseHora(t.fin || prog?.fin);
    if (iniT === null || finT === null) continue;

    if (iniA < finT && finA > iniT) {
      return {
        cruce: true,
        msg: `Cruce de horario: ${loc.nombre} ya tiene "${
          prog?.nombre || "Otro turno"
        }" (${rangoLegible(
          t.inicio || prog?.inicio || "",
          t.fin || prog?.fin || ""
        )}) en ${diasLegibles(diasComunes)}.`,
      };
    }
  }

  // 2. Cruce con relevos futuros ya cubiertos por este presentador en esos días y horas
  const hoyStr = fechaLocal();
  const objetivo = loc.nombre.trim().toLowerCase();
  const choqueRel = relevos.find((r) => {
    if (r.fecha < hoyStr) return false;
    if (r.estado !== "Cubierto") return false;
    if ((r.relevo || "").trim().toLowerCase() !== objetivo) return false;
    const dObj = parseFechaLocal(r.fecha);
    if (Number.isNaN(dObj.getTime()) || !nuevoTurno.dias.includes(dObj.getDay())) return false;
    const iniR = parseHora(r.inicio);
    const finR = parseHora(r.fin);
    if (iniR === null || finR === null) return false;
    return iniA < finR && finA > iniR;
  });

  if (choqueRel) {
    return {
      cruce: true,
      msg: `Cruce de horario: ${loc.nombre} ya cubre "${
        choqueRel.programaNombre
      }" el ${choqueRel.fecha} (${rangoLegible(choqueRel.inicio, choqueRel.fin)}).`,
    };
  }

  return { cruce: false };
}

function validarTurnoDentroDePrograma(nuevoTurno, programa) {
  if (!programa) return { valido: true };
  const iniTurno = parseHora(nuevoTurno.inicio);
  const finTurno = parseHora(nuevoTurno.fin);
  const iniProg = parseHora(programa.inicio);
  const finProg = parseHora(programa.fin);
  if (iniTurno !== null && finTurno !== null && iniProg !== null && finProg !== null) {
    if (iniTurno < iniProg || finTurno > finProg) {
      return {
        valido: false,
        msg: `El horario del turno debe estar dentro de la emisión oficial de "${programa.nombre}" (${rangoLegible(
          programa.inicio,
          programa.fin
        )}).`,
      };
    }
  }
  const diasFuera = (nuevoTurno.dias || []).filter((d) => !(programa.dias || []).includes(d));
  if (diasFuera.length > 0) {
    return {
      valido: false,
      msg: `Los días ${diasLegibles(diasFuera)} no corresponden a los días de emisión de "${programa.nombre}" (${diasLegibles(
        programa.dias
      )}).`,
    };
  }
  return { valido: true };
}

function validarCrucesRelevo({ prog, fecha, inicio, fin, titular, relevo, estado, ignorarId = null }) {
  const iniA = parseHora(inicio);
  const finA = parseHora(fin);
  if (iniA === null || finA === null) return { cruce: false };

  const titularLower = (titular || "").trim().toLowerCase();
  const relevoLower = estado === "Cubierto" ? (relevo || "").trim().toLowerCase() : "";
  const canalLower = (prog.canal || "").trim().toLowerCase();

  // 1. Cruce en la misma fecha con otro relevo del mismo programa o mismo canal
  const choqueCanal = relevos.find((r) => {
    if (ignorarId && r.id === ignorarId) return false;
    if (r.fecha !== fecha) return false;
    const mismoProgOCanal =
      r.programaId === prog.id || (r.canal || "").trim().toLowerCase() === canalLower;
    if (!mismoProgOCanal) return false;
    const iniB = parseHora(r.inicio);
    const finB = parseHora(r.fin);
    if (iniB === null || finB === null) return false;
    return iniA < finB && finA > iniB;
  });

  if (choqueCanal) {
    return {
      cruce: true,
      msg: `Cruce de horario el ${fecha}: ya existe un relevo para "${
        choqueCanal.programaNombre
      }" en ${choqueCanal.canal} (${rangoLegible(choqueCanal.inicio, choqueCanal.fin)}).`,
    };
  }

  // 2. Cruce del titular con otro relevo donde falta o cubre a la misma hora
  if (titularLower) {
    const choqueTitular = relevos.find((r) => {
      if (ignorarId && r.id === ignorarId) return false;
      if (r.fecha !== fecha) return false;
      const esTitular = (r.titular || "").trim().toLowerCase() === titularLower;
      const esRelevo =
        r.estado !== "Sin cubrir" && (r.relevo || "").trim().toLowerCase() === titularLower;
      if (!esTitular && !esRelevo) return false;
      const iniB = parseHora(r.inicio);
      const finB = parseHora(r.fin);
      if (iniB === null || finB === null) return false;
      return iniA < finB && finA > iniB;
    });

    if (choqueTitular) {
      return {
        cruce: true,
        msg: `Cruce de horario el ${fecha}: ${titular.trim()} ya tiene registrado "${
          choqueTitular.programaNombre
        }" (${rangoLegible(choqueTitular.inicio, choqueTitular.fin)}).`,
      };
    }
  }

  // 3. Cruce del presentador que cubre - usa verificarOcupadoEnHorario para validación stricta
  if (relevoLower) {
    const check = verificarOcupadoEnHorario(relevo, fecha, inicio, fin, ignorarId);
    if (check.ocupado) {
      return {
        cruce: true,
        msg: `Cruce de horario el ${fecha}: ${relevo.trim()} ${check.motivo}.`,
      };
    }
  }

  // 4. Validación adicional: tope máximo de 3 relevos por presentador por semana
  // Esto se llama en el flujo de guardado, pero añadimos una verificación aquí también
  if (estado === "Cubierto" && titularLower && relevoLower) {
    const carga = calcularRelevosSemana(relevo, fecha);
    if (carga >= MAX_RELEVOS_SEMANA) {
      return {
        cruce: true,
        msg: `Sobrecarga semanal: ${relevo} ya tiene ${carga} relevos esta semana (máximo ${MAX_RELEVOS_SEMANA}). ` +
             `No se puede asignar más relevos al mismo presentador en la misma semana.`,
      };
    }
  }

  return { cruce: false };
}

function tieneChoqueRelevo(nombre, fecha, inicio, fin, ignorarId = null) {
  return verificarOcupadoEnHorario(nombre, fecha, inicio, fin, ignorarId).ocupado;
}

function obtenerSugerenciasDisponibles(titularNombre, fecha, inicio, fin, ignorarId = null) {
  return locutores
    .filter((l) => {
      if (l.nombre.trim().toLowerCase() === titularNombre.trim().toLowerCase()) return false;
      const cant = calcularRelevosSemana(l.nombre, fecha, ignorarId);
      if (cant >= MAX_RELEVOS_SEMANA) return false;
      return !verificarOcupadoEnHorario(l.nombre, fecha, inicio, fin, ignorarId).ocupado;
    })
    .map((l) => {
      const lower = l.nombre.trim().toLowerCase();
      const totalRelevos = relevos.filter(
        (r) =>
          (!ignorarId || r.id !== ignorarId) &&
          (r.relevo || "").trim().toLowerCase() === lower
      ).length;

      return {
        locutor: l,
        relevosSemana: calcularRelevosSemana(l.nombre, fecha, ignorarId),
        totalRelevos,
        horasSemana: calcularHorasSemana(l.nombre, fecha, ignorarId),
      };
    })
    .sort(
      (a, b) =>
        a.relevosSemana - b.relevosSemana ||
        a.totalRelevos - b.totalRelevos ||
        a.horasSemana - b.horasSemana ||
        (a.locutor.rol === b.locutor.rol ? 0 : a.locutor.rol === "Suplente" ? -1 : 1)
    );
}

function evaluarPermutaJs({ locutorA, fechaA, progA, locutorB, fechaB, progB }) {
  if (!locutorA || !locutorB || !fechaA || !fechaB || !progA || !progB) {
    return { valida: false, motivo: "Completa ambos presentadores, fechas y programas para evaluar el intercambio." };
  }
  if (locutorA.id === locutorB.id) {
    return { valida: false, motivo: "Debes elegir dos presentadores distintos para realizar una permuta." };
  }
  if (fechaA === fechaB && progA.id === progB.id) {
    return { valida: false, motivo: "Elige programas distintos si la permuta es en el mismo día." };
  }

  const dA = parseFechaLocal(fechaA);
  const dB = parseFechaLocal(fechaB);
  if (Number.isNaN(dA.getTime()) || Number.isNaN(dB.getTime())) {
    return { valida: false, motivo: "Las fechas seleccionadas no son válidas." };
  }
  const diaA = dA.getDay();
  const diaB = dB.getDay();

  const turnoA = (locutorA.programasId || []).find((t) => {
    const dias = t.dias && t.dias.length > 0 ? t.dias : progA.dias;
    return t.id === progA.id && dias.includes(diaA);
  });
  const turnoB = (locutorB.programasId || []).find((t) => {
    const dias = t.dias && t.dias.length > 0 ? t.dias : progB.dias;
    return t.id === progB.id && dias.includes(diaB);
  });

  if (!turnoA) {
    return {
      valida: false,
      motivo: `${locutorA.nombre} no tiene turno asignado en "${progA.nombre}" el ${nombreDia(diaA)}.`,
    };
  }
  if (!turnoB) {
    return {
      valida: false,
      motivo: `${locutorB.nombre} no tiene turno asignado en "${progB.nombre}" el ${nombreDia(diaB)}.`,
    };
  }

  const iniA = turnoA.inicio || progA.inicio;
  const finA = turnoA.fin || progA.fin;
  const iniB = turnoB.inicio || progB.inicio;
  const finB = turnoB.fin || progB.fin;

  const slotA = validarCrucesRelevo({
    prog: progA,
    fecha: fechaA,
    inicio: iniA,
    fin: finA,
    titular: locutorA.nombre,
    relevo: "",
    estado: "Pendiente",
  });
  if (slotA.cruce) return { valida: false, motivo: slotA.msg };

  const slotB = validarCrucesRelevo({
    prog: progB,
    fecha: fechaB,
    inicio: iniB,
    fin: finB,
    titular: locutorB.nombre,
    relevo: "",
    estado: "Pendiente",
  });
  if (slotB.cruce) return { valida: false, motivo: slotB.msg };

  const ocupB = verificarOcupadoEnHorario(
    locutorB.nombre,
    fechaA,
    iniA,
    finA,
    null,
    fechaA === fechaB ? progB.id : null
  );
  if (ocupB.ocupado) {
    return { valida: false, motivo: `Cruce para ${locutorB.nombre} el ${fechaA}: ${ocupB.motivo}.` };
  }

  const ocupA = verificarOcupadoEnHorario(
    locutorA.nombre,
    fechaB,
    iniB,
    finB,
    null,
    fechaA === fechaB ? progA.id : null
  );
  if (ocupA.ocupado) {
    return { valida: false, motivo: `Cruce para ${locutorA.nombre} el ${fechaB}: ${ocupA.motivo}.` };
  }

  const cargaB = calcularRelevosSemana(locutorB.nombre, fechaA);
  const cargaA = calcularRelevosSemana(locutorA.nombre, fechaB);
  const avisos = [];
  if (cargaB >= MAX_RELEVOS_SEMANA) {
    avisos.push(`${locutorB.nombre} alcanzaría ${cargaB + 1} relevos esa semana`);
  }
  if (cargaA >= MAX_RELEVOS_SEMANA) {
    avisos.push(`${locutorA.nombre} alcanzaría ${cargaA + 1} relevos esa semana`);
  }

  const items = [
    {
      programaId: progA.id,
      programaNombre: progA.nombre,
      canal: progA.canal,
      inicio: iniA,
      fin: finA,
      fecha: fechaA,
      dia: diaA,
      titular: locutorA.nombre,
      relevo: locutorB.nombre,
      estado: "Cubierto",
      motivo: "Permuta 1:1",
      observaciones: `Intercambio directo con ${locutorB.nombre} (cubre ${progB.nombre} el ${fechaB}).`,
      checklist: { microfonos: true, consola: true, pautas: true, musica: true },
    },
    {
      programaId: progB.id,
      programaNombre: progB.nombre,
      canal: progB.canal,
      inicio: iniB,
      fin: finB,
      fecha: fechaB,
      dia: diaB,
      titular: locutorB.nombre,
      relevo: locutorA.nombre,
      estado: "Cubierto",
      motivo: "Permuta 1:1",
      observaciones: `Intercambio directo con ${locutorA.nombre} (cubre ${progA.nombre} el ${fechaA}).`,
      checklist: { microfonos: true, consola: true, pautas: true, musica: true },
    },
  ];

  return {
    valida: true,
    sobrecargaAviso: avisos.length > 0 ? avisos.join(" · ") : "",
    items,
  };
}

// ---------------------------------------------------------------------------
// Validación y Gestión de la Directora / Gerencia
// ---------------------------------------------------------------------------
function validarFormatoTelefono(telefono) {
  if (!telefono || typeof telefono !== "string") return false;
  const trimmed = telefono.trim();
  if (!/^\+?[0-9\s\-()]{7,25}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function validarFormatoCorreo(correo) {
  if (!correo || typeof correo !== "string") return false;
  const trimmed = correo.trim();
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed);
}

function inicializarFormularioDirectora() {
  const inputNom = $("dirNombreInput");
  const inputTel = $("dirTelefonoInput");
  const inputMail = $("dirCorreoInput");
  if (!inputNom || !inputTel || !inputMail) return;

  if (!inputNom.dataset.touched) {
    inputNom.value = directoraConfig.nombre || "";
  }
  if (!inputTel.dataset.touched) {
    inputTel.value = directoraConfig.telefono || "";
  }
  if (!inputMail.dataset.touched) {
    inputMail.value = directoraConfig.correo || "";
  }

  validarInputsDirectora();
}

function validarInputsDirectora() {
  const inputNom = $("dirNombreInput");
  const inputTel = $("dirTelefonoInput");
  const inputMail = $("dirCorreoInput");
  const btnGuardar = $("btnGuardarDirectora");
  const btnWsp = $("btnWspDirectora");
  const btnMail = $("btnMailDirectora");
  const errNom = $("errorDirNombre");
  const errTel = $("errorDirTelefono");
  const errMail = $("errorDirCorreo");
  const badge = $("badgeEstadoDirectora");

  if (!inputNom || !inputTel || !inputMail) return;

  const nom = inputNom.value.trim();
  const tel = inputTel.value.trim();
  const mail = inputMail.value.trim();

  const nomValido = nom.length > 0;
  const telValido = tel.length > 0 && validarFormatoTelefono(tel);
  const mailValido = mail.length > 0 && validarFormatoCorreo(mail);

  if (errNom) {
    if (!nomValido && inputNom.dataset.touched) {
      errNom.style.display = "block";
      errNom.textContent = "⚠️ El nombre completo es obligatorio.";
    } else {
      errNom.style.display = "none";
    }
  }

  if (errTel) {
    if (!tel.length && inputTel.dataset.touched) {
      errTel.style.display = "block";
      errTel.textContent = "⚠️ El teléfono/WhatsApp es obligatorio.";
    } else if (tel.length > 0 && !telValido) {
      errTel.style.display = "block";
      errTel.textContent = "⚠️ Formato inválido: debe tener entre 7 y 15 dígitos (ej: +57 300 123 4567).";
    } else {
      errTel.style.display = "none";
    }
  }

  if (errMail) {
    if (!mail.length && inputMail.dataset.touched) {
      errMail.style.display = "block";
      errMail.textContent = "⚠️ El correo electrónico es obligatorio.";
    } else if (mail.length > 0 && !mailValido) {
      errMail.style.display = "block";
      errMail.textContent = "⚠️ Formato inválido: debe ser un correo válido (ej: direccion@ondaviva.fm).";
    } else {
      errMail.style.display = "none";
    }
  }

  // DESHABILITAR BOTÓN DE GUARDAR SI LOS CAMPOS ESTÁN VACÍOS O INVÁLIDOS
  const camposVacios = !nom || !tel || !mail;
  const esValido = !camposVacios && telValido && mailValido;

  if (btnGuardar) {
    btnGuardar.disabled = !esValido;
    if (!esValido) {
      btnGuardar.classList.add("disabled");
      btnGuardar.style.opacity = "0.5";
      btnGuardar.style.cursor = "not-allowed";
      btnGuardar.title = camposVacios
        ? "Completa los 3 campos obligatorios para guardar."
        : "Corrige los formatos de teléfono y correo para guardar.";
    } else {
      btnGuardar.classList.remove("disabled");
      btnGuardar.style.opacity = "1";
      btnGuardar.style.cursor = "pointer";
      btnGuardar.title = "Guardar configuración en LocalStorage.";
    }
  }

  if (btnWsp) {
    btnWsp.disabled = !telValido;
    btnWsp.style.opacity = telValido ? "1" : "0.4";
    btnWsp.style.cursor = telValido ? "pointer" : "not-allowed";
  }

  if (btnMail) {
    btnMail.disabled = !mailValido;
    btnMail.style.opacity = mailValido ? "1" : "0.4";
    btnMail.style.cursor = mailValido ? "pointer" : "not-allowed";
  }

  actualizarEstadoBotonEnviar();

  if (badge) {
    const dirty =
      nom !== (directoraConfig.nombre || "").trim() ||
      tel !== (directoraConfig.telefono || "").trim() ||
      mail !== (directoraConfig.correo || "").trim();
    if (dirty) {
      badge.textContent = "Cambios sin guardar";
      badge.style.background = "rgba(245, 158, 11, 0.2)";
      badge.style.color = "#fbbf24";
      badge.style.borderColor = "rgba(245, 158, 11, 0.4)";
    } else {
      badge.textContent = "✓ Guardado en LocalStorage";
      badge.style.background = "rgba(16, 185, 129, 0.15)";
      badge.style.color = "#34d399";
      badge.style.borderColor = "rgba(16, 185, 129, 0.3)";
    }
  }
}

function actualizarEstadoBotonEnviar() {
  const btnEnviarSel = $("btnEnviarSeleccionadosDirectora");
  const chkWsp = $("chkDirectoraWsp");
  const chkMail = $("chkDirectoraCorreo");
  const inputTel = $("dirTelefonoInput");
  const inputMail = $("dirCorreoInput");
  if (!btnEnviarSel || !chkWsp || !chkMail || !inputTel || !inputMail) return;

  const tel = inputTel.value.trim();
  const mail = inputMail.value.trim();

  const wspMarcado = chkWsp.checked;
  const mailMarcado = chkMail.checked;

  const telOk = wspMarcado ? validarFormatoTelefono(tel) : true;
  const mailOk = mailMarcado ? validarFormatoCorreo(mail) : true;
  const alMenosUno = wspMarcado || mailMarcado;

  const habilitado = alMenosUno && telOk && mailOk;
  btnEnviarSel.disabled = !habilitado;
  btnEnviarSel.style.opacity = habilitado ? "1" : "0.4";
  btnEnviarSel.style.cursor = habilitado ? "pointer" : "not-allowed";
  btnEnviarSel.title = !alMenosUno
    ? "Marca al menos una casilla (WhatsApp o Correo) para enviar."
    : "Enviar reporte a los canales seleccionados.";
}

function guardarConfigDirectora() {
  const inputNom = $("dirNombreInput");
  const inputTel = $("dirTelefonoInput");
  const inputMail = $("dirCorreoInput");
  if (!inputNom || !inputTel || !inputMail) return;

  inputNom.dataset.touched = "true";
  inputTel.dataset.touched = "true";
  inputMail.dataset.touched = "true";
  validarInputsDirectora();

  const nom = inputNom.value.trim();
  const tel = inputTel.value.trim();
  const mail = inputMail.value.trim();

  if (!nom || !tel || !mail) {
    mostrarToast("Todos los campos de la Directora son obligatorios.", true);
    return;
  }
  if (!validarFormatoTelefono(tel)) {
    mostrarToast("El número de teléfono debe tener entre 7 y 15 dígitos.", true);
    return;
  }
  if (!validarFormatoCorreo(mail)) {
    mostrarToast("El formato de correo electrónico no es válido.", true);
    return;
  }

  directoraConfig = { nombre: nom, telefono: tel, correo: mail };
  try {
    localStorage.setItem(STORAGE_KEYS.directora, JSON.stringify(directoraConfig));
    mostrarToast("✓ Contacto de la Directora guardado en LocalStorage.");
    validarInputsDirectora();
    setTimeout(() => {
      $("modalDirectora")?.classList.add("oculto");
      sincronizarScrollModal();
    }, 400);
  } catch (err) {
    mostrarToast("Error al guardar en almacenamiento local.", true);
  }
}

function enviarWhatsappDirectora() {
  const tel = $("dirTelefonoInput")?.value?.trim() || directoraConfig.telefono || "";
  const nom = $("dirNombreInput")?.value?.trim() || directoraConfig.nombre || "Directora";
  if (!validarFormatoTelefono(tel)) {
    mostrarToast("Número de WhatsApp no válido (7 a 15 dígitos requeridos).", true);
    return;
  }
  const cubiertos = relevos.filter((r) => r.estado === "Cubierto").length;
  const pendientes = relevos.filter((r) => r.estado !== "Cubierto").length;
  const msj = `Hola ${nom},\n\nReporte ejecutivo de bitácora de relevos - Emisora Onda Viva:\n• Total relevos en sistema: ${relevos.length}\n• Cubiertos con éxito: ${cubiertos}\n• Pendientes: ${pendientes}\n\nFecha: ${fechaLocal()}.\nCoordinación de Emisora.`;
  const url = `https://wa.me/${tel.replace(/\D/g, "")}?text=${encodeURIComponent(msj)}`;
  window.open(url, "_blank");
}

function enviarCorreoDirectora() {
  const mail = $("dirCorreoInput")?.value?.trim() || directoraConfig.correo || "";
  const nom = $("dirNombreInput")?.value?.trim() || directoraConfig.nombre || "Directora";
  if (!validarFormatoCorreo(mail)) {
    mostrarToast("Correo electrónico no válido (ej: direccion@ondaviva.fm).", true);
    return;
  }
  const cubiertos = relevos.filter((r) => r.estado === "Cubierto").length;
  const pendientes = relevos.filter((r) => r.estado !== "Cubierto").length;
  const asunto = "Reporte Ejecutivo - Bitácora de Relevos Onda Viva";
  const cuerpo = `Estimada ${nom},\n\nAdjuntamos el reporte ejecutivo del sistema de relevos de la emisora Onda Viva.\n\n• Total turnos en bitácora: ${relevos.length}\n• Turnos cubiertos: ${cubiertos}\n• Turnos pendientes: ${pendientes}\n\nFecha: ${fechaLocal()}.\nAtentamente,\nCoordinación de Emisora - Onda Viva.`;
  const url = `mailto:${mail}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  window.location.href = url;
}

function enviarSeleccionadosDirectora() {
  const chkWsp = $("chkDirectoraWsp");
  const chkMail = $("chkDirectoraCorreo");
  const useWsp = chkWsp ? chkWsp.checked : true;
  const useMail = chkMail ? chkMail.checked : true;

  if (!useWsp && !useMail) {
    mostrarToast("Selecciona al menos un canal (WhatsApp o Correo) para enviar.", true);
    return;
  }

  let enviados = 0;
  if (useWsp) {
    enviarWhatsappDirectora();
    enviados++;
  }
  if (useMail) {
    setTimeout(() => {
      enviarCorreoDirectora();
    }, 400);
    enviados++;
  }
  if (enviados > 0) {
    mostrarToast("Reporte enviado a los canales seleccionados.");
  }
}

// Exponer a window para llamadas inline y onclick
window.validarInputsDirectora = validarInputsDirectora;
window.actualizarEstadoBotonEnviar = actualizarEstadoBotonEnviar;
window.guardarConfigDirectora = guardarConfigDirectora;
window.enviarWhatsappDirectora = enviarWhatsappDirectora;
window.enviarCorreoDirectora = enviarCorreoDirectora;
window.enviarSeleccionadosDirectora = enviarSeleccionadosDirectora;

// ---------------------------------------------------------------------------
// Refresco general de vistas
// ---------------------------------------------------------------------------
function refrescarVista() {
  inicializarFormularioDirectora();
  mostrarCanales();
  mostrarProgramas();
  mostrarLocutores();
  actualizarDatalistLocutores();
  poblarFiltros();
  mostrarRelevos();
  actualizarListaPendientes();
  renderizarCalendarioSemanal();
  actualizarBuscadorDisponibilidad();
  actualizarStats();
  actualizarResumenMensual();
  dibujarGraficas();
  actualizarPanelAlAire();
  actualizarContador();
  actualizarSaldoEquidad();
  actualizarAlertaPendientes();
  actualizarAlertaPreventiva();
  verificarBanner();
}

// ---------------------------------------------------------------------------
// Canales (Crear, Editar, Eliminar)
// ---------------------------------------------------------------------------
function mostrarCanales() {
  const lista = $("listaCanales");
  $("contadorCanales").textContent = String(canales.length);
  if (canales.length === 0) {
    lista.innerHTML = `<div class="estado-vacio">Aún no hay canales creados.</div>`;
    return;
  }
  lista.innerHTML = canales
    .map(
      (c) => `
      <div class="tarjeta-canal">
        <div>
          <h4>${esc(c.nombre)}</h4>
          <p class="frecuencia">${esc(c.frecuencia || "Sin frecuencia")}</p>
        </div>
        <div class="tarjeta-acciones">
          <div class="dock-grupo">
            <button class="btn-dock" onclick="editarCanal(${c.id})">✏️ Editar</button>
            <button class="btn-dock btn-dock-danger" onclick="borrarCanal(${c.id})">🗑 Eliminar</button>
          </div>
        </div>
      </div>`
    )
    .join("");
}

window.editarCanal = (id) => {
  const c = canales.find((x) => x.id === id);
  if (!c) return;
  $("errorFormCanal").classList.add("oculto");
  $("canalId").value = c.id;
  $("nombreCanal").value = c.nombre;
  $("frecuenciaCanal").value = c.frecuencia === "Sin frecuencia" ? "" : c.frecuencia;
  $("tituloModalCanal").textContent = "Editar Canal";
  $("modalCanal").classList.remove("oculto");
  sincronizarScrollModal();
};

window.borrarCanal = (id) => {
  const c = canales.find((x) => x.id === id);
  if (!c) return;
  const asociadosIds = programas
    .filter((p) => p.canal.trim().toLowerCase() === c.nombre.trim().toLowerCase())
    .map((p) => p.id);
  const msg =
    asociadosIds.length > 0
      ? `El canal "${c.nombre}" tiene ${asociadosIds.length} programa(s) asociado(s). Si lo eliminas, también se eliminarán esos programas de la parrilla y se quitarán de las agendas de los presentadores (el historial pasado se conserva). ¿Deseas continuar?`
      : `¿Seguro que deseas eliminar el canal "${c.nombre}"?`;
  pedirConfirmacion("Eliminar canal", msg, () => {
    canales = canales.filter((x) => x.id !== id);
    if (asociadosIds.length > 0) {
      const setIds = new Set(asociadosIds);
      programas = programas.filter((p) => !setIds.has(p.id));
      locutores = locutores.map((l) => {
        const restantes = (l.programasId || []).filter((t) => !setIds.has(t.id));
        return {
          ...l,
          programasId: restantes,
          rol: restantes.length > 0 ? "Titular" : "Suplente",
        };
      });
    }
    guardarTodo();
    refrescarVista();
    mostrarToast(
      asociadosIds.length > 0
        ? `Canal "${c.nombre}" y sus ${asociadosIds.length} programa(s) eliminados.`
        : "Canal eliminado."
    );
  });
};

// ---------------------------------------------------------------------------
// Programas (Crear, Editar, Eliminar, Detección de choques)
// ---------------------------------------------------------------------------
function renderizarDias(contenedorId, seleccionados = [1, 2, 3, 4, 5, 6]) {
  const cont = $(contenedorId);
  cont.innerHTML = DIAS_SEMANA.map((d) => {
    const checked = seleccionados.includes(d.key) ? "checked" : "";
    return `<label class="dia-item"><input type="checkbox" value="${d.key}" ${checked}> ${d.corta}</label>`;
  }).join("");
}

function obtenerDias(contenedorId) {
  return Array.from(document.querySelectorAll(`#${contenedorId} input[type="checkbox"]:checked`)).map(
    (c) => Number(c.value)
  );
}

function mostrarProgramas() {
  const lista = $("listaProgramas");
  $("contadorProgramas").textContent = String(programas.length);
  if (programas.length === 0) {
    lista.innerHTML = `<div class="estado-vacio">Aún no hay programas en la parrilla.</div>`;
    return;
  }
  const ordenados = [...programas].sort(
    (a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0)
  );
  lista.innerHTML = ordenados
    .map((p) => {
      const titulares = locutores.filter((l) => (l.programasId || []).some((t) => t.id === p.id));
      const textoTitulares =
        titulares.length > 0 ? titulares.map((t) => esc(t.nombre)).join(", ") : "Sin asignar";
      return `
      <div class="tarjeta-canal">
        <div>
          <h4>${esc(p.nombre)}</h4>
          <p class="frecuencia">${esc(p.canal)}</p>
          <p class="horario">${rangoLegible(p.inicio, p.fin)}</p>
          <p style="font-size:0.8rem;color:var(--texto-muted);">${diasLegibles(p.dias)}</p>
          <p style="font-size:0.78rem;color:var(--texto-secundario);margin-top:0.25rem;">Titular(es): <strong>${textoTitulares}</strong></p>
        </div>
        <div class="tarjeta-acciones">
          <div class="dock-grupo">
            <button class="btn-dock btn-dock-acento" onclick="abrirAsignarTitularProg(${p.id})" title="Asignar titular directamente">👤 Titular</button>
            <button class="btn-dock" onclick="editarPrograma(${p.id})">✏️ Editar</button>
            <button class="btn-dock btn-dock-danger" onclick="borrarPrograma(${p.id})">🗑 Eliminar</button>
          </div>
        </div>
      </div>`;
    })
    .join("");
}

function poblarSelectCanales(seleccionado = "") {
  const sel = $("selectCanalPrograma");
  sel.innerHTML = `<option value="">Selecciona un canal...</option>`;
  canales.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.nombre;
    opt.textContent = `${c.nombre} (${c.frecuencia})`;
    if (c.nombre === seleccionado) opt.selected = true;
    sel.appendChild(opt);
  });
}

window.editarPrograma = (id) => {
  const p = programas.find((x) => x.id === id);
  if (!p) return;
  $("errorFormPrograma").classList.add("oculto");
  $("programaId").value = p.id;
  $("nombrePrograma").value = p.nombre;
  poblarSelectCanales(p.canal);
  $("inicioHora").value = p.inicio;
  $("finHora").value = p.fin;
  renderizarDias("diasPrograma", p.dias);
  $("tituloModalPrograma").textContent = "Editar Programa";
  $("modalPrograma").classList.remove("oculto");
  sincronizarScrollModal();
};

window.borrarPrograma = (id) => {
  const p = programas.find((x) => x.id === id);
  pedirConfirmacion("Eliminar programa", `¿Eliminar el programa "${p?.nombre || ""}"?`, () => {
    programas = programas.filter((x) => x.id !== id);
    locutores = locutores.map((l) => {
      const restantes = (l.programasId || []).filter((t) => t.id !== id);
      return {
        ...l,
        programasId: restantes,
        rol: restantes.length > 0 ? "Titular" : "Suplente",
      };
    });
    guardarTodo();
    refrescarVista();
    mostrarToast("Programa eliminado.");
  });
};

// ---------------------------------------------------------------------------
// Presentadores (CRUD, Filtros, Perfil, Turnos, Contador, Equidad)
// ---------------------------------------------------------------------------
function mostrarLocutores() {
  const lista = $("listaLocutores");
  const q = $("filtroNombreLocutor").value.trim().toLowerCase();
  const rol = $("filtroRolLocutor").value;
  const progFiltro = $("filtroProgramaLocutor").value;
  const hoyStr = fechaLocal();
  const conRelevoHoyMap = obtenerPersonasConRelevoEnFecha(hoyStr);

  if ($("contadorConRelevoHoyLoc")) {
    $("contadorConRelevoHoyLoc").textContent = `(${conRelevoHoyMap.size})`;
  }
  if ($("btnSoloConRelevoHoyLocutores")) {
    $("btnSoloConRelevoHoyLocutores").classList.toggle("activo", soloConRelevoHoyLocutores);
  }

  const filtrados = locutores.filter((l) => {
    if (q && !l.nombre.toLowerCase().includes(q)) return false;
    if (rol && l.rol !== rol) return false;
    if (progFiltro === "sin-turnos" && (l.programasId || []).length > 0) return false;
    if (
      progFiltro &&
      progFiltro !== "sin-turnos" &&
      !(l.programasId || []).some((t) => String(t.id) === progFiltro)
    ) {
      return false;
    }
    if (soloConRelevoHoyLocutores && !conRelevoHoyMap.has(l.nombre.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  $("contadorLocutores").textContent = String(filtrados.length);

  // Calcular y actualizar contador de suplentes
  const suplentes = locutores.filter((l) => l.rol === "Suplente");
  if ($("contadorSuplentes")) {
    const html = `<span class="badge-suplentes">${suplentes.length}</span> <span class="badge-turnos">0 turnos fijos asignados</span>`;
    $("contadorSuplentes").innerHTML = html;
  }

  if (filtrados.length === 0) {
    lista.innerHTML = `<div class="estado-vacio">No hay presentadores para mostrar.</div>`;
    return;
  }

  lista.innerHTML = filtrados
    .map((l) => {
      const carga = calcularRelevosSemana(l.nombre, hoyStr);
      const tieneRelevoHoy = conRelevoHoyMap.has(l.nombre.trim().toLowerCase());
      const colorClase = carga >= MAX_RELEVOS_SEMANA ? "rojo" : carga === MAX_RELEVOS_SEMANA - 1 ? "ambar" : "verde";
      const textoCarga =
        carga >= MAX_RELEVOS_SEMANA ? "Límite" : carga === MAX_RELEVOS_SEMANA - 1 ? "Último cupo" : "Libre";
      const segs = [0, 1, 2]
        .map((i) => `<div class="semaforo-seg ${i < carga ? colorClase : ""}"></div>`)
        .join("");

      // Información de turnos para titulares y suplentes
      // Jerarquía clara: nombre > rol/turno fijo > programas
      const roloClase = l.rol === "Titular" ? "rol-titular" : "rol-suplente";
      const turnosCount = (l.programasId || []).length;
      const turnosText = turnosCount > 0 ? `${turnosCount} turno${turnosCount > 1 ? 's' : ''} fij${turnosCount > 1 ? 'os' : 'o'} asignad${turnosCount > 1 ? 'os' : 'o'}` : '0 turnos fijos asignados';

      // Insignia más sutil - usar tono neutro/azul en vez de rojo brillante
      const relevoHoyBadge = tieneRelevoHoy
        ? `<span class="badge-relevo-hoy">📍 Relevo hoy</span>`
        : "";

      return `
      <div class="tarjeta-canal ${tieneRelevoHoy ? "con-relevo-hoy" : ""}" style="cursor:pointer;" onclick="abrirPerfil(${l.id})">
        <div>
          <h4>${esc(l.nombre)}</h4>
          <p class="${roloClase}">${l.rol} ${turnosCount > 0 ? `(${turnosText})` : ''}</p>
          ${relevoHoyBadge}
          <div class="semaforo-wrap">
            <div class="semaforo-meta">
              <span style="color:var(--texto-muted);">Carga semanal</span>
              <span class="mono" style="font-weight:700;">${carga}/${MAX_RELEVOS_SEMANA} · ${textoCarga}</span>
            </div>
            <div class="semaforo-grid">${segs}</div>
          </div>
        </div>
        <div class="tarjeta-acciones">
          <span style="font-size:0.8rem;color:var(--acento);">Ver agenda y editar →</span>
        </div>
      </div>`;
    })
    .join("");
}

window.abrirPerfil = (id) => {
  locutorPerfilId = id;
  const loc = locutores.find((l) => l.id === id);
  if (!loc) return;
  $("perfilNombre").textContent = loc.nombre;
  const roloClase = loc.rol === "Titular" ? "rol-titular" : "rol-suplente";
  $("perfilRol").className = roloClase;
  $("perfilRol").textContent = loc.rol;

  const agenda = $("perfilAgenda");
  if (!loc.programasId || loc.programasId.length === 0) {
    agenda.innerHTML = `<p style="color:var(--texto-muted);font-size:0.85rem;">Sin turnos asignados.</p>`;
  } else {
    agenda.innerHTML = loc.programasId
      .map((t) => {
        const p = programas.find((x) => x.id === t.id);
        if (!p) return "";
        return `
          <div class="caja-info" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
            <div>
              <strong>${esc(p.nombre)}</strong> (${esc(p.canal)})
              <div class="mono" style="font-size:0.78rem;color:var(--acento);">${rangoLegible(t.inicio, t.fin)}</div>
              <div style="font-size:0.78rem;color:var(--texto-muted);">${diasLegibles(t.dias)}</div>
            </div>
            <button class="btn-borrar" onclick="quitarTurno(${loc.id}, ${p.id})">Quitar</button>
          </div>`;
      })
      .join("");
  }

  const btnTurno = $("btnAnadirTurno");
  if (programas.length === 0) {
    btnTurno.disabled = true;
    btnTurno.textContent = "No hay programas creados aún";
  } else {
    const disponibles = programas.filter((p) => !loc.programasId.some((t) => t.id === p.id));
    btnTurno.disabled = disponibles.length === 0;
    btnTurno.textContent =
      disponibles.length === 0 ? "Ya tiene todos los programas asignados" : "Asignar Programa / Turno";
  }

  $("modalPerfil").classList.remove("oculto");
  sincronizarScrollModal();
};

window.quitarTurno = (locId, progId) => {
  const locPrev = locutores.find((l) => l.id === locId);
  const quedaraSinTurnos = Boolean(
    locPrev && (locPrev.programasId || []).filter((t) => t.id !== progId).length === 0
  );
  const msg = quedaraSinTurnos
    ? "¿Quitar este programa? Al quedar sin horarios asignados, el presentador pasará automáticamente a Suplente."
    : "¿Quitar este programa de la agenda del presentador?";
  pedirConfirmacion("Quitar turno", msg, () => {
    const loc = locutores.find((l) => l.id === locId);
    if (loc) {
      loc.programasId = (loc.programasId || []).filter((t) => t.id !== progId);
      loc.rol = loc.programasId.length > 0 ? "Titular" : "Suplente";
      guardarTodo();
      abrirPerfil(locId);
      refrescarVista();
      mostrarToast(
        loc.programasId.length === 0
          ? "Turno removido. Sin horarios asignados, pasó a Suplente."
          : "Turno removido."
      );
    }
  });
};

function actualizarContador() {
  const panel = $("panelContador");
  $("contadorContador").textContent = String(locutores.length);
  if (locutores.length === 0) {
    panel.innerHTML = `<div class="estado-vacio">Sin presentadores registrados.</div>`;
    return;
  }
  const hoyStr = fechaLocal();
  panel.innerHTML = locutores
    .map((l) => {
      const n = l.nombre.trim().toLowerCase();
      const cubrio = relevos.filter((r) => r.estado === "Cubierto" && (r.relevo || "").trim().toLowerCase() === n).length;
      const cubierto = relevos.filter((r) => r.titular.trim().toLowerCase() === n).length;
      const carga = calcularRelevosSemana(l.nombre, hoyStr);
      const puntoClase = carga >= MAX_RELEVOS_SEMANA ? "rojo" : carga === MAX_RELEVOS_SEMANA - 1 ? "ambar" : "verde";
      return `
        <div class="tarjeta-canal">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <h4><span class="semaforo-punto ${puntoClase}"></span>${esc(l.nombre)}</h4>
            <span class="mono" style="font-size:0.75rem;color:var(--texto-muted);">${carga}/${MAX_RELEVOS_SEMANA} sem</span>
          </div>
          <p style="font-size:0.85rem;color:var(--exito);">Relevos hechos (cubrió): <strong class="mono">${cubrio}</strong></p>
          <p style="font-size:0.85rem;color:var(--texto-secundario);">Veces relevado: <strong class="mono">${cubierto}</strong></p>
        </div>`;
    })
    .join("");
}

function actualizarSaldoEquidad() {
  const panel = $("listaSaldoEquidad");
  $("contadorSaldo").textContent = String(locutores.length);
  if (locutores.length === 0) {
    panel.innerHTML = `<div class="estado-vacio">Sin datos de equidad.</div>`;
    return;
  }
  const datos = locutores
    .map((l) => {
      const n = l.nombre.trim().toLowerCase();
      const cubrio = relevos.filter((r) => r.estado === "Cubierto" && (r.relevo || "").trim().toLowerCase() === n).length;
      const cubierto = relevos.filter((r) => r.titular.trim().toLowerCase() === n).length;
      return { nombre: l.nombre, cubrio, cubierto, saldo: cubrio - cubierto };
    })
    .sort((a, b) => b.saldo - a.saldo);

  const maxAbs = Math.max(1, ...datos.map((d) => Math.abs(d.saldo)));
  panel.innerHTML = datos
    .map((d) => {
      const clase = d.saldo > 0 ? "positivo" : d.saldo < 0 ? "negativo" : "neutro";
      const ancho = d.saldo === 0 ? 8 : Math.max(12, Math.round((Math.abs(d.saldo) / maxAbs) * 100));
      return `
        <div class="tarjeta-canal">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h4>${esc(d.nombre)}</h4>
            <strong class="mono">${d.saldo > 0 ? "+" : ""}${d.saldo}</strong>
          </div>
          <p style="font-size:0.78rem;color:var(--texto-muted);">Cubrió ${d.cubrio} · Le cubrieron ${d.cubierto}</p>
          <div class="barra-saldo"><div class="barra-saldo-fill ${clase}" style="width:${ancho}%;"></div></div>
        </div>`;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// Relevos (Historial, Pendientes, Resumen del Mes, Gráficas, CSV, PDF)
// ---------------------------------------------------------------------------
function obtenerRelevosFiltrados() {
  const q = $("buscador").value.trim().toLowerCase();
  const fLoc = $("filtroLocutor").value.trim().toLowerCase();
  const fProg = $("filtroPrograma").value;
  const fEst = $("filtroEstado").value;
  const fDesde = $("filtroFechaDesde").value;
  const fHasta = $("filtroFechaHasta").value;
  const hoyStr = fechaLocal();
  const conRelevoHoyMap = obtenerPersonasConRelevoEnFecha(hoyStr);

  return [...relevos]
    .filter((r) => {
      if (
        q &&
        !r.titular.toLowerCase().includes(q) &&
        !(r.relevo || "").toLowerCase().includes(q) &&
        !r.programaNombre.toLowerCase().includes(q) &&
        !(r.motivo || "").toLowerCase().includes(q) &&
        !(r.observaciones || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (
        fLoc &&
        r.titular.toLowerCase() !== fLoc &&
        (r.relevo || "").toLowerCase() !== fLoc
      ) {
        return false;
      }
      if (fProg && r.programaNombre !== fProg) return false;
      if (fEst && r.estado !== fEst) return false;
      if (fDesde && r.fecha < fDesde) return false;
      if (fHasta && r.fecha > fHasta) return false;
      if (soloConRelevoHoyHistorial) {
        // FIX #2: "Solo con relevo hoy" filtra solo relevos cuya fecha es HOY
        if (r.fecha !== hoyStr) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
        const esSinCubrirA = a.estado === "Sin cubrir";
        const esSinCubrirB = b.estado === "Sin cubrir";
        if (esSinCubrirA !== esSinCubrirB) {
          return esSinCubrirA ? 1 : -1;
        }
        return b.fecha.localeCompare(a.fecha) || (parseHora(b.inicio) ?? 0) - (parseHora(a.inicio) ?? 0);
      });
}

function mostrarRelevos() {
  const lista = $("listaRelevos");
  const filtrados = obtenerRelevosFiltrados();
  $("contadorHistorial").textContent = String(filtrados.length);

  if ($("btnSoloConRelevoHoyHistorial")) {
    $("btnSoloConRelevoHoyHistorial").classList.toggle("activo", soloConRelevoHoyHistorial);
  }

  if (filtrados.length === 0) {
    lista.innerHTML = `<div class="estado-vacio">No hay relevos registrados con los filtros actuales.</div>`;
    return;
  }

  const hoyStr = fechaLocal();
  const conRelevoHoyMap = obtenerPersonasConRelevoEnFecha(hoyStr);

  const renderChecklistMiniHTML = (r) => {
    const chk = r.checklist || crearChecklistVacio();
    const { listos, total } = contarChecklistListos(chk);
    return `
      <div class="checklist-card-mini">
        <span class="checklist-card-pill">Entrega de cabina ${listos}/${total}:</span>
        ${CHECKLIST_ITEMS.map(
          (it) => `<button type="button" class="chk-mini-btn ${chk[it.key] ? "listo" : ""}" onclick="toggleChecklistRelevo(${r.id}, '${it.key}')" title="${esc(it.label)}">${chk[it.key] ? "✓ " : ""}${esc(it.corta)}</button>`
        ).join("")}
      </div>`;
  };

  lista.innerHTML = filtrados
    .map((r) => {
      const clase =
        r.estado === "Cubierto"
          ? "estado-cubierto"
          : r.estado === "Pendiente"
          ? "estado-pendiente"
          : "estado-sin-cubrir";
      // FIX #2: "🔴 Relevo hoy" solo aparece cuando la fecha del registro es EXACTAMENTE hoy
      // usamos conRelevoHoyMap que ya filtra para HOY
      const titTieneRelHoy = r.titular && conRelevoHoyMap.has(r.titular.trim().toLowerCase());
      const relTieneRelHoy = r.relevo && conRelevoHoyMap.has(r.relevo.trim().toLowerCase());
      return `
        <div class="ficha-relevo">
          <div class="ficha-info">
            <div class="ficha-header">
              <span class="ficha-fecha">${esc(r.fecha)} · ${nombreDia(r.dia)} · ${esc(r.canal)}</span>
              <span class="ficha-estado ${clase}">${esc(r.estado)}</span>
            </div>
            <div class="ficha-cuerpo">
              <p><strong>${esc(r.programaNombre)}</strong> <span class="mono" style="color:var(--acento);font-size:0.8rem;">(${rangoLegible(r.inicio, r.fin)})</span></p>
              <p class="ficha-linea">Titular: <strong class="${titTieneRelHoy ? "nombre-relevo-rojo" : ""}">${esc(r.titular)}</strong>${titTieneRelHoy ? ` <span class="badge-relevo-rojo">🔴 Relevo hoy</span>` : ""}</p>
              <p class="ficha-linea">Relevo: <strong class="${relTieneRelHoy ? "nombre-relevo-rojo" : ""}">${esc(r.relevo || "Sin asignar")}</strong>${relTieneRelHoy ? ` <span class="badge-relevo-rojo">🔴 Relevo hoy</span>` : ""} · Motivo: ${esc(r.motivo || "—")}</p>
              ${r.estado === "Cubierto" && r.observaciones ? `<p class="ficha-obs">Obs: ${esc(r.observaciones)}</p>` : ""}
              ${r.audioNota ? `<p style="margin-top:0.35rem;"><span class="audio-nota-badge" onclick="reproducirAudioNota('${r.id}')">▶️ 🎙️ Escuchar Nota de Voz (${r.audioDuracion || 0}s)</span></p>` : ""}
              ${renderChecklistMiniHTML(r)}
            </div>
          </div>
          <div class="ficha-acciones-wrap">
            <div class="ficha-acciones-primarias">
              <button class="btn-whatsapp" onclick="copiarWhatsApp(${r.id})">WhatsApp</button>
              ${
                r.estado === "Cubierto" && r.relevo
                  ? `<button class="btn-outline-dorado" onclick="emitirDiplomaRelevo(${r.id})" title="Ver diploma de agradecimiento">Diploma</button>`
                  : ""
              }
              ${
                r.estado === "Cubierto"
                  ? `<button class="btn-danger-outline" onclick="volverSinCubrir(${r.id})" title="Si no puede cubrir: volver a dejar el relevo sin cubrir">Sin cubrir</button>`
                  : `<button class="btn-primary" onclick="cubrirRelevo(${r.id})">Cubrir</button>`
              }
            </div>
            <div class="dock-grupo dock-card-acciones">
              <button class="btn-dock" onclick="descargarICS(${r.id})" title="Exportar turno al calendario (.ics)">📅 Calendario (.ics)</button>
              <button class="btn-dock btn-dock-acento" onclick="duplicarRelevo(${r.id})" title="Copiar estos datos a un nuevo relevo">📋 Duplicar</button>
              <button class="btn-dock" onclick="editarRelevo(${r.id})">✏️ Editar</button>
              <button class="btn-dock btn-dock-danger" onclick="borrarRelevo(${r.id})">🗑 Eliminar</button>
            </div>
          </div>
        </div>`;
    })
    .join("");

// FIX #5: Inicializar listeners de checklist después de renderizar cada lote de relevos
// Esto asegura que el contador 0/4 → 4/4 se actualice y persista en localStorage
if (window.inicializarChecklistTarjeta) {
  const tarjetas = document.querySelectorAll(".ficha-relevo");
  tarjetas.forEach((tarjeta) => {
    const titular = tarjeta.querySelector(".ficha-cuerpo p strong:first-child")?.textContent || "";
    const relevoObj = relevos.find(
      (r) => r.titular.trim().toLowerCase() === titular.trim().toLowerCase()
    );
    if (relevoObj) {
      // Si la tarjeta tiene checklist mini, inicializarlo
      const chkMini = tarjeta.querySelector(".checklist-card-mini");
      if (chkMini) {
        inicializarChecklistTarjeta(relevoObj, chkMini);
      }
    }
  });
}
}

window.toggleChecklistRelevo = (id, key) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  if (!r.checklist) r.checklist = crearChecklistVacio();
  r.checklist[key] = !r.checklist[key];
  guardarTodo();
  mostrarRelevos();
  actualizarListaPendientes();
};

window.descargarICS = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  const toICSDate = (fecha, hhmm) => {
    const f = String(fecha || "").replace(/-/g, "");
    const [hh = "00", mm = "00"] = String(hhmm || "00:00").split(":");
    return `${f}T${hh.padStart(2, "0")}${mm.padStart(2, "0")}00`;
  };
  const escapeICS = (txt) =>
    String(txt || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");

  const ahora = new Date();
  const stamp =
    ahora.getUTCFullYear() +
    String(ahora.getUTCMonth() + 1).padStart(2, "0") +
    String(ahora.getUTCDate()).padStart(2, "0") +
    "T" +
    String(ahora.getUTCHours()).padStart(2, "0") +
    String(ahora.getUTCMinutes()).padStart(2, "0") +
    String(ahora.getUTCSeconds()).padStart(2, "0") +
    "Z";

  const { listos, total } = contarChecklistListos(r.checklist);
  const desc = [
    `Programa: ${r.programaNombre} (${r.canal})`,
    `Horario: ${rangoLegible(r.inicio, r.fin)}`,
    `Presentador titular: ${r.titular}`,
    `Presentador de relevo: ${r.relevo || "Sin asignar"}`,
    `Estado: ${r.estado}`,
    r.motivo ? `Motivo: ${r.motivo}` : "",
    r.observaciones ? `Observaciones: ${r.observaciones}` : "",
    r.checklist ? `Checklist cabina: ${listos}/${total} listos.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Onda Viva//Bitacora de Relevos//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:onda-viva-relevo-${r.id}@ondaviva.edu`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${toICSDate(r.fecha, r.inicio)}`,
    `DTEND:${toICSDate(r.fecha, r.fin)}`,
    `SUMMARY:${escapeICS(`Relevo Onda Viva: ${r.programaNombre} (${r.canal})`)}`,
    `LOCATION:${escapeICS(`${r.canal} — Cabina Onda Viva`)}`,
    `DESCRIPTION:${escapeICS(desc)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = String(r.programaNombre || "turno")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  a.href = url;
  a.download = `relevo_${r.fecha}_${slug || "turno"}.ics`;
  a.click();
  URL.revokeObjectURL(url);
  mostrarToast(`Evento .ics descargado para "${r.programaNombre}".`);
};

window.copiarWhatsApp = async (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  const horario = rangoLegible(r.inicio, r.fin);
  const dia = nombreDia(r.dia);
  const texto =
    r.estado === "Cubierto" && r.relevo
      ? `Hola ${r.relevo}, te confirmamos tu relevo en *${r.programaNombre}* (${r.canal}) el ${r.fecha} (${dia}) de ${horario} cubriendo a ${r.titular}. ¡Gracias por apoyar a Onda Viva!`
      : `Hola equipo de Onda Viva, necesitamos relevo para *${r.programaNombre}* (${r.canal}) el ${r.fecha} (${dia}) de ${horario} en lugar de ${r.titular} (Motivo: ${r.motivo || "Ausencia"}). ¿Quién puede cubrir?`;

  await copiarTextoPortapapeles(texto);
  mostrarToast("Aviso para WhatsApp copiado.");
};

function actualizarListaPendientes() {
  const lista = $("listaPendientes");
  // Solo mostrar turnos Pendiente (aún sin cubrir asignado)
  const pendientes = [...relevos]
    .filter((r) => r.estado === "Pendiente")
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  $("contadorPendientes").textContent = String(pendientes.length);
  $("btnAutoCubrirPendientes").classList.toggle("oculto", pendientes.length === 0);
  const badgeMovil = $("badgePendientesMovil");
  if (badgeMovil) {
    badgeMovil.textContent = String(pendientes.length);
    badgeMovil.classList.toggle("oculto", pendientes.length === 0);
  }

  if (pendientes.length === 0) {
    lista.innerHTML = `<div class="estado-vacio">Sin turnos pendientes por cubrir.</div>`;
    return;
  }

  lista.innerHTML = pendientes
    .map((r) => {
      const chk = r.checklist || crearChecklistVacio();
      const { listos, total } = contarChecklistListos(chk);
      return `
      <div class="ficha-relevo">
        <div class="ficha-info">
          <div class="ficha-header">
            <span class="ficha-fecha">${esc(r.fecha)} · ${nombreDia(r.dia)} · ${esc(r.canal)}</span>
            <span class="ficha-estado ${r.estado === "Pendiente" ? "estado-pendiente" : "estado-sin-cubrir"}">${esc(r.estado)}</span>
          </div>
          <div class="ficha-cuerpo">
            <p><strong>${esc(r.programaNombre)}</strong> <span class="mono" style="color:var(--acento);font-size:0.8rem;">(${rangoLegible(r.inicio, r.fin)})</span></p>
            <p>Titular ausente: <strong>${esc(r.titular)}</strong> · Motivo: ${esc(r.motivo || "—")}</p>
            ${r.estado === "Cubierto" && r.observaciones ? `<p class="ficha-obs">Obs: ${esc(r.observaciones)}</p>` : ""}
            ${r.audioNota ? `<p style="margin-top:0.35rem;"><span class="audio-nota-badge" onclick="reproducirAudioNota('${r.id}')">▶️ 🎙️ Escuchar Nota de Voz (${r.audioDuracion || 0}s)</span></p>` : ""}
            <div class="checklist-card-mini">
              <span class="checklist-card-pill">Entrega de cabina ${listos}/${total}:</span>
              ${CHECKLIST_ITEMS.map(
                (it) => `<button type="button" class="chk-mini-btn ${chk[it.key] ? "listo" : ""}" onclick="toggleChecklistRelevo(${r.id}, '${it.key}')" title="${esc(it.label)}">${chk[it.key] ? "✓ " : ""}${esc(it.corta)}</button>`
              ).join("")}
            </div>
          </div>
        </div>
        <div class="ficha-acciones-wrap">
          <div class="ficha-acciones-primarias">
            <div class="dock-grupo">
              <button class="btn-dock btn-dock-verde" onclick="copiarWhatsApp(${r.id})">💬 WhatsApp</button>
              <button class="btn-dock" onclick="descargarICS(${r.id})" title="Descargar evento (.ics)">📅 Calendario (.ics)</button>
              ${r.estado === "Pendiente" ? `<button class="btn-dock btn-dock-danger" onclick="marcarSinCubrir(${r.id})">Sin cubrir</button>` : ""}
            </div>
            <button class="btn-primary btn-elevado" onclick="cubrirRelevo(${r.id})">✓ Cubrir Relevo</button>
          </div>
        </div>
      </div>`;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// FIX #1: Fuente única de verdad para todas las métricas de estadísticas
// ---------------------------------------------------------------------------
// Calcula las estadísticas UNA sola vez y las reutiliza en todas las vistas.
// Evita discrepancias entre stat-total/stat-horas/stat-pendientes en cabecera,
// panel-resumenGraficas, quick-nav y panelCalendarioSemanal.

function calcularEstadisticas() {
  const total = relevos.length;
  const cubiertos = relevos.filter((r) => r.estado === "Cubierto").length;
  const pendientes = relevos.filter((r) => r.estado === "Pendiente").length;
  const sinCubrir = relevos.filter((r) => r.estado === "Sin cubrir").length;
  const horasCubiertas = relevos
    .filter((r) => r.estado === "Cubierto" && Boolean(r.relevo))
    .reduce((acc, r) => acc + duracionHoras(r.inicio, r.fin), 0);

  return {
    total,
    cubiertos,
    pendientes,
    sinCubrir,
    horasCubiertas: Math.round(horasCubiertas * 10) / 10,
    // Porcentaje de cobertura para referencia rápida
    porcentaje: total > 0 ? Math.round((cubiertos / total) * 100) : 0,
  };
}

// FIX #1: actualizarStats ahora usa la misma función centralizada
function actualizarStats() {
  const stats = calcularEstadisticas();
  $("stat-total").textContent = String(stats.total);
  $("stat-horas").textContent = `${stats.horasCubiertas}h`;
  $("stat-pendientes").textContent = String(stats.pendientes);

  // También actualizamos el contador del quick-nav-bar si existe
  const navContador = $("contadorPendientes");
  if (navContador) {
    navContador.textContent = String(stats.pendientes);
  }

  // Y el panel de turnos pendientes
  const panelContador = $("contadorPendientesPanel");
  if (panelContador) {
    panelContador.textContent = String(stats.pendientes);
  }

  // Actualizar badge de equidad si existe
  actualizarSaldoEquidad();
}

function actualizarResumenMensual() {
  const mes = $("filtroMesResumen").value || mesLocal();
  const delMes = relevos.filter((r) => String(r.fecha || "").startsWith(mes));

  const horasPorPresentador = {};
  delMes
    .filter((r) => r.estado === "Cubierto" && r.relevo)
    .forEach((r) => {
      horasPorPresentador[r.relevo] =
        (horasPorPresentador[r.relevo] || 0) + duracionHoras(r.inicio, r.fin);
    });

  const pendientesMes = delMes.filter((r) => r.estado === "Pendiente");
  const sinCubrirMes = delMes.filter((r) => r.estado === "Sin cubrir");

  const entradasHoras = Object.entries(horasPorPresentador).sort((a, b) => b[1] - a[1]);
  const motivosMap = {};
  delMes.forEach((r) => {
    const m = (r.motivo || "Sin especificar").trim();
    motivosMap[m] = (motivosMap[m] || 0) + 1;
  });
  const motivosTop = Object.entries(motivosMap).sort((a, b) => b[1] - a[1]).slice(0, 3);

  $("resumenMensualDetalle").innerHTML = `
    <div class="resumen-bloque">
      <h4>Totales de ${esc(mes)}</h4>
      <ul>
        <li><span>Total relevos del mes</span><strong class="mono">${delMes.length}</strong></li>
        <li><span>Cubiertos</span><strong class="mono" style="color:var(--exito);">${delMes.filter((r) => r.estado === "Cubierto").length}</strong></li>
        <li><span>Pendientes</span><strong class="mono" style="color:var(--estado-pendiente-text);">${pendientesMes.length}</strong></li>
        <li><span>Sin cubrir</span><strong class="mono" style="color:var(--estado-sin-cubrir-text);">${sinCubrirMes.length}</strong></li>
      </ul>
      ${
        motivosTop.length > 0
          ? `<div style="margin-top:0.6rem;padding-top:0.55rem;border-top:1px solid var(--borde-fino);">
              <span style="display:block;font-size:0.7rem;color:var(--texto-muted);text-transform:uppercase;margin-bottom:0.25rem;">Motivos frecuentes</span>
              <ul>${motivosTop.map(([m, c]) => `<li><span>${esc(m)}</span><strong class="mono">${c}</strong></li>`).join("")}</ul>
            </div>`
          : ""
      }
    </div>
    <div class="resumen-bloque">
      <h4>Horas cubiertas por presentador</h4>
      ${
        entradasHoras.length === 0
          ? `<p style="font-size:0.82rem;color:var(--texto-muted);">Sin horas cubiertas en este mes.</p>`
          : `<ul>${entradasHoras
              .map(([nombre, h]) => `<li><span>${esc(nombre)}</span><strong class="mono">${h.toFixed(1)}h</strong></li>`)
              .join("")}</ul>`
      }
    </div>
    <div class="resumen-bloque">
      <h4>Pendientes del mes</h4>
      ${
        pendientesMes.length === 0
          ? `<p style="font-size:0.82rem;color:var(--exito);">No hay turnos pendientes.</p>`
          : `<ul>${pendientesMes
              .map((r) => `<li><span>${esc(r.programaNombre)} (${esc(r.fecha)})</span><strong class="mono" style="color:var(--estado-pendiente-text);">${r.estado}</strong></li>`)
              .join("")}</ul>`
      }
    </div>
    <div class="resumen-bloque">
      <h4>Turnos sin cubrir</h4>
      ${
        sinCubrirMes.length === 0
          ? `<p style="font-size:0.82rem;color:var(--exito);">No hay turnos sin cubrir.</p>`
          : `<ul>${sinCubrirMes
              .map((r) => `<li><span>${esc(r.programaNombre)} (${esc(r.fecha)})</span><strong class="mono" style="color:var(--estado-sin-cubrir-text);">${r.estado}</strong></li>`).join("")}</ul>`
      }
    </div>
  `;
  actualizarPodioMes(delMes, mes);
}

function renderizarCalendarioSemanal() {
  const grid = $("calendarioSemanalGrid");
  const lunesBase = inicioSemana(new Date());
  const lunesVista = new Date(lunesBase);
  lunesVista.setDate(lunesBase.getDate() + semanaCalendarioOffset * 7);
  const domingoVista = new Date(lunesVista);
  domingoVista.setDate(lunesVista.getDate() + 6);
  $("rangoSemanaTexto").textContent = `${fechaLocal(lunesVista)} al ${fechaLocal(domingoVista)}`;

  const hoyStr = fechaLocal();
  const cols = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(lunesVista);
    d.setDate(lunesVista.getDate() + i);
    const fecha = fechaLocal(d);
    const esHoy = fecha === hoyStr;
    const items = relevos
      .filter((r) => r.fecha === fecha)
      .sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));

    const itemsHTML =
      items.length === 0
        ? `<p style="font-size:0.72rem;color:var(--texto-muted);font-style:italic;margin-top:0.25rem;">Sin relevos</p>`
        : items
            .map((r) => {
              const cls =
                r.estado === "Cubierto"
                  ? "cubierto"
                  : r.estado === "Pendiente"
                  ? "pendiente"
                  : "sin-cubrir";
              const fn = r.estado === "Cubierto"
                ? `editarRelevo(${r.id})`
                : r.estado === "Pendiente"
                ? `cubrirRelevo(${r.id})`
                : `editarRelevo(${r.id})`;
              const sub = r.estado === "Cubierto" ? `✓ ${r.relevo}` : `${r.estado} · ${r.titular}`;
              return `<button type="button" class="cal-item ${cls}" onclick="${fn}">
                <strong>${esc(r.programaNombre)}</strong>
                <span class="mono" style="font-size:0.68rem;opacity:0.9;">${esc(r.inicio)}–${esc(r.fin)}</span>
                <span style="font-size:0.68rem;opacity:0.9;">${esc(sub)}</span>
              </button>`;
            })
            .join("");

    cols.push(`
      <div class="calendario-dia ${esHoy ? "es-hoy" : ""}">
        <div class="calendario-dia-head">
          <strong>${esc(nombreDia(d.getDay()))}</strong>
          <span class="mono ${esHoy ? "cal-badge-hoy" : ""}">${esHoy ? `HOY ${d.getDate()}` : d.getDate()}</span>
        </div>
        ${itemsHTML}
      </div>
    `);
  }
  grid.innerHTML = cols.join("");
}

function actualizarBuscadorDisponibilidad() {
  const cont = $("dispResultados");
  const fecha = $("dispFecha").value;
  const ini = $("dispInicio").value;
  const fin = $("dispFin").value;

  if (!fecha || !validarRangoHorario(ini, fin).valido) {
    cont.innerHTML = `<p style="grid-column:1/-1;font-size:0.82rem;color:var(--advertencia);margin:0;">Elige una fecha válida y asegúrate de que la hora fin sea posterior a la de inicio.</p>`;
    return;
  }

  const disponibles = [];
  const ocupados = [];

  locutores.forEach((l) => {
    const cant = calcularRelevosSemana(l.nombre, fecha);
    const check = verificarOcupadoEnHorario(l.nombre, fecha, ini, fin);
    if (check.ocupado) {
      ocupados.push({ locutor: l, razon: check.motivo });
    } else if (cant >= MAX_RELEVOS_SEMANA) {
      ocupados.push({ locutor: l, razon: `Límite semanal (${cant}/${MAX_RELEVOS_SEMANA} relevos)` });
    } else {
      const lower = l.nombre.trim().toLowerCase();
      const total = relevos.filter((r) => (r.relevo || "").trim().toLowerCase() === lower).length;
      disponibles.push({ locutor: l, cant, total, horas: calcularHorasSemana(l.nombre, fecha) });
    }
  });

  disponibles.sort(
    (a, b) =>
      a.cant - b.cant ||
      a.total - b.total ||
      a.horas - b.horas ||
      (a.locutor.rol === b.locutor.rol ? 0 : a.locutor.rol === "Suplente" ? -1 : 1)
  );

  cont.innerHTML = `
    <div class="disp-col disp-ok">
      <h4 style="font-size:0.78rem;color:var(--exito);text-transform:uppercase;">Disponibles (${disponibles.length})</h4>
      <div class="disp-lista">
        ${
          disponibles.length === 0
            ? `<p style="font-size:0.78rem;color:var(--texto-muted);">Ninguno disponible sin choques ni límite semanal.</p>`
            : disponibles
                .map(
                  (d) => `<div class="disp-fila">
                    <span><strong>${esc(d.locutor.nombre)}</strong> (${esc(d.locutor.rol)})</span>
                    <span class="mono" style="color:var(--exito);">${d.cant}/${MAX_RELEVOS_SEMANA} sem · ${d.total} tot</span>
                  </div>`
                )
                .join("")
        }
      </div>
    </div>
    <div class="disp-col disp-no">
      <h4 style="font-size:0.78rem;color:var(--peligro);text-transform:uppercase;">Ocupados o al límite (${ocupados.length})</h4>
      <div class="disp-lista">
        ${
          ocupados.length === 0
            ? `<p style="font-size:0.78rem;color:var(--exito);">Todo el equipo disponible en esa franja.</p>`
            : ocupados
                .map(
                  (o) => `<div class="disp-fila">
                    <div>
                      <strong>${esc(o.locutor.nombre)}</strong>
                      <span class="disp-motivo">${esc(o.razon)}</span>
                    </div>
                  </div>`
                )
                .join("")
        }
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Gráficas nativas con Canvas 2D (sin librerías externas)
// ---------------------------------------------------------------------------
function dibujarGraficaBarras(canvasId, etiquetas, valores, colorBarra, sufijo = "") {
  const canvas = $(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (etiquetas.length === 0) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "13px Plus Jakarta Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Sin datos suficientes para graficar", W / 2, H / 2);
    return;
  }

  const padL = 36;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const areaW = W - padL - padR;
  const areaH = H - padT - padB;
  const maxVal = Math.max(1, ...valores);

  // Líneas guía
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = padT + (areaH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(W - padR, y);
    ctx.stroke();
  }

  const slot = areaW / etiquetas.length;
  const barW = Math.min(44, slot * 0.58);

  etiquetas.forEach((lbl, idx) => {
    const v = valores[idx];
    const barH = (v / maxVal) * areaH;
    const x = padL + idx * slot + (slot - barW) / 2;
    const y = padT + areaH - barH;

    ctx.fillStyle = colorBarra;
    ctx.fillRect(x, y, barW, Math.max(2, barH));

    ctx.fillStyle = temaActual === "claro" ? "#0F172A" : "#F1F5F9";
    ctx.font = "bold 11px JetBrains Mono, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${v}${sufijo}`, x + barW / 2, Math.max(12, y - 6));

    ctx.fillStyle = temaActual === "claro" ? "#475569" : "#CBD5E1";
    ctx.font = "11px Plus Jakarta Sans, sans-serif";
    const textoCorto = lbl.length > 11 ? lbl.slice(0, 10) + "…" : lbl;
    ctx.fillText(textoCorto, x + barW / 2, H - 12);
  });
}

function dibujarGraficas() {
  const mes = $("filtroMesResumen").value || mesLocal();
  const delMes = relevos.filter((r) => String(r.fecha || "").startsWith(mes));

  // Gráfica 1: Relevos por semana del mes
  const semanas = [0, 0, 0, 0, 0];
  delMes.forEach((r) => {
    const d = parseFechaLocal(r.fecha);
    if (!Number.isNaN(d.getTime())) {
      const idx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
      semanas[idx] += 1;
    }
  });
  dibujarGraficaBarras(
    "graficaSemanal",
    ["Sem 1", "Sem 2", "Sem 3", "Sem 4", "Sem 5"],
    semanas,
    "#3B82F6"
  );

  // Gráfica 2: Top presentadores con más horas cubiertas (global o mes)
  const horasMap = {};
  relevos
    .filter((r) => r.estado === "Cubierto" && r.relevo)
    .forEach((r) => {
      horasMap[r.relevo] = (horasMap[r.relevo] || 0) + duracionHoras(r.inicio, r.fin);
    });
  const top = Object.entries(horasMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  dibujarGraficaBarras(
    "graficaHorasPresentador",
    top.map((t) => t[0]),
    top.map((t) => Math.round(t[1] * 10) / 10),
    "#D4AF37",
    "h"
  );
}

// ---------------------------------------------------------------------------
// Monitor al aire, alertas, filtros y datalist
// ---------------------------------------------------------------------------
let monitorPausado = false;

function actualizarPanelAlAire() {
  const track = $("alAireTrack");
  const ahora = new Date();
  $("relojVivo").textContent = ahora.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (canales.length === 0) {
    track.innerHTML = `<div class="estado-vacio">Crea canales para ver el monitor en vivo.</div>`;
    return;
  }

  const minActual = ahora.getHours() * 60 + ahora.getMinutes();
  const diaHoy = ahora.getDay();

  const tarjetasHTML = canales.map((c) => {
    const programasHoy = programas
      .filter((p) => p.canal === c.nombre && p.dias.includes(diaHoy))
      .sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));

    const enVivo = programasHoy.find(
      (p) => minActual >= parseHora(p.inicio) && minActual < parseHora(p.fin)
    );
    const proximo = !enVivo
      ? programasHoy.find((p) => (parseHora(p.inicio) ?? 0) > minActual)
      : null;

    const prog = enVivo || proximo;

    if (!prog) {
      return `
        <div class="tarjeta-canal tarjeta-ruleta">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <div>
              <strong>${esc(c.nombre)}</strong>
              <div class="frecuencia">${esc(c.frecuencia || "Sin frecuencia")}</div>
            </div>
            <span class="mono" style="font-size:0.72rem;color:var(--texto-muted);white-space:nowrap;">FUERA DEL AIRE</span>
          </div>
          <p style="font-size:0.85rem;color:var(--texto-muted);">Sin emisiones programadas para el resto del día.</p>
        </div>`;
    }

    const titular = locutores.find(
      (l) => l.rol === "Titular" && (l.programasId || []).some((t) => t.id === prog.id)
    );
    const estadoBadge = enVivo
      ? `<span class="ficha-estado estado-sin-cubrir badge-vivo"><span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></span>EN VIVO</span>`
      : `<span class="ficha-estado badge-proximo">PRÓXIMO</span>`;

    return `
      <div class="tarjeta-canal tarjeta-ruleta ${enVivo ? "al-aire" : ""}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <div>
            <strong>${esc(c.nombre)}</strong>
            <div class="frecuencia">${esc(c.frecuencia || "Sin frecuencia")}</div>
          </div>
          ${estadoBadge}
        </div>
        <div>
          <h4>${esc(prog.nombre)}</h4>
          <p class="horario">${rangoLegible(prog.inicio, prog.fin)}</p>
          <p style="font-size:0.82rem;color:var(--texto-secundario);">Presenta: ${esc(titular?.nombre || "Sin asignar")}</p>
        </div>
      </div>`;
  });

  const repeticiones = Math.max(2, Math.ceil(8 / tarjetasHTML.length));
  const grupoHTML = Array.from({ length: repeticiones }, () => tarjetasHTML.join("")).join("");
  const duracionSeg = Math.max(20, tarjetasHTML.length * repeticiones * 4);

  track.innerHTML = `
    <div class="ruleta-track${monitorPausado ? " pausado" : ""}" style="animation-duration: ${duracionSeg}s;">
      <div class="ruleta-grupo">${grupoHTML}</div>
      <div class="ruleta-grupo" aria-hidden="true">${grupoHTML}</div>
    </div>`;
}

let cabinaTimer = null;

function renderizarModoCabina() {
  const ahora = new Date();
  const hoyStr = fechaLocal(ahora);
  const diaHoy = ahora.getDay();
  const minActual = ahora.getHours() * 60 + ahora.getMinutes();

  $("cabinaFecha").textContent = `${nombreDia(diaHoy)}, ${hoyStr}`;
  $("cabinaReloj").textContent = ahora.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const contCanales = $("cabinaCanales");
  if (canales.length === 0) {
    contCanales.innerHTML = `<div class="estado-vacio">No hay canales registrados.</div>`;
  } else {
    contCanales.innerHTML = canales
      .map((c) => {
        const progs = programas
          .filter((p) => p.canal === c.nombre && p.dias.includes(diaHoy))
          .sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));
        const enVivo = progs.find(
          (p) => minActual >= parseHora(p.inicio) && minActual < parseHora(p.fin)
        );
        const proximo = !enVivo
          ? progs.find((p) => (parseHora(p.inicio) ?? 0) > minActual)
          : null;
        const prog = enVivo || proximo;
        const titular = prog
          ? locutores.find(
              (l) => l.rol === "Titular" && (l.programasId || []).some((t) => t.id === prog.id)
            )
          : null;
        const relHoy = prog
          ? relevos.find((r) => r.programaId === prog.id && r.fecha === hoyStr)
          : null;

        return `
          <div class="tarjeta-canal ${enVivo ? "al-aire" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <div>
                <strong>${esc(c.nombre)}</strong>
                <div class="frecuencia">${esc(c.frecuencia || "Sin frecuencia")}</div>
              </div>
              ${
                enVivo
                  ? `<span class="ficha-estado estado-sin-cubrir badge-vivo"><span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></span>EN VIVO</span>`
                  : proximo
                  ? `<span class="ficha-estado badge-proximo">PRÓXIMO</span>`
                  : `<span class="mono" style="font-size:0.72rem;color:var(--texto-muted);">FUERA DEL AIRE</span>`
              }
            </div>
            ${
              prog
                ? `<div>
                    <h4 style="font-size:1.1rem;">${esc(prog.nombre)}</h4>
                    <p class="horario">${rangoLegible(prog.inicio, prog.fin)}</p>
                    <p style="font-size:0.84rem;color:var(--texto-secundario);">En cabina: <strong>${esc(
                      relHoy && relHoy.relevo
                        ? `${relHoy.relevo} (Relevo)`
                        : titular?.nombre || "Sin asignar"
                    )}</strong></p>
                  </div>`
                : `<p style="font-size:0.85rem;color:var(--texto-muted);">Sin más emisiones hoy.</p>`
            }
          </div>`;
      })
      .join("");
  }

  const contRel = $("cabinaRelevosHoy");
  const deHoy = relevos.filter((r) => r.fecha === hoyStr);
  if (deHoy.length === 0) {
    contRel.innerHTML = `<div class="tarjeta-canal"><p style="font-size:0.86rem;color:var(--texto-muted);">No hay relevos programados para hoy.</p></div>`;
  } else {
    contRel.innerHTML = deHoy
      .map(
        (r) => `
        <div class="tarjeta-canal">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <strong>${esc(r.programaNombre)}</strong>
            <span class="ficha-estado ${
              r.estado === "Cubierto"
                ? "estado-cubierto"
                : r.estado === "Pendiente"
                ? "estado-pendiente"
                : "estado-sin-cubrir"
            }">${esc(r.estado)}</span>
          </div>
          <p class="horario">${rangoLegible(r.inicio, r.fin)}</p>
          <p style="font-size:0.84rem;color:var(--texto-secundario);">Sale: <strong>${esc(
            r.titular
          )}</strong> · Cubre: <strong>${esc(r.relevo || "Sin asignar")}</strong></p>
        </div>`
      )
      .join("");
  }
}

function actualizarAlertaPendientes() {
  const hoy = fechaLocal();
  const manana = fechaLocal(new Date(Date.now() + 86400000));
  const todosPend = relevos.filter((r) => r.estado === "Pendiente");
  const urgentes = todosPend.filter((r) => r.fecha === hoy || r.fecha === manana);
  if (urgentes.length === 0) {
    $("alertaPendientes").classList.add("oculto");
    return;
  }
  $("alertaPendientes").classList.remove("oculto");
  $("alertaTexto").textContent = `Urgente (hoy o mañana): ${urgentes.length} relevo(s) sin cubrir (de ${todosPend.length} pendientes en total).`;
}

function obtenerAlertasPreventivas() {
  const ahora = new Date();
  const hoyStr = fechaLocal(ahora);
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();

  return relevos
    .filter((r) => {
      if (r.fecha !== hoyStr) return false;
      if (r.estado !== "Pendiente" && r.estado !== "Sin cubrir") return false;
      if (alertasPreventivasOcultas.has(r.id)) return false;
      const ini = parseHora(r.inicio);
      const fin = parseHora(r.fin);
      if (ini === null || fin === null) return false;
      const enVivo = ini <= ahoraMin && fin > ahoraMin;
      const enProximos30 = ini > ahoraMin && ini - ahoraMin <= 30;
      return enVivo || enProximos30;
    })
    .map((r) => {
      const ini = parseHora(r.inicio) ?? 0;
      const faltanMin = ini - ahoraMin;
      return { relevo: r, enVivo: faltanMin <= 0, faltanMin };
    })
    .sort((a, b) => a.faltanMin - b.faltanMin);
}

function actualizarAlertaPreventiva() {
  const banner = $("alertaPreventivaVivo");
  const textoEl = $("alertaPreventivaTexto");
  if (!banner || !textoEl) return;

  const activas = obtenerAlertasPreventivas();
  if (activas.length === 0) {
    banner.classList.add("oculto");
    return;
  }

  const top = activas[0];
  const r = top.relevo;
  const estadoTiempo = top.enVivo
    ? "EN VIVO AHORA"
    : `inicia en ${top.faltanMin} min`;
  const extra = activas.length > 1 ? ` (+${activas.length - 1} turno(s) más sin cubrir hoy)` : "";
  textoEl.textContent = `${r.programaNombre} (${r.canal}) ${estadoTiempo} · ${rangoLegible(
    r.inicio,
    r.fin
  )} · Falta: ${r.titular}${extra}.`;
  banner.classList.remove("oculto");

  const nuevas = activas.filter((a) => !alertasPreventivasSonadas.has(a.relevo.id));
  if (nuevas.length > 0) {
    nuevas.forEach((a) => alertasPreventivasSonadas.add(a.relevo.id));
    if (soundStateSafeCheck()) {
      reproducirAlertaSos();
    }
  }
}

function soundStateSafeCheck() {
  return typeof sonidoHabilitado === "boolean" ? sonidoHabilitado : true;
}

function poblarFiltros() {
  const valLoc = $("filtroLocutor").value;
  const valProg = $("filtroPrograma").value;
  const valProgLoc = $("filtroProgramaLocutor").value;

  const fLoc = $("filtroLocutor");
  fLoc.innerHTML = `<option value="">Todos</option>`;
  locutores.forEach((l) => {
    fLoc.innerHTML += `<option value="${esc(l.nombre.toLowerCase())}">${esc(l.nombre)}</option>`;
  });
  fLoc.value = valLoc;

  const fProg = $("filtroPrograma");
  fProg.innerHTML = `<option value="">Todos</option>`;
  programas.forEach((p) => {
    fProg.innerHTML += `<option value="${esc(p.nombre)}">${esc(p.nombre)}</option>`;
  });
  fProg.value = valProg;

  const fProgLoc = $("filtroProgramaLocutor");
  fProgLoc.innerHTML = `<option value="">Todos</option><option value="sin-turnos">Sin turnos asignados</option>`;
  programas.forEach((p) => {
    fProgLoc.innerHTML += `<option value="${p.id}">${esc(p.nombre)}</option>`;
  });
  fProgLoc.value = valProgLoc;
}

function sincronizarSelectRapido(selectId, valorTexto) {
  const sel = $(selectId);
  if (!sel) return;
  const norm = String(valorTexto || "").trim().toLowerCase();
  const match = locutores.find((l) => l.nombre.trim().toLowerCase() === norm);
  sel.value = match ? match.nombre : "";
}

function obtenerPersonasConRelevoEnFecha(fecha, ignorarId = null) {
  // FIX #2: Usar comparación estricta de fecha "HOY"
  // Solo incluimos registros cuya fecha coincide exactamente con HOY (YYYY-MM exacto)
  // Nunca mostramos "Relevo hoy" para fechas pasadas ni futuras distintas
  const fechaObjetivo = esHoy(fecha) ? HOY : fecha;

  const mapa = new Map();
  if (!fecha) return mapa;
  const idNum = ignorarId ? Number(ignorarId) : null;
  relevos.forEach((r) => {
    // Solo contar si la fecha coincide exactamente (match string a string)
    // Esto evita mostrar "Relevo hoy" para fechas distintas
    if (r.fecha === fechaObjetivo && (!idNum || r.id !== idNum)) {
      if (r.titular) {
        const k = r.titular.trim().toLowerCase();
        const prev = mapa.get(k);
        if (!prev) {
          mapa.set(k, `Falta en ${r.programaNombre}`);
        } else {
          mapa.set(k, `${prev} · Falta en ${r.programaNombre}`);
        }
      }
      if (r.relevo) {
        const k = r.relevo.trim().toLowerCase();
        const prev = mapa.get(k);
        if (!prev) {
          mapa.set(k, `Cubre en ${r.programaNombre}`);
        } else {
          mapa.set(k, `${prev} · Cubre en ${r.programaNombre}`);
        }
      }
    }
  });
  return mapa;
}

function obtenerLocutoresConTurnos() {
  const conProg = locutores.filter((l) => (l.programasId || []).length > 0);
  return conProg.length > 0 ? conProg : locutores;
}

function actualizarSelectsLocutoresModalRelevo() {
  const fecha = $("fechaRelevo") ? $("fechaRelevo").value : fechaLocal();
  const editId = $("relevoEditId") ? $("relevoEditId").value : "";
  const canalSel = $("canalRelevo") ? $("canalRelevo").value : "";
  const progIdSel = $("programaRelevo") ? $("programaRelevo").value : "";
  const conRelevoMap = obtenerPersonasConRelevoEnFecha(fecha, editId);
  const baseTitulares = obtenerLocutoresConTurnos();
  const countTitConRelevo = baseTitulares.filter((l) =>
    conRelevoMap.has(l.nombre.trim().toLowerCase())
  ).length;

  if ($("badgeCountConRelevoTit")) $("badgeCountConRelevoTit").textContent = `(${countTitConRelevo})`;

  // Actualizar estado visual de las pills
  const syncPills = (grupoId, modoActual) => {
    const grp = $(grupoId);
    if (!grp) return;
    grp.querySelectorAll(".pill-filtro").forEach((btn) => {
      btn.classList.toggle("activo", btn.getAttribute("data-modo") === modoActual);
    });
  };
  syncPills("grupoFiltroTitularModo", filtroTitularModo);

  // Filtrar titulares para selectTitularRapido (solo locutores con turnos asignados)
  let listaTit = [...baseTitulares];
  if (progIdSel) {
    const pIdNum = Number(progIdSel);
    const deProg = listaTit.filter((l) => (l.programasId || []).some((t) => t.id === pIdNum));
    if (deProg.length > 0) listaTit = deProg;
  } else if (canalSel) {
    const idsCanal = new Set(programas.filter((p) => p.canal === canalSel).map((p) => p.id));
    const deCanal = listaTit.filter((l) => (l.programasId || []).some((t) => idsCanal.has(t.id)));
    if (deCanal.length > 0) listaTit = deCanal;
  }

  if (filtroTitularModo === "con_relevo") {
    listaTit = listaTit.filter((l) => conRelevoMap.has(l.nombre.trim().toLowerCase()));
  } else if (filtroTitularModo === "sin_relevo") {
    listaTit = listaTit.filter((l) => !conRelevoMap.has(l.nombre.trim().toLowerCase()));
  }

  const selTit = $("selectTitularRapido");
  if (selTit) {
    const placeholderTit =
      filtroTitularModo === "con_relevo"
        ? listaTit.length === 0
          ? "Ningún locutor con turno tiene relevo ese día..."
          : `Elegir entre los ${listaTit.length} con relevo...`
        : "Elegir de la plantilla con turnos...";
    selTit.innerHTML =
      `<option value="">${placeholderTit}</option>` +
      listaTit
        .map((l) => {
          const tiene = conRelevoMap.has(l.nombre.trim().toLowerCase());
          return `<option value="${esc(l.nombre)}" class="${tiene ? "opcion-con-relevo-rojo" : ""}" ${
            tiene ? 'style="color:#f87171;font-weight:700;"' : ""
          }>${tiene ? "🔴 " : ""}${esc(l.nombre)} (${esc(l.rol)})${
            tiene ? " — YA TIENE RELEVO ESE DÍA" : ""
          }</option>`;
        })
        .join("");
    if ($("titular")) sincronizarSelectRapido("selectTitularRapido", $("titular").value);
  }

  // Alerta roja debajo del input titular
  const alertaTit = $("alertaTitularConRelevo");
  const titVal = $("titular") ? $("titular").value.trim() : "";
  const detTit = titVal ? conRelevoMap.get(titVal.toLowerCase()) : null;
  if ($("titular")) $("titular").classList.toggle("input-borde-rojo", Boolean(detTit));
  if (alertaTit) {
    if (detTit) {
      alertaTit.innerHTML = `<span>🔴</span> <span><strong>${esc(titVal)}</strong> ya tiene relevo registrado el ${esc(fecha)} (${esc(detTit)}).</span>`;
      alertaTit.classList.remove("oculto");
    } else {
      alertaTit.classList.add("oculto");
      alertaTit.innerHTML = "";
    }
  }
}

function actualizarDatalistLocutores() {
  if ($("lista-titulares")) {
    $("lista-titulares").innerHTML = obtenerLocutoresConTurnos()
      .map((l) => `<option value="${esc(l.nombre)}"></option>`)
      .join("");
  }
  $("lista-locutores").innerHTML = locutores
    .map((l) => `<option value="${esc(l.nombre)}"></option>`)
    .join("");

  const opcionesRapidas =
    `<option value="">Elegir de la plantilla...</option>` +
    locutores
      .map((l) => `<option value="${esc(l.nombre)}">${esc(l.nombre)} (${esc(l.rol)})</option>`)
      .join("");

  const selCub = $("selectCubrirManualRapido");
  if (selCub) {
    selCub.innerHTML = opcionesRapidas;
    if ($("inputCubrirManual")) sincronizarSelectRapido("selectCubrirManualRapido", $("inputCubrirManual").value);
  }
  actualizarSelectsLocutoresModalRelevo();
}

function verificarBanner() {
  const vacio =
    canales.length === 0 &&
    programas.length === 0 &&
    locutores.length === 0 &&
    relevos.length === 0;
  $("bannerBienvenida").classList.toggle("oculto", !vacio);
}

// ---------------------------------------------------------------------------
// Acciones sobre Relevos (Registrar, Editar, Cubrir, Sin cubrir, Eliminar)
// ---------------------------------------------------------------------------
function poblarSelectCanalesRelevo(seleccionado = "") {
  const sel = $("canalRelevo");
  if (!sel) return;
  const titular = $("titular") ? $("titular").value.trim().toLowerCase() : "";
  const titularObj = titular ? locutores.find((l) => l.nombre.trim().toLowerCase() === titular) : null;

  let nombres = [];
  if (titularObj && (titularObj.programasId || []).length > 0) {
    const canalesTitular = new Set();
    titularObj.programasId.forEach((t) => {
      const p = programas.find((x) => x.id === t.id);
      if (p && p.canal) canalesTitular.add(p.canal);
    });
    nombres = Array.from(canalesTitular);
  }

  const esDeTitular = Boolean(titularObj && nombres.length > 0);

  // Si no hay titular o no tiene canales asignados, mostrar todos los canales de la emisora
  if (nombres.length === 0) {
    const vistos = new Set();
    canales.forEach((c) => {
      if (c.nombre && !vistos.has(c.nombre)) {
        vistos.add(c.nombre);
        nombres.push(c.nombre);
      }
    });
    programas.forEach((p) => {
      if (p.canal && !vistos.has(p.canal)) {
        vistos.add(p.canal);
        nombres.push(p.canal);
      }
    });
  }

  let defaultText = "Todos los canales...";
  if (esDeTitular) {
    defaultText = nombres.length === 1
      ? `${nombres[0]} (Asignado)`
      : `Todos sus canales (${nombres.length})...`;
    if (nombres.length === 1 && !seleccionado) {
      seleccionado = nombres[0];
    }
  }

  sel.innerHTML = `<option value="">${defaultText}</option>`;
  nombres.forEach((nombre) => {
    const opt = document.createElement("option");
    opt.value = nombre;
    opt.textContent = nombre;
    if (nombre === seleccionado) opt.selected = true;
    sel.appendChild(opt);
  });
  if (seleccionado) sel.value = seleccionado;
}

function obtenerProgramasConRelevoEnFecha(fecha, ignorarId = null) {
  if (!fecha) return new Set();
  const idNum = ignorarId ? Number(ignorarId) : null;
  const setIds = new Set();
  relevos.forEach((r) => {
    if (r.fecha === fecha && (!idNum || r.id !== idNum)) {
      setIds.add(r.programaId);
    }
  });
  return setIds;
}

function poblarSelectProgramasRelevo(seleccionadoId = "", canalFiltro = "") {
  const sel = $("programaRelevo");
  if (!sel) return;
  const fecha = $("fechaRelevo") ? $("fechaRelevo").value : "";
  const editId = $("relevoEditId") ? $("relevoEditId").value : "";
  const ocultarYaRelevados = $("checkOcultarRelevados") ? $("checkOcultarRelevados").checked : true;
  const progConRelevo = obtenerProgramasConRelevoEnFecha(fecha, editId);

  const titular = $("titular") ? $("titular").value.trim().toLowerCase() : "";
  const titularObj = titular ? locutores.find((l) => l.nombre.trim().toLowerCase() === titular) : null;

  let lista = programas;

  // Si hay titular seleccionado, SOLO mostrar los programas a los que está asignado!
  if (titularObj && (titularObj.programasId || []).length > 0) {
    const idsTitular = new Set(titularObj.programasId.map((t) => t.id));
    lista = lista.filter((p) => idsTitular.has(p.id));
  }

  if (canalFiltro) {
    lista = lista.filter((p) => p.canal === canalFiltro);
  }

  if (ocultarYaRelevados && fecha) {
    // Excluir programas que ya tienen relevo en esta fecha para evitar confusiones
    lista = lista.filter((p) => !progConRelevo.has(p.id) || String(p.id) === String(seleccionadoId));
  }

  lista = [...lista].sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));

  if (lista.length === 0) {
    sel.innerHTML = `<option value="">Sin programas asignados en esta fecha</option>`;
  } else {
    sel.innerHTML = `<option value="">Selecciona un programa...</option>`;
    lista.forEach((p) => {
      const yaTiene = progConRelevo.has(p.id) && String(p.id) !== String(seleccionadoId);
      const opt = document.createElement("option");
      opt.value = String(p.id);
      opt.textContent = yaTiene ? `${p.nombre} (${p.canal}) — ⚠️ Ya tiene relevo` : `${p.nombre} (${p.canal})`;
      if (yaTiene) opt.disabled = true;
      if (String(p.id) === String(seleccionadoId)) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  const badgeOcultos = $("badgeProgramasOcultos");
  if (badgeOcultos) {
    if (progConRelevo.size > 0 && ocultarYaRelevados && !titularObj) {
      badgeOcultos.textContent = `🛡️ ${progConRelevo.size} ya relevados ocultos`;
      badgeOcultos.classList.remove("oculto");
    } else {
      badgeOcultos.classList.add("oculto");
    }
  }
}

function getTurnosTitularEnDia(nombre, diaNum) {
  const clean = (nombre || "").trim().toLowerCase();
  if (!clean) return [];
  const loc = locutores.find((l) => l.nombre.trim().toLowerCase() === clean);
  if (!loc) return [];
  return (loc.programasId || [])
    .map((turno) => {
      const prog = programas.find((p) => p.id === turno.id);
      return prog ? { turno, prog } : null;
    })
    .filter((x) => {
      if (!x) return false;
      const dias = x.turno.dias && x.turno.dias.length > 0 ? x.turno.dias : x.prog.dias;
      return dias.includes(diaNum);
    })
    .sort(
      (a, b) =>
        (parseHora(a.turno.inicio || a.prog.inicio) ?? 0) -
        (parseHora(b.turno.inicio || b.prog.inicio) ?? 0)
    );
}

let mostrarEditarProgramaHoraModal = false;
let forzarProgramaManualModal = false;
let estadoEdicionModal = "Pendiente";
let relevoEdicionModal = "";

function coincidirProgramaPorHorasModal(inicioStr, finStr, candidatos) {
  const iniA = parseHora(inicioStr);
  const finA = parseHora(finStr);
  if (iniA === null || finA === null || finA <= iniA || !candidatos || candidatos.length === 0) {
    return null;
  }
  let mejor = null;
  for (const item of candidatos) {
    const iniB = parseHora((item.turno && item.turno.inicio) || item.prog.inicio);
    const finB = parseHora((item.turno && item.turno.fin) || item.prog.fin);
    if (iniB === null || finB === null) continue;
    const solape = Math.min(finA, finB) - Math.max(iniA, iniB);
    if (solape > 0 && (!mejor || solape > mejor.solape)) {
      mejor = { turno: item.turno, prog: item.prog, solape };
    }
  }
  return mejor ? { turno: mejor.turno, prog: mejor.prog } : null;
}

function buscarTitularPrincipalDePrograma(progId, diaNum) {
  return (
    locutores.find(
      (l) =>
        l.rol === "Titular" &&
        (l.programasId || []).some((t) => t.id === progId && (t.dias || []).includes(diaNum))
    ) ||
    locutores.find(
      (l) => l.rol === "Titular" && (l.programasId || []).some((t) => t.id === progId)
    ) ||
    locutores.find((l) => (l.programasId || []).some((t) => t.id === progId)) ||
    null
  );
}

window.seleccionarTurnoTitularForm = (progId, inicio, fin) => {
  const p = programas.find((x) => x.id === Number(progId));
  if (!p) return;
  poblarSelectCanalesRelevo(p.canal);
  $("canalRelevo").value = p.canal;
  poblarSelectProgramasRelevo(String(p.id), p.canal);
  $("programaRelevo").value = String(p.id);
  $("relevoInicio").value = inicio || p.inicio;
  $("relevoFin").value = fin || p.fin;
  actualizarDiaYCoincidenciasModalRelevo();
};

window.irProximoDiaConTurnoModal = (fechaDestino, progId, inicio, fin) => {
  if ($("fechaRelevo")) $("fechaRelevo").value = fechaDestino;
  if ($("fechaFinRelevo") && $("fechaFinRelevo").value < fechaDestino) {
    $("fechaFinRelevo").value = fechaDestino;
  }
  forzarProgramaManualModal = false;
  window.seleccionarTurnoTitularForm(progId, inicio, fin);
};

window.activarProgramaManualModal = () => {
  forzarProgramaManualModal = true;
  mostrarEditarProgramaHoraModal = true;
  poblarSelectCanalesRelevo($("canalRelevo") ? $("canalRelevo").value : "");
  poblarSelectProgramasRelevo($("programaRelevo") ? $("programaRelevo").value : "", $("canalRelevo") ? $("canalRelevo").value : "");
  actualizarDiaYCoincidenciasModalRelevo();
};

function actualizarDiaYCoincidenciasModalRelevo() {
  const fecha = $("fechaRelevo").value;
  const d = parseFechaLocal(fecha);
  const dia = Number.isNaN(d.getTime()) ? new Date().getDay() : d.getDay();
  $("diaRelevoTexto").textContent = nombreDia(dia);
  const esAnterior = Boolean(fecha && fecha < fechaLocal());
  $("avisoFechaAnterior").classList.toggle("oculto", !esAnterior);

  const hoyStr = fechaLocal();
  const mananaStr = fechaLocal(new Date(Date.now() + 86400000));
  const pasadoStr = fechaLocal(new Date(Date.now() + 172800000));
  if ($("btnFechaHoy")) $("btnFechaHoy").classList.toggle("activo", fecha === hoyStr);
  if ($("btnFechaManana")) $("btnFechaManana").classList.toggle("activo", fecha === mananaStr);
  if ($("btnFechaPasado")) $("btnFechaPasado").classList.toggle("activo", fecha === pasadoStr);

  const motActual = $("motivoTipo") ? $("motivoTipo").value : "";
  document.querySelectorAll(".btn-motivo-rapido").forEach((btn) => {
    btn.classList.toggle("activo", btn.getAttribute("data-motivo") === motActual);
  });

  const canalSel = $("canalRelevo") ? $("canalRelevo").value : "";
  const progIdSel = $("programaRelevo").value;
  const prog = programas.find((p) => String(p.id) === progIdSel);
  const editId = $("relevoEditId") ? $("relevoEditId").value : "";
  const progConRelevoHoy = obtenerProgramasConRelevoEnFecha(fecha, editId);

  if ($("avisoEdicionCubierto") && $("avisoEdicionCubiertoNombre")) {
    const mostrarCub = Boolean(editId && estadoEdicionModal === "Cubierto" && relevoEdicionModal);
    $("avisoEdicionCubierto").classList.toggle("oculto", !mostrarCub);
    if (mostrarCub) $("avisoEdicionCubiertoNombre").textContent = relevoEdicionModal;
  }
  if ($("textoBtnGuardarRelevo")) {
    $("textoBtnGuardarRelevo").textContent = editId ? "Guardar Cambios" : "Registrar Ausencia";
  }

  const fechaFinEl = $("fechaFinRelevo");
  fechaFinEl.min = fecha || "";
  if (fecha && (!fechaFinEl.value || fechaFinEl.value < fecha)) {
    fechaFinEl.value = fecha;
  }
  const multi = $("checkMultiDiaRelevo").checked && !$("relevoEditId").value;
  $("wrapMultiDiaRelevo").classList.toggle("oculto", !multi);
  if (multi) {
    const fFin = fechaFinEl.value;
    if (!fecha || !fFin || fFin < fecha) {
      $("previewMultiDia").textContent = "La fecha de fin debe ser igual o posterior a la inicial.";
    } else if (prog) {
      const listaF = generarFechasEnRango(fecha, fFin, prog.dias);
      $("previewMultiDia").textContent = `Se crearán ${listaF.length} registro(s) según los días de emisión del programa.`;
    } else {
      $("previewMultiDia").textContent = `Rango seleccionado: desde ${fecha} hasta ${fFin}.`;
    }
  }

  const titular = $("titular").value.trim();
  const titularMatch = titular
    ? locutores.find((l) => l.nombre.trim().toLowerCase() === titular.toLowerCase()) || null
    : null;
  const turnosTitularHoy = titularMatch ? getTurnosTitularEnDia(titularMatch.nombre, dia) : [];
  const programasAsignadosTitular = titularMatch
    ? (titularMatch.programasId || [])
        .map((t) => {
          const p = programas.find((x) => x.id === t.id);
          return p ? { turno: t, prog: p } : null;
        })
        .filter(Boolean)
    : [];

  const titularSinTurnosSistema = Boolean(
    titularMatch && !editId && !prog && !forzarProgramaManualModal && programasAsignadosTitular.length === 0
  );
  const titularSinTurnosEnDia = Boolean(
    titularMatch &&
      !editId &&
      !prog &&
      !forzarProgramaManualModal &&
      programasAsignadosTitular.length > 0 &&
      turnosTitularHoy.length === 0
  );
  const ocultarPasosPorSinTurnos = titularSinTurnosSistema || titularSinTurnosEnDia;

  if ($("wrapHorasAusenciaRelevo")) {
    $("wrapHorasAusenciaRelevo").classList.toggle("oculto", titularSinTurnosSistema);
  }

  const avisoSinTurnosEl = $("avisoTitularSinTurnos");
  if (avisoSinTurnosEl) {
    if (titularSinTurnosSistema && titularMatch) {
      avisoSinTurnosEl.className = "aviso-sin-turnos";
      avisoSinTurnosEl.innerHTML = `
        <p style="margin:0;">ℹ️ <strong>${esc(titularMatch.nombre)}</strong> (${esc(
          titularMatch.rol
        )}) no tiene programas ni canales programados en la emisora, por lo que <strong>no necesita relevo</strong>. Si quieres que cubra un turno pendiente, haz clic en <strong>Cubrir</strong> sobre ese turno.</p>
        <div class="aviso-sin-turnos-acciones">
          <button type="button" class="btn-outline-gris" style="font-size:0.74rem;padding:0.4rem 0.7rem;" onclick="activarProgramaManualModal()">✍️ Elegir canal y programa manualmente</button>
        </div>`;
    } else if (titularSinTurnosEnDia && titularMatch) {
      const baseStart = Number.isNaN(d.getTime()) ? new Date() : d;
      const proximos = [];
      for (let offset = 1; offset <= 14 && proximos.length < 3; offset++) {
        const cand = new Date(baseStart.getTime() + offset * 86400000);
        const dNum = cand.getDay();
        const fStr = fechaLocal(cand);
        for (const item of programasAsignadosTitular) {
          const dias = item.turno.dias && item.turno.dias.length > 0 ? item.turno.dias : item.prog.dias;
          if (dias.includes(dNum) && !proximos.some((x) => x.prog.id === item.prog.id)) {
            proximos.push({ fecha: fStr, diaNum: dNum, prog: item.prog, turno: item.turno });
          }
        }
      }
      avisoSinTurnosEl.className = "aviso-sin-turnos aviso-sin-turnos-dia";
      avisoSinTurnosEl.innerHTML = `
        <p style="margin:0;">ℹ️ <strong>${esc(titularMatch.nombre)}</strong> no tiene turnos programados los <strong>${esc(
          nombreDia(dia)
        )}</strong>.</p>
        <div class="aviso-sin-turnos-acciones">
          ${proximos
            .map((item) => {
              const hIni = item.turno.inicio || item.prog.inicio;
              const hFin = item.turno.fin || item.prog.fin;
              return `<button type="button" class="btn-accion-ir-dia" onclick="irProximoDiaConTurnoModal('${esc(
                item.fecha
              )}', ${item.prog.id}, '${esc(hIni)}', '${esc(hFin)}')">📅 Ir al ${esc(
                nombreDia(item.diaNum)
              )} ${esc(item.fecha)} (${esc(item.prog.canal)} · ${esc(rangoLegible(hIni, hFin))})</button>`;
            })
            .join("")}
          <button type="button" class="btn-outline-gris" style="font-size:0.74rem;padding:0.4rem 0.7rem;" onclick="activarProgramaManualModal()">✍️ Elegir otro programa manualmente</button>
        </div>`;
    } else {
      avisoSinTurnosEl.classList.add("oculto");
      avisoSinTurnosEl.innerHTML = "";
    }
  }

  if ($("panelComplementosRelevo")) $("panelComplementosRelevo").classList.toggle("oculto", ocultarPasosPorSinTurnos);
  if ($("wrapBtnGuardarRelevo")) $("wrapBtnGuardarRelevo").classList.toggle("oculto", ocultarPasosPorSinTurnos);

  // Alerta si el canal/programa y el locutor no coinciden
  const panelAviso = $("avisoIncompatibilidadRelevo");
  let motivoIncomp = "";
  if (titularMatch && !ocultarPasosPorSinTurnos) {
    if (prog) {
      const turnoProg = (titularMatch.programasId || []).find((t) => t.id === prog.id);
      if (!turnoProg) {
        motivoIncomp = `${titularMatch.nombre} no está asignado a "${prog.nombre}" (${prog.canal}).`;
      } else {
        const diasTurno = turnoProg.dias && turnoProg.dias.length > 0 ? turnoProg.dias : prog.dias;
        if (!diasTurno.includes(dia)) {
          motivoIncomp = `${titularMatch.nombre} no tiene turno en "${prog.nombre}" los ${nombreDia(dia)}.`;
        }
      }
    } else if (canalSel) {
      const tieneEnCanalHoy = turnosTitularHoy.some((x) => x.prog.canal === canalSel);
      if (!tieneEnCanalHoy) {
        motivoIncomp = `${titularMatch.nombre} no tiene programas asignados en ${canalSel} los ${nombreDia(dia)}.`;
      }
    }
  }

  if (panelAviso) {
    if (!motivoIncomp) {
      panelAviso.classList.add("oculto");
      panelAviso.innerHTML = "";
    } else {
      const botonesCambio =
        turnosTitularHoy.length > 0
          ? `<div class="chips-wrap">${turnosTitularHoy
              .map(({ prog: p, turno: t }) => {
                const hIni = t.inicio || p.inicio;
                const hFin = t.fin || p.fin;
                return `<button type="button" class="chip-seleccion chip-seleccion-amber" onclick="seleccionarTurnoTitularForm(${p.id}, '${esc(
                  hIni
                )}', '${esc(hFin)}')">Cambiar a su programa: ${esc(p.nombre)} (${esc(p.canal)})</button>`;
              })
              .join("")}</div>`
          : "";
      panelAviso.classList.remove("oculto");
      panelAviso.innerHTML = `<p>⚠️ ${esc(motivoIncomp)}</p>${botonesCambio}`;
    }
  }

  // Resultado automático inmediato: Canal, Programa y Horario oficial + selector manual opcional
  const iniActual = $("relevoInicio") ? $("relevoInicio").value : "";
  const finActual = $("relevoFin") ? $("relevoFin").value : "";
  const mostrarResumenAuto = Boolean(!ocultarPasosPorSinTurnos && prog && !motivoIncomp);

  if ($("resumenTurnoAuto")) {
    $("resumenTurnoAuto").classList.toggle("oculto", !mostrarResumenAuto);
    if (mostrarResumenAuto && prog) {
      if ($("resumenTurnoAutoTitulo")) {
        $("resumenTurnoAutoTitulo").innerHTML = `Canal: <span style="color:var(--acento);">${esc(prog.canal)}</span> · ${esc(prog.nombre)}`;
      }
      if ($("resumenTurnoAutoHora")) {
        const extraAus =
          iniActual && finActual && (iniActual !== prog.inicio || finActual !== prog.fin)
            ? ` · Ausencia: ${rangoLegible(iniActual, finActual)}`
            : "";
        $("resumenTurnoAutoHora").textContent = `⏰ Horario del programa: ${rangoLegible(prog.inicio, prog.fin)}${extraAus}`;
      }
      if ($("btnCambiarHorarioRelevo")) {
        $("btnCambiarHorarioRelevo").textContent = mostrarEditarProgramaHoraModal
          ? "Ocultar lista"
          : "Cambiar canal / programa";
      }
      if ($("chipsTurnosTitularHoy")) {
        if (turnosTitularHoy.length > 1) {
          $("chipsTurnosTitularHoy").classList.remove("oculto");
          $("chipsTurnosTitularHoy").innerHTML = `
            <p style="font-size:0.72rem;font-weight:600;color:#bae6fd;margin:0 0 0.35rem 0;">
              ${esc(titularMatch.nombre)} tiene ${turnosTitularHoy.length} turnos hoy — toca uno si quieres cambiar:
            </p>
            <div class="chips-wrap">
              ${turnosTitularHoy
                .map(({ prog: p, turno: t }) => {
                  const activo = String(p.id) === progIdSel;
                  const yaTiene = progConRelevoHoy.has(p.id) && !activo;
                  const hIni = t.inicio || p.inicio;
                  const hFin = t.fin || p.fin;
                  return `<button type="button" class="chip-seleccion ${activo ? "activo" : ""}" ${
                    yaTiene ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ""
                  } onclick="seleccionarTurnoTitularForm(${p.id}, '${esc(hIni)}', '${esc(hFin)}')">${esc(
                    p.canal
                  )} · ${esc(p.nombre)} (${esc(rangoLegible(hIni, hFin))})</button>`;
                })
                .join("")}
            </div>`;
        } else {
          $("chipsTurnosTitularHoy").classList.add("oculto");
          $("chipsTurnosTitularHoy").innerHTML = "";
        }
      }
    }
  }

  if ($("camposCanalProgramaManual")) {
    const mostrarManual = Boolean(
      !ocultarPasosPorSinTurnos && (!prog || mostrarEditarProgramaHoraModal || Boolean(motivoIncomp))
    );
    $("camposCanalProgramaManual").classList.toggle("oculto", !mostrarManual);
  }

  // Actualizar listas de locutores en rojo/filtro
  actualizarSelectsLocutoresModalRelevo();
}

function setChecklistModal(checklist) {
  const obj = checklist || crearChecklistVacio();
  if ($("chkMicrofonos")) $("chkMicrofonos").checked = Boolean(obj.microfonos);
  if ($("chkConsola")) $("chkConsola").checked = Boolean(obj.consola);
  if ($("chkPautas")) $("chkPautas").checked = Boolean(obj.pautas);
  if ($("chkMusica")) $("chkMusica").checked = Boolean(obj.musica);
  // Actualizar contador visual al establecer los valores del checklist
  const contador = $("checklist-contador-modal");
  if (contador) {
    const { listos, total } = contarChecklistListos(obj);
    contador.textContent = `${listos}/${total} listos`;
    if (contador.parentElement) {
      const parent = contador.parentElement;
      parent.style.background = listos === 4 ? "rgba(34, 197, 94, 0.15)" : "rgba(245, 158, 11, 0.08)";
      parent.style.borderRadius = "8px";
    }
  }
}

// Añadido: Inicializar listeners de checklist en el modal para actualizar contador en tiempo real
function inicializarChecklistModal() {
  const chkMicrofonos = $("chkMicrofonos");
  const chkConsola = $("chkConsola");
  const chkPautas = $("chkPautas");
  const chkMusica = $("chkMusica");
  const checkboxes = [chkMicrofonos, chkConsola, chkPautas, chkMusica].filter(Boolean);

  const actualizarContadorChecklistModal = () => {
    const chk = leerChecklistModal();
    const { listos, total } = contarChecklistListos(chk);
    const contador = $("checklist-contador-modal");
    if (contador) {
      contador.textContent = `${listos}/${total} listos`;
      if (contador.parentElement) {
        const parent = contador.parentElement;
        parent.style.background = listos === 4 ? "rgba(34, 197, 94, 0.15)" : "rgba(245, 158, 11, 0.08)";
      }
    }
  };

  checkboxes.forEach((chk) => {
    chk.addEventListener("change", function () {
      // Actualizar contador visual
      actualizarContadorChecklistModal();
    });
  });
}

function leerChecklistModal() {
  return {
    microfonos: Boolean($("chkMicrofonos")?.checked),
    consola: Boolean($("chkConsola")?.checked),
    pautas: Boolean($("chkPautas")?.checked),
    musica: Boolean($("chkMusica")?.checked),
  };
}

function abrirModalRelevoNuevo() {
  $("relevoEditId").value = "";
  $("tituloModalRelevo").textContent = "Anotar Ausencia / Relevo";
  $("formularioRelevo").reset();
  setChecklistModal(crearChecklistVacio());
  descartarGrabacionVoz();
  const hoyStr = fechaLocal();
  $("fechaRelevo").value = hoyStr;
  $("checkMultiDiaRelevo").checked = false;
  $("fechaFinRelevo").value = hoyStr;
  $("boxMultiDiaRelevo").classList.remove("oculto");
  estadoEdicionModal = "Pendiente";
  relevoEdicionModal = "";
  $("motivoTipo").value = "Enfermedad";
  $("campoMotivoOtro").classList.add("oculto");
  $("errorFormRelevo").classList.add("oculto");

  poblarSelectCanalesRelevo("");
  poblarSelectProgramasRelevo("", "");
  $("relevoInicio").value = "";
  $("relevoFin").value = "";
  $("titular").value = "";
  filtroTitularModo = "todos";
  mostrarEditarProgramaHoraModal = false;
  forzarProgramaManualModal = false;
  sincronizarSelectRapido("selectTitularRapido", "");
  actualizarDiaYCoincidenciasModalRelevo();
  $("modalRelevo").classList.remove("oculto");
  sincronizarScrollModal();
}

window.editarRelevo = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  $("relevoEditId").value = String(r.id);
  $("tituloModalRelevo").textContent = "Editar Ausencia / Relevo";
  $("fechaRelevo").value = r.fecha;
  $("checkMultiDiaRelevo").checked = false;
  $("boxMultiDiaRelevo").classList.add("oculto");
  poblarSelectCanalesRelevo(r.canal || "");
  poblarSelectProgramasRelevo(r.programaId, r.canal || "");
  $("relevoInicio").value = r.inicio;
  $("relevoFin").value = r.fin;
  $("titular").value = r.titular;
  estadoEdicionModal = r.estado || "Pendiente";
  relevoEdicionModal = r.relevo || "";
  $("observacionesRelevo").value = r.observaciones || "";
  setChecklistModal(r.checklist || crearChecklistVacio());

  if (r.audioNota) {
    audioNotaActual = r.audioNota;
    audioDuracionActual = r.audioDuracion || 0;
    actualizarPreviewVoz();
  } else {
    descartarGrabacionVoz();
  }

  const opcionesEstandar = ["Enfermedad", "Cita médica", "Permiso", "Calamidad"];
  if (opcionesEstandar.includes(r.motivo)) {
    $("motivoTipo").value = r.motivo;
    $("campoMotivoOtro").classList.add("oculto");
    $("motivoOtro").value = "";
  } else {
    $("motivoTipo").value = "Otro";
    $("campoMotivoOtro").classList.remove("oculto");
    $("motivoOtro").value = r.motivo || "";
  }

  $("errorFormRelevo").classList.add("oculto");
  filtroTitularModo = "todos";
  mostrarEditarProgramaHoraModal = false;
  forzarProgramaManualModal = false;
  sincronizarSelectRapido("selectTitularRapido", $("titular").value);
  actualizarDiaYCoincidenciasModalRelevo();
  $("modalRelevo").classList.remove("oculto");
  sincronizarScrollModal();
};

window.duplicarRelevo = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  const base = parseFechaLocal(r.fecha);
  const sig = Number.isNaN(base.getTime()) ? new Date() : new Date(base.getTime() + 86400000);
  const nuevaFecha = fechaLocal(sig);

  $("relevoEditId").value = "";
  $("tituloModalRelevo").textContent = "Duplicar Ausencia / Relevo";
  $("fechaRelevo").value = nuevaFecha;
  $("checkMultiDiaRelevo").checked = false;
  $("fechaFinRelevo").value = nuevaFecha;
  $("boxMultiDiaRelevo").classList.remove("oculto");
  poblarSelectCanalesRelevo(r.canal || "");
  poblarSelectProgramasRelevo(r.programaId, r.canal || "");
  setChecklistModal(crearChecklistVacio());

  if (r.audioNota) {
    audioNotaActual = r.audioNota;
    audioDuracionActual = r.audioDuracion || 0;
    actualizarPreviewVoz();
  } else {
    descartarGrabacionVoz();
  }
  $("relevoInicio").value = r.inicio;
  $("relevoFin").value = r.fin;
  $("titular").value = r.titular;
  estadoEdicionModal = "Pendiente";
  relevoEdicionModal = "";
  $("observacionesRelevo").value = r.observaciones || "";

  const opcionesEstandar = ["Enfermedad", "Cita médica", "Permiso", "Calamidad"];
  if (opcionesEstandar.includes(r.motivo)) {
    $("motivoTipo").value = r.motivo;
    $("campoMotivoOtro").classList.add("oculto");
    $("motivoOtro").value = "";
  } else {
    $("motivoTipo").value = "Otro";
    $("campoMotivoOtro").classList.remove("oculto");
    $("motivoOtro").value = r.motivo || "";
  }

  $("errorFormRelevo").classList.add("oculto");
  filtroTitularModo = "todos";
  mostrarEditarProgramaHoraModal = false;
  forzarProgramaManualModal = false;
  sincronizarSelectRapido("selectTitularRapido", $("titular").value);
  actualizarDiaYCoincidenciasModalRelevo();
  $("modalRelevo").classList.remove("oculto");
  sincronizarScrollModal();
};

window.marcarSinCubrir = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  r.estado = "Sin cubrir";
  r.relevo = "";
  r.checklist = crearChecklistVacio();
  guardarTodo();
  refrescarVista();
  mostrarToast("Turno marcado como Sin cubrir.");
};

window.volverSinCubrir = (id, cerrarCubrirModal = false) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  const mensaje = r.relevo
    ? `Si ${r.relevo} no puede cubrir "${r.programaNombre}" (${r.fecha}), se quitará su asignación y volverá a quedar sin cubrir. ¿Continuar?`
    : `¿Volver a dejar "${r.programaNombre}" (${r.fecha}) como Sin cubrir?`;
  pedirConfirmacion(
    "Volver a dejar el relevo sin cubrir",
    mensaje,
    () => {
      r.estado = "Sin cubrir";
      r.relevo = "";
      r.checklist = crearChecklistVacio();
      if (cerrarCubrirModal) {
        $("modalCubrirRelevo").classList.add("oculto");
        sincronizarScrollModal();
      }
      guardarTodo();
      refrescarVista();
      mostrarToast("El relevo volvió a quedar sin cubrir.");
    },
    "Dejar sin cubrir"
  );
};

window.borrarRelevo = (id) => {
  pedirConfirmacion("Eliminar relevo", "¿Seguro que deseas eliminar este relevo?", () => {
    relevos = relevos.filter((r) => r.id !== id);
    guardarTodo();
    refrescarVista();
    mostrarToast("Relevo eliminado.");
  });
};

window.cubrirRelevo = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  relevoCubrirId = id;
  $("errorCubrir").classList.add("oculto");
  $("inputCubrirManual").value = "";
  sincronizarSelectRapido("selectCubrirManualRapido", "");
  $("datosRelevo").innerHTML = `
    <p><strong>${esc(r.programaNombre)}</strong> (${esc(r.canal)})</p>
    <p>Titular ausente: <strong>${esc(r.titular)}</strong></p>
    <p class="mono" style="color:var(--acento);font-size:0.82rem;">${esc(r.fecha)} · ${rangoLegible(r.inicio, r.fin)}</p>
  `;

  const conRelevoCubrirMap = obtenerPersonasConRelevoEnFecha(r.fecha, r.id);
  const selCubrirRap = $("selectCubrirManualRapido");
  if (selCubrirRap) {
    selCubrirRap.innerHTML =
      `<option value="">Elegir de la plantilla...</option>` +
      locutores
        .map((l) => {
          const tiene = conRelevoCubrirMap.has(l.nombre.trim().toLowerCase());
          return `<option value="${esc(l.nombre)}" class="${tiene ? "opcion-con-relevo-rojo" : ""}" ${
            tiene ? 'style="color:#f87171;font-weight:700;"' : ""
          }>${tiene ? "🔴 " : ""}${esc(l.nombre)} (${esc(l.rol)})${tiene ? " — YA TIENE RELEVO ESE DÍA" : ""}</option>`;
        })
        .join("");
  }

  const sugs = obtenerSugerenciasDisponibles(r.titular, r.fecha, r.inicio, r.fin, r.id);
  const cont = $("sugerenciasCubrir");
  if (sugs.length === 0) {
    cont.innerHTML = `<p style="color:var(--texto-muted);font-size:0.85rem;">No hay presentadores disponibles con menos de ${MAX_RELEVOS_SEMANA} relevos esta semana y libres a esta hora.</p>`;
  } else {
    cont.innerHTML = sugs
      .map((s) => {
        const tiene = conRelevoCubrirMap.has(s.locutor.nombre.trim().toLowerCase());
        return `
      <div class="sugerencia-item" style="${tiene ? "border-color:rgba(239,68,68,0.5);background:rgba(239,68,68,0.08);" : ""}">
        <div>
          <strong class="${tiene ? "nombre-relevo-rojo" : ""}">${tiene ? "🔴 " : ""}${esc(s.locutor.nombre)}</strong> <span style="font-size:0.75rem;color:var(--texto-muted);">(${esc(s.locutor.rol)})</span>${tiene ? ` <span class="badge-relevo-rojo">Ya tiene relevo ese día</span>` : ""}
          <div class="mono" style="font-size:0.76rem;color:var(--texto-muted);">${s.relevosSemana}/${MAX_RELEVOS_SEMANA} esta semana · ${s.totalRelevos} total · ${s.horasSemana.toFixed(1)}h</div>
        </div>
        <button type="button" class="btn-primary" onclick="confirmarCubrir('${esc(s.locutor.nombre)}')">Elegir</button>
      </div>`;
      })
      .join("");
  }
  $("modalCubrirRelevo").classList.remove("oculto");
  sincronizarScrollModal();
};

function ejecutarCubrirRelevo(relevoId, nombreManual, forzar = false) {
  const r = relevos.find((x) => x.id === relevoId);
  if (!r) return { ok: false, error: "Relevo no encontrado." };

  const nombre = String(nombreManual || "").trim();
  if (!nombre) {
    return { ok: false, error: "Escribe un nombre o elige una sugerencia." };
  }
  if (nombre.toLowerCase() === r.titular.trim().toLowerCase()) {
    return { ok: false, error: "El titular y el relevo no pueden ser la misma persona." };
  }
  const loc = locutores.find((l) => l.nombre.trim().toLowerCase() === nombre.toLowerCase());
  if (!loc) {
    return { ok: false, error: "Ese presentador no está en la plantilla." };
  }

  const checkOcupado = verificarOcupadoEnHorario(loc.nombre, r.fecha, r.inicio, r.fin, r.id);
  if (checkOcupado.ocupado) {
    return { ok: false, error: `${loc.nombre} ya está ocupado en ese horario: ${checkOcupado.motivo}.` };
  }

  const cant = calcularRelevosSemana(loc.nombre, r.fecha, r.id);
  if (cant >= MAX_RELEVOS_SEMANA && !forzar) {
    return {
      ok: false,
      needsOverride: true,
      locutor: loc,
      error: `${loc.nombre} alcanzaría ${cant + 1} relevos esa semana (límite recomendado: ${MAX_RELEVOS_SEMANA}). Confirma solo si es indispensable.`,
    };
  }

  r.relevo = loc.nombre;
  r.estado = "Cubierto";
  r.checklist = { microfonos: true, consola: true, pautas: true, musica: true };
  guardarTodo();
  refrescarVista();
  return { ok: true, locutor: loc };
}

window.confirmarCubrir = (nombreManual, forzar = false) => {
  const errEl = $("errorCubrir");
  errEl.classList.add("oculto");
  const nombre = (nombreManual || $("inputCubrirManual").value).trim();
  const res = ejecutarCubrirRelevo(relevoCubrirId, nombre, forzar);

  if (res.needsOverride && res.locutor) {
    pedirConfirmacion(
      "Aviso de sobrecarga semanal",
      res.error,
      () => window.confirmarCubrir(res.locutor.nombre, true),
      "Aceptar (muy necesario)"
    );
    return;
  }
  if (!res.ok) {
    errEl.textContent = res.error || "No se pudo cubrir el relevo.";
    errEl.classList.remove("oculto");
    return;
  }

  const rAsignado = relevos.find((x) => x.id === relevoCubrirId);
  $("modalCubrirRelevo").classList.add("oculto");
  sincronizarScrollModal();
  mostrarToast(`Relevo cubierto por ${res.locutor.nombre}.`);

  const chkSuplente = $("chkAutoNotifSuplente");
  const chkDir = $("chkAutoNotifDirectora");
  let notifs = 0;

  if ((!chkSuplente || chkSuplente.checked) && res.locutor.telefono) {
    const msjS = `Hola ${res.locutor.nombre},\n\nTe ha sido asignado cubrir el turno de *${rAsignado?.programaNombre || "Programa"}* (${rAsignado?.canal || "Canal"}) el ${rAsignado?.fecha || ""} de ${rangoLegible(rAsignado?.inicio, rAsignado?.fin)}.\nTitular ausente: ${rAsignado?.titular || ""}.\n¡Gracias por tu apoyo en Onda Viva! 📻`;
    const urlS = `https://wa.me/${res.locutor.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(msjS)}`;
    window.open(urlS, "_blank");
    notifs++;
  }

  if ((!chkDir || chkDir.checked) && (directoraConfig.telefono || directoraConfig.correo)) {
    const msjD = `Estimada ${directoraConfig.nombre || "Directora"},\n\nSe ha asignado a ${res.locutor.nombre} para cubrir el turno de *${rAsignado?.programaNombre || ""}* (${rAsignado?.canal || ""}) el ${rAsignado?.fecha || ""} de ${rangoLegible(rAsignado?.inicio, rAsignado?.fin)} (Titular ausente: ${rAsignado?.titular || ""}).\nAtentamente,\nCoordinación de Emisora - Onda Viva.`;
    if (directoraConfig.telefono) {
      const urlDW = `https://wa.me/${directoraConfig.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(msjD)}`;
      window.open(urlDW, "_blank");
      notifs++;
    }
    if (directoraConfig.correo) {
      const urlDM = `mailto:${directoraConfig.correo}?subject=${encodeURIComponent("Asignación de Relevo - " + (rAsignado?.programaNombre || ""))}&body=${encodeURIComponent(msjD)}`;
      setTimeout(() => {
        window.location.href = urlDM;
      }, 400);
      notifs++;
    }
  }

  if (notifs > 0) {
    mostrarToast(`✓ Mensaje automático enviado (${notifs} canal/es).`);
  }
};

// ---------------------------------------------------------------------------
// Datos de ejemplo ficticios
// ---------------------------------------------------------------------------
function cargarDatosDeEjemplo() {
  const hoy = new Date();
  const lunes = inicioSemana(hoy);
  const dOffset = (dias) => new Date(hoy.getTime() + dias * 86400000);
  const dLunesOffset = (dias) => new Date(lunes.getTime() + dias * 86400000);

  canales = [
    { id: 1, nombre: "Señal Juvenil", frecuencia: "104.5 FM" },
    { id: 2, nombre: "Onda Urbana", frecuencia: "98.3 FM" },
    { id: 3, nombre: "Estación Clásica", frecuencia: "101.9 FM" },
    { id: 4, nombre: "Pulso Deportivo", frecuencia: "92.7 FM" },
  ];

  programas = [
    { id: 101, nombre: "Despierta Onda", canal: "Señal Juvenil", inicio: "06:00", fin: "09:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 102, nombre: "Frecuencia Activa", canal: "Onda Urbana", inicio: "09:00", fin: "12:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 103, nombre: "Mesa de Mediodía", canal: "Señal Juvenil", inicio: "12:00", fin: "14:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 104, nombre: "Conexión Juvenil", canal: "Señal Juvenil", inicio: "14:00", fin: "16:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 105, nombre: "Sesión Acústica", canal: "Estación Clásica", inicio: "15:00", fin: "18:00", dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 106, nombre: "Zona Tech", canal: "Onda Urbana", inicio: "16:00", fin: "18:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 107, nombre: "Pulso Nocturno", canal: "Señal Juvenil", inicio: "18:00", fin: "21:00", dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 108, nombre: "Pulso Deportivo", canal: "Pulso Deportivo", inicio: "19:00", fin: "21:00", dias: [0, 1, 2, 3, 4, 5, 6] },
  ];

  locutores = [
    { id: 201, nombre: "Laura Gómez", rol: "Titular", programasId: [{ id: 101, inicio: "06:00", fin: "09:00", dias: [1, 2, 3, 4, 5, 6] }] },
    {
      id: 202,
      nombre: "Carlos Mendoza",
      rol: "Titular",
      programasId: [
        { id: 102, inicio: "09:00", fin: "12:00", dias: [1, 2, 3, 4, 5, 6] },
        { id: 103, inicio: "12:00", fin: "14:00", dias: [1, 2, 3, 4, 5, 6] },
      ],
    },
    {
      id: 203,
      nombre: "Valeria Ríos",
      rol: "Titular",
      programasId: [
        { id: 105, inicio: "15:00", fin: "18:00", dias: [0, 1, 2, 3, 4, 5, 6] },
        { id: 107, inicio: "18:00", fin: "21:00", dias: [0, 1, 2, 3, 4, 5, 6] },
      ],
    },
    { id: 204, nombre: "Camila Pardo", rol: "Titular", programasId: [{ id: 104, inicio: "14:00", fin: "16:00", dias: [1, 2, 3, 4, 5, 6] }] },
    { id: 205, nombre: "Mateo Herrera", rol: "Titular", programasId: [{ id: 106, inicio: "16:00", fin: "18:00", dias: [1, 2, 3, 4, 5, 6] }] },
    { id: 206, nombre: "Julián Cárdenas", rol: "Titular", programasId: [{ id: 108, inicio: "19:00", fin: "21:00", dias: [0, 1, 2, 3, 4, 5, 6] }] },
    { id: 207, nombre: "Andrés Pinto", rol: "Suplente", programasId: [] },
    { id: 208, nombre: "Sofía Navarro", rol: "Suplente", programasId: [] },
    { id: 209, nombre: "Diego Morales", rol: "Suplente", programasId: [] },
    { id: 210, nombre: "Valentina Cruz", rol: "Suplente", programasId: [] },
  ];

  const p = (id) => programas.find((x) => x.id === id);
  const crearRel = (id, prog, fechaDate, titular, relevo, estado, motivo, observaciones) => ({
    id,
    programaId: prog.id,
    programaNombre: prog.nombre,
    canal: prog.canal,
    inicio: prog.inicio,
    fin: prog.fin,
    fecha: fechaLocal(fechaDate),
    dia: fechaDate.getDay(),
    titular,
    relevo,
    motivo,
    estado,
    observaciones,
    checklist: estado === "Cubierto" ? { microfonos: true, consola: true, pautas: true, musica: true } : crearChecklistVacio(),
  });

  relevos = [
    crearRel(301, p(101), dLunesOffset(-5), "Laura Gómez", "Diego Morales", "Cubierto", "Cita médica", "Avisó la noche anterior."),
    crearRel(302, p(102), dLunesOffset(0), "Carlos Mendoza", "Andrés Pinto", "Cubierto", "Cita médica", "Cubierto desde inicio de jornada."),
    crearRel(303, p(106), dLunesOffset(0), "Mateo Herrera", "Sofía Navarro", "Cubierto", "Permiso", "Confirmado por coordinación."),
    crearRel(304, p(104), dLunesOffset(1), "Camila Pardo", "Andrés Pinto", "Cubierto", "Enfermedad", "Relevo asignado el mismo día."),
    crearRel(305, p(108), dLunesOffset(1), "Julián Cárdenas", "Sofía Navarro", "Cubierto", "Permiso", "Transmisión deportiva cubierta sin novedad."),
    crearRel(306, p(103), dLunesOffset(2), "Carlos Mendoza", "Andrés Pinto", "Cubierto", "Cita médica", "Completa 3 relevos esta semana."),
    crearRel(307, p(105), dLunesOffset(2), "Valeria Ríos", "Diego Morales", "Cubierto", "Permiso", "Apoyo acústico de tarde."),

    crearRel(308, p(101), dOffset(-1), "Laura Gómez", "", "Sin cubrir", "Enfermedad", "No se consiguió reemplazo a tiempo; ausencia no cubierta."),
    crearRel(309, p(108), dOffset(-1), "Julián Cárdenas", "", "Sin cubrir", "Calamidad", "Emergencia familiar reportada 30 min antes."),
    crearRel(310, p(101), dOffset(0), "Laura Gómez", "", "Sin cubrir", "Cita médica", "Avisó a las 5:45 a. m.; franja matutina sin cubrir."),
    crearRel(311, p(102), dOffset(0), "Carlos Mendoza", "", "Pendiente", "Enfermedad", "Afonía repentina; urge suplente para el bloque de la mañana."),
    crearRel(312, p(103), dOffset(0), "Carlos Mendoza", "", "Sin cubrir", "Enfermedad", "Sigue incapacitado para la franja del mediodía."),
    crearRel(313, p(105), dOffset(0), "Valeria Ríos", "", "Pendiente", "Permiso", "Permiso académico confirmado por coordinación."),
    crearRel(314, p(104), dOffset(1), "Camila Pardo", "", "Sin cubrir", "Cita médica", "Control odontológico programado."),
    crearRel(315, p(107), dOffset(1), "Valeria Ríos", "", "Pendiente", "Permiso", "Viaje institucional de la emisora."),
    crearRel(316, p(106), dOffset(1), "Mateo Herrera", "", "Sin cubrir", "Otro", "Cobertura externa en feria escolar."),
    crearRel(317, p(101), dOffset(2), "Laura Gómez", "Valentina Cruz", "Pendiente", "Permiso", "Permiso concedido; cobertura pendiente de suplente."),
    crearRel(318, p(108), dOffset(2), "Julián Cárdenas", "", "Pendiente", "Calamidad", "Requiere reemplazo para cierre deportivo."),
    crearRel(319, p(104), dOffset(3), "Camila Pardo", "", "Sin cubrir", "Enfermedad", "Incapacidad médica de 48 horas."),
    crearRel(320, p(106), dOffset(4), "Mateo Herrera", "", "Sin cubrir", "Permiso", "Taller de producción radial."),
  ];

  localStorage.setItem("ov_comp_seed_v3", "1");
  guardarTodo();
  refrescarVista();
  const cantPend = relevos.filter((r) => r.estado !== "Cubierto").length;
  mostrarToast(`Datos de ejemplo cargados: ${cantPend} relevos pendientes o sin cubrir listos para probar.`);
}

// ============================================================================
// NUEVA BASE DE DATOS DE EJEMPLO 2 - Nombres y fechas diferentes
// ============================================================================
function cargarDatosDeEjemplo2() {
  const hoy = new Date();
  const lunes = inicioSemana(hoy);
  const dOffset = (dias) => new Date(hoy.getTime() + dias * 86400000);
  const dLunesOffset = (dias) => new Date(lunes.getTime() + dias * 86400000);

  canales = [
    { id: 1, nombre: "Radio Fénix", frecuencia: "92.1 FM" },
    { id: 2, nombre: "Onda Creativa", frecuencia: "103.7 FM" },
    { id: 3, nombre: "Vibraciones Clásicas", frecuencia: "106.9 FM" },
    { id: 4, nombre: "Pulso Fresco", frecuencia: "89.5 FM" },
  ];

  programas = [
    { id: 201, nombre: "Desperta Fénix", canal: "Radio Fénix", inicio: "05:30", fin: "08:30", dias: [1, 2, 3, 4, 5, 6] },
    { id: 202, nombre: "Activa Creativa", canal: "Onda Creativa", inicio: "08:30", fin: "12:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 203, nombre: "Almuerzo Creativo", canal: "Radio Fénix", inicio: "12:00", fin: "14:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 204, nombre: "Tarde Fénix", canal: "Radio Fénix", inicio: "14:00", fin: "16:30", dias: [1, 2, 3, 4, 5, 6] },
    { id: 205, nombre: "Conexión Sonora", canal: "Vibraciones Clásicas", inicio: "15:30", fin: "18:00", dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 206, nombre: "Pulso Fresco", canal: "Onda Creativa", inicio: "16:00", fin: "19:00", dias: [1, 2, 3, 4, 5, 6] },
    { id: 207, nombre: "Noche Fénix", canal: "Radio Fénix", inicio: "19:00", fin: "22:00", dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 208, nombre: "Fresco al Mediodía", canal: "Pulso Fresco", inicio: "12:30", fin: "14:30", dias: [0, 1, 2, 3, 4, 5, 6] },
  ];

  locutores = [
    { id: 301, nombre: "Ana Martínez", rol: "Titular", programasId: [{ id: 201, inicio: "05:30", fin: "08:30", dias: [1, 2, 3, 4, 5, 6] }] },
    {
      id: 302,
      nombre: "Roberto Silva",
      rol: "Titular",
      programasId: [
        { id: 202, inicio: "08:30", fin: "12:00", dias: [1, 2, 3, 4, 5, 6] },
        { id: 203, inicio: "12:00", fin: "14:00", dias: [1, 2, 3, 4, 5, 6] },
      ],
    },
    {
      id: 303,
      nombre: "Isabela Torres",
      rol: "Titular",
      programasId: [
        { id: 205, inicio: "15:30", fin: "18:00", dias: [0, 1, 2, 3, 4, 5, 6] },
        { id: 207, inicio: "19:00", fin: "22:00", dias: [0, 1, 2, 3, 4, 5, 6] },
      ],
    },
    { id: 304, nombre: "Diego Ramos", rol: "Titular", programasId: [{ id: 204, inicio: "14:00", fin: "16:30", dias: [1, 2, 3, 4, 5, 6] }] },
    { id: 305, nombre: "Felipe Ortega", rol: "Titular", programasId: [{ id: 206, inicio: "16:00", fin: "19:00", dias: [1, 2, 3, 4, 5, 6] }] },
    { id: 306, nombre: "Mariana Delgado", rol: "Titular", programasId: [{ id: 208, inicio: "12:30", fin: "14:30", dias: [0, 1, 2, 3, 4, 5, 6] }] },
    { id: 307, nombre: "Sebastián Ríos", rol: "Suplente", programasId: [] },
    { id: 308, nombre: "Camila Salazar", rol: "Suplente", programasId: [] },
    { id: 309, nombre: "Lucas Méndez", rol: "Suplente", programasId: [] },
    { id: 310, nombre: "Nicolás Varela", rol: "Suplente", programasId: [] },
  ];

  const p = (id) => programas.find((x) => x.id === id);
  const crearRel = (id, prog, fechaDate, titular, relevo, estado, motivo, observaciones) => ({
    id,
    programaId: prog.id,
    programaNombre: prog.nombre,
    canal: prog.canal,
    inicio: prog.inicio,
    fin: prog.fin,
    fecha: fechaLocal(fechaDate),
    dia: fechaDate.getDay(),
    titular,
    relevo,
    motivo,
    estado,
    observaciones,
    checklist: estado === "Cubierto" ? { microfonos: true, consola: true, pautas: true, musica: true } : crearChecklistVacio(),
  });

  relevos = [
    crearRel(401, p(201), dLunesOffset(-5), "Ana Martínez", "Lucas Méndez", "Cubierto", "Cita médica", "Consulta prevenida con 24h de anticipación."),
    crearRel(402, p(202), dLunesOffset(0), "Roberto Silva", "Sebastián Ríos", "Cubierto", "Cita médica", "Relevo cubierto desde apertura del bloque."),
    crearRel(403, p(206), dLunesOffset(0), "Felipe Ortega", "Camila Salazar", "Cubierto", "Permiso", "Confirmado con coordinación el día anterior."),
    crearRel(404, p(204), dLunesOffset(1), "Diego Ramos", "Sebastián Ríos", "Cubierto", "Enfermedad", "Suplente asignado in situ por urgencia."),
    crearRel(405, p(208), dLunesOffset(1), "Mariana Delgado", "Lucas Méndez", "Cubierto", "Permiso", "Transmisión de fin de semana cubierta sin incidencias."),
    crearRel(406, p(203), dLunesOffset(2), "Roberto Silva", "Sebastián Ríos", "Cubierto", "Cita médica", "Cumple 3 relevos esta semana con normalidad."),
    crearRel(407, p(205), dLunesOffset(2), "Isabela Torres", "Camila Salazar", "Cubierto", "Permiso", "Apoyo técnico en audición."),

    crearRel(408, p(201), dOffset(-1), "Ana Martínez", "", "Sin cubrir", "Enfermedad", "No se encontró suplente a tiempo; ausencia no cubierta."),
    crearRel(409, p(207), dOffset(-1), "Mariana Delgado", "", "Sin cubrir", "Calamidad", "Emergencia familiar con aviso previo de 1 hora."),
    crearRel(410, p(201), dOffset(0), "Ana Martínez", "", "Sin cubrir", "Cita médica", "Avisó a las 5:50 a. m.; franja matutina pendiente."),
    crearRel(411, p(202), dOffset(0), "Roberto Silva", "", "Pendiente", "Enfermedad", "Gripe con fiebre; necesita suplente urgente."),
    crearRel(412, p(203), dOffset(0), "Roberto Silva", "", "Sin cubrir", "Enfermedad", "Recuperación médica prolongada."),
    crearRel(413, p(205), dOffset(0), "Isabela Torres", "", "Pendiente", "Permiso", "Justificación académica confirmada."),
    crearRel(414, p(204), dOffset(1), "Diego Ramos", "", "Sin cubrir", "Cita médica", "Chequeo preventivo programado."),
    crearRel(415, p(207), dOffset(1), "Isabela Torres", "", "Pendiente", "Permiso", "Cobertura cultural fuera de la emisora."),
    crearRel(416, p(206), dOffset(1), "Felipe Ortega", "", "Sin cubrir", "Otro", "Actividad institucional en taller."),
    crearRel(417, p(201), dOffset(2), "Ana Martínez", "", "Pendiente", "Permiso", "Permiso aprobado; aún falta suplente."),
    crearRel(418, p(208), dOffset(2), "Mariana Delgado", "", "Pendiente", "Calamidad", "Requiere cobertura para cierre de mañana."),
    crearRel(419, p(204), dOffset(3), "Diego Ramos", "", "Sin cubrir", "Enfermedad", "Incapacidad médica estructural."),
    crearRel(420, p(206), dOffset(4), "Felipe Ortega", "", "Sin cubrir", "Permiso", "Taller de producción radial semanal."),
  ];

  localStorage.setItem("ov_comp_seed_v3", "2");
  guardarTodo();
  refrescarVista();
  const cantPend = relevos.filter((r) => r.estado !== "Cubierto").length;
  mostrarToast(`Datos de ejemplo 2 cargados: ${cantPend} relevos pendientes o sin cubrir listos para probar.`);
}

// ============================================================================
// EFECTOS DE SONIDO DE RADIO (Web Audio API nativo)
// ============================================================================
let audioCtx = null;
let sonidoHabilitado = localStorage.getItem("ov_sonido_habilitado") !== "0";

function obtenerAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function alternarSonido() {
  sonidoHabilitado = !sonidoHabilitado;
  localStorage.setItem("ov_sonido_habilitado", sonidoHabilitado ? "1" : "0");
  actualizarBotonSonido();
  if (sonidoHabilitado) {
    reproducirMicClick();
    mostrarToast("Efectos de sonido de radio activados 🔊");
  } else {
    mostrarToast("Efectos de sonido silenciados 🔇");
  }
}

function actualizarBotonSonido() {
  const btn = $("btnToggleSonido");
  if (btn) {
    btn.textContent = sonidoHabilitado ? "🔊" : "🔇";
    btn.title = sonidoHabilitado
      ? "Efectos de sonido activados (clic para silenciar)"
      : "Efectos de sonido silenciados (clic para activar)";
  }
}

function reproducirPipsHorarios() {
  if (!sonidoHabilitado) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.05;
  for (let i = 0; i < 5; i++) {
    const t = t0 + i * 1.0;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1000, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }
  const tFinal = t0 + 5.0;
  const oscF = ctx.createOscillator();
  const gainF = ctx.createGain();
  oscF.type = "sine";
  oscF.frequency.setValueAtTime(1500, tFinal);
  gainF.gain.setValueAtTime(0, tFinal);
  gainF.gain.linearRampToValueAtTime(0.25, tFinal + 0.01);
  gainF.gain.exponentialRampToValueAtTime(0.0001, tFinal + 0.7);
  oscF.connect(gainF);
  gainF.connect(ctx.destination);
  oscF.start(tFinal);
  oscF.stop(tFinal + 0.72);
  mostrarToast("Señal Horaria Onda Viva emitida (5 pips + 1 largo)");
}

function reproducirMicClick() {
  if (!sonidoHabilitado) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.04);
  gain.gain.setValueAtTime(0.2, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.05);
}

function reproducirAlertaSos() {
  if (!sonidoHabilitado) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  [0, 0.22, 0.44].forEach((offset) => {
    const t = t0 + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.18);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  });
}

function reproducirRuletaTick() {
  if (!sonidoHabilitado) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(1400, t);
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.03);
}

function reproducirFanfarria() {
  if (!sonidoHabilitado) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const notas = [523.25, 659.25, 783.99, 1046.5];
  const t0 = ctx.currentTime;
  notas.forEach((freq, idx) => {
    const t = t0 + idx * 0.12;
    const dur = idx === notas.length - 1 ? 0.6 : 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  });
}

// ============================================================================
// AUDIO-BITÁCORA Y GRABACIÓN DE NOTAS DE VOZ (MediaRecorder nativo)
// ============================================================================
let grabadorVoz = null;
let trozosAudio = [];
let audioNotaActual = null;
let audioDuracionActual = 0;
let intervaloGrabando = null;
let segundosGrabando = 0;
let audioReproductorActivo = null;
let descartandoVoz = false;

async function iniciarGrabacionVoz() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return mostrarToast("Tu navegador no soporta captura de micrófono.", true);
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    descartandoVoz = false;
    trozosAudio = [];
    grabadorVoz = new MediaRecorder(stream);
    grabadorVoz.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) trozosAudio.push(e.data);
    };
    grabadorVoz.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (descartandoVoz) {
        trozosAudio = [];
        return;
      }
      const blob = new Blob(trozosAudio, { type: grabadorVoz.mimeType || "audio/webm" });
      const reader = new FileReader();
      reader.onloadend = () => {
        if (descartandoVoz) return;
        audioNotaActual = String(reader.result);
        audioDuracionActual = segundosGrabando;
        actualizarPreviewVoz();
        reproducirMicClick();
        mostrarToast(`Nota de voz grabada con éxito (${audioDuracionActual}s).`);
      };
      reader.readAsDataURL(blob);
    };

    grabadorVoz.start();
    segundosGrabando = 0;
    $("grabandoVozTimer").textContent = "0s";
    $("btnGrabarVoz").classList.add("oculto");
    $("btnDetenerVoz").classList.remove("oculto");
    $("btnDescartarVoz").classList.add("oculto");

    clearInterval(intervaloGrabando);
    intervaloGrabando = setInterval(() => {
      segundosGrabando += 1;
      $("grabandoVozTimer").textContent = `${segundosGrabando}s`;
      if (segundosGrabando >= 60) {
        mostrarToast("Nota de voz detenida automáticamente (máximo 60 segundos).");
        detenerGrabacionVoz();
      }
    }, 1000);
  } catch (err) {
    mostrarToast("Permiso de micrófono no otorgado o denegado.", true);
  }
}

function detenerGrabacionVoz() {
  clearInterval(intervaloGrabando);
  if (grabadorVoz && grabadorVoz.state !== "inactive") {
    grabadorVoz.stop();
  }
  $("btnDetenerVoz").classList.add("oculto");
  $("btnGrabarVoz").classList.remove("oculto");
  $("btnGrabarVoz").textContent = "🔴 Volver a Grabar";
}

function descartarGrabacionVoz() {
  descartandoVoz = true;
  clearInterval(intervaloGrabando);
  if (grabadorVoz && grabadorVoz.state !== "inactive") {
    grabadorVoz.stop();
  }
  audioNotaActual = null;
  audioDuracionActual = 0;
  segundosGrabando = 0;
  $("btnDetenerVoz").classList.add("oculto");
  $("btnDescartarVoz").classList.add("oculto");
  $("btnGrabarVoz").classList.remove("oculto");
  $("btnGrabarVoz").textContent = "🔴 Grabar Nota de Voz";
  actualizarPreviewVoz();
}

function actualizarPreviewVoz() {
  const cont = $("previewAudioVoz");
  if (!cont) return;
  if (!audioNotaActual) {
    cont.innerHTML = "";
    cont.classList.add("oculto");
    $("btnDescartarVoz").classList.add("oculto");
    return;
  }
  cont.classList.remove("oculto");
  $("btnDescartarVoz").classList.remove("oculto");
  cont.innerHTML = `
    <div style="display:flex;align-items:center;gap:0.75rem;padding:0.45rem 0.75rem;background:var(--fondo-body);border:1px solid var(--borde);border-radius:6px;margin-top:0.35rem;">
      <span style="font-size:0.8rem;color:var(--acento);font-weight:600;">🎙️ Audio de turno (${audioDuracionActual}s)</span>
      <audio controls src="${audioNotaActual}" style="height:32px;max-width:220px;"></audio>
    </div>
  `;
}

window.reproducirAudioNota = (id) => {
  const r = relevos.find((x) => String(x.id) === String(id));
  if (!r || !r.audioNota) return;
  if (audioReproductorActivo) {
    audioReproductorActivo.pause();
    audioReproductorActivo = null;
  }
  const aud = new Audio(r.audioNota);
  audioReproductorActivo = aud;
  aud.play().catch(() => {});
  mostrarToast(`Reproduciendo audio de entrega de turno (${r.audioDuracion || 0}s)...`);
};

// ============================================================================
// PODIO Y TROFEOS AL «LOCUTOR DEL MES»
// ============================================================================
function actualizarPodioMes(delMes, mes) {
  const contenedor = $("podioMesContenedor");
  if (!contenedor) return;

  const podioMap = {};
  delMes
    .filter((r) => r.estado === "Cubierto" && r.relevo)
    .forEach((r) => {
      if (!podioMap[r.relevo]) podioMap[r.relevo] = { relevos: 0, horas: 0 };
      podioMap[r.relevo].relevos += 1;
      podioMap[r.relevo].horas += duracionHoras(r.inicio, r.fin);
    });

  const podio = Object.entries(podioMap)
    .map(([nombre, s]) => ({
      nombre,
      relevos: s.relevos,
      horas: s.horas,
      locutor: locutores.find((l) => l.nombre.toLowerCase() === nombre.toLowerCase()),
    }))
    .sort((a, b) => b.horas - a.horas || b.relevos - a.relevos)
    .slice(0, 3);

  if (podio.length === 0) {
    contenedor.innerHTML = `
      <div class="podio-header">
        <h4>🏆 Podio de Honor · Locutores del Mes (${esc(mes)})</h4>
        <span class="podio-tag-merito">Mérito Radial Onda Viva</span>
      </div>
      <p style="font-size:0.82rem;color:var(--texto-muted);font-style:italic;">Aún no hay relevos cubiertos registrados en este mes para calcular el podio.</p>
    `;
    return;
  }

  contenedor.innerHTML = `
    <div class="podio-header">
      <div>
        <h4>🏆 Podio de Honor · Locutores del Mes (${esc(mes)})</h4>
        <p style="font-size:0.75rem;color:var(--texto-muted);margin:0.15rem 0 0 0;">Reconocimiento al compromiso, horas al aire y solidaridad en suplencias</p>
      </div>
      <span class="podio-tag-merito">Mérito Radial Onda Viva</span>
    </div>
    <div class="podio-grid">
      ${podio.map((p, idx) => {
        const medalla = idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉";
        const claseColor = idx === 0 ? "podio-oro" : idx === 1 ? "podio-plata" : "podio-bronce";
        const titulo = idx === 0 ? "Salvavidas de Oro" : idx === 1 ? "Guardián del Aire" : "Apoyo Solidario";
        return `
          <div class="podio-card ${claseColor}">
            <div>
              <div class="podio-medalla-wrap">
                <span class="podio-medalla">${medalla}</span>
                <span class="podio-titulo-insignia">${esc(titulo)}</span>
              </div>
              <h5 class="podio-nombre">${esc(p.nombre)}</h5>
              <p class="podio-rol">${esc(p.locutor?.rol || "Presentador(a)")}</p>
              <div class="podio-stats">
                <span class="podio-horas">${p.horas.toFixed(1)}h al aire</span>
                <span style="color:var(--borde);">·</span>
                <span class="podio-relevos-badge">${p.relevos} ${p.relevos === 1 ? 'relevo' : 'relevos'}</span>
              </div>
            </div>
            <button type="button" class="btn-outline-dorado btn-full btn-ver-diploma-podio" data-nombre="${esc(p.nombre)}" data-horas="${p.horas}" data-relevos="${p.relevos}" data-pos="${idx + 1}" data-titulo="${esc(titulo)}" data-mes="${esc(mes)}" style="margin-top:0.6rem;font-size:0.75rem;">
              🎖️ Ver Diploma Oficial
            </button>
          </div>
        `;
      }).join("")}
    </div>
  `;

  contenedor.querySelectorAll(".btn-ver-diploma-podio").forEach((btn) => {
    btn.addEventListener("click", () => {
      abrirDiploma({
        locutorNombre: btn.dataset.nombre,
        locutorRol: "Locutor(a) / Operador(a)",
        horasCubiertas: Number(btn.dataset.horas),
        totalRelevosMes: Number(btn.dataset.relevos),
        mes: btn.dataset.mes,
        posicionPodio: Number(btn.dataset.pos),
        tipoReconocimiento: "locutor_del_mes",
      });
    });
  });
}

// ============================================================================
// DIPLOMA / CERTIFICADO OFICIAL ONDA VIVA
// ============================================================================
function abrirDiploma(data) {
  const modal = $("modalDiploma");
  const cont = $("diplomaCertificado");
  if (!modal || !cont) return;

  reproducirFanfarria();

  const esPodio = data.tipoReconocimiento === "locutor_del_mes";
  const hoyStr = fechaLocal();

  cont.innerHTML = `
    <div class="diploma-escudo" aria-hidden="true">📻</div>
    <p class="diploma-institucion">Colegio Monterrosales · Web Challenge 2026</p>
    <h2 class="diploma-estacion">SISTEMA RADIAL ONDA VIVA</h2>
    <div class="diploma-linea-oro"></div>

    <p class="diploma-concede">Otorga el presente Diploma de Reconocimiento y Gratitud a:</p>
    <h3 class="diploma-nombre-premiado">${esc(data.locutorNombre)}</h3>
    <p class="diploma-rol-premiado">${esc(data.locutorRol || "Presentador(a) / Operador(a) de Cabina")}</p>

    <div class="diploma-texto-merito">
      ${
        esPodio
          ? `Por su destacada labor, vocación de servicio y excepcional dedicación durante el mes de <strong>${esc(data.mes || hoyStr.slice(0, 7))}</strong>, alcanzando el <strong>${data.posicionPodio === 1 ? "Primer Lugar (🥇 Medalla de Oro)" : data.posicionPodio === 2 ? "Segundo Lugar (🥈 Medalla de Plata)" : "Tercer Lugar (🥉 Medalla de Bronce)"}</strong> en cobertura de relevos y garantizando que la señal de Onda Viva nunca se apague.`
          : `Por su inmediata disposición, generosidad y compromiso profesional al acudir oportunamente a la cobertura del programa <strong>«${esc(data.programaNombre || "Emisión en Vivo")}»</strong> (${esc(data.canal || "Canal Principal")}) el <strong>${esc(data.fecha || hoyStr)}</strong>, relevando con excelencia a <strong>${esc(data.titularRelevado || "su compañero(a)")}</strong>.`
      }
    </div>

    <div class="diploma-caja-datos">
      ${
        esPodio
          ? `<span>🏆 Puesto: <strong>#${data.posicionPodio}</strong></span><span>⏱️ Horas cubiertas: <strong>${(data.horasCubiertas || 0).toFixed(1)}h</strong></span><span>📋 Relevos: <strong>${data.totalRelevosMes || 0}</strong></span>`
          : `<span>⏱️ Horas al aire: <strong>${(data.horasCubiertas || 0).toFixed(1)}h</strong></span><span>📻 Horario: <strong>${esc(data.horario || "Turno oficial")}</strong></span><span>📅 Fecha: <strong>${esc(data.fecha || hoyStr)}</strong></span>`
      }
    </div>

    <div class="diploma-firmas-grid">
      <div>
        <div class="diploma-firma-linea">Carlos E. Restrepo</div>
        <p class="diploma-firma-cargo">Coordinador General de Programación</p>
      </div>
      <div>
        <div class="diploma-firma-linea">Dra. Mariana Valenzuela</div>
        <p class="diploma-firma-cargo">Directora de Emisión · Onda Viva</p>
      </div>
    </div>
  `;

  $("areaImpresion")?.classList.add("no-print");
  modal.classList.remove("oculto");
  sincronizarScrollModal();
}

window.emitirDiplomaRelevo = (id) => {
  const r = relevos.find((x) => x.id === id);
  if (!r) return;
  abrirDiploma({
    locutorNombre: r.relevo,
    locutorRol: (locutores.find((l) => l.nombre === r.relevo) || {}).rol || "Locutor(a) Suplente",
    programaNombre: r.programaNombre,
    canal: r.canal,
    fecha: r.fecha,
    horario: rangoLegible(r.inicio, r.fin),
    horasCubiertas: duracionHoras(r.inicio, r.fin),
    titularRelevado: r.titular,
    motivo: r.motivo,
    tipoReconocimiento: "relevo",
  });
};

// ============================================================================
// S.O.S. CABINA Y RULETA ANIMADA DE SUPLENTES
// ============================================================================
let suplenteElegidoRuleta = null;
let relevoSosActual = null;
let girandoRuleta = false;
let ruletaTimerId = null;

function detenerRuletaSos() {
  if (ruletaTimerId !== null) {
    clearTimeout(ruletaTimerId);
    ruletaTimerId = null;
  }
  girandoRuleta = false;
  if ($("btnGirarRuletaSos")) $("btnGirarRuletaSos").disabled = false;
}

function abrirSosCabina(targetRelevoId = null) {
  const modal = $("modalSos");
  if (!modal) return;

  detenerRuletaSos();
  reproducirAlertaSos();

  const hoyStr = fechaLocal();
  const ahoraMin = new Date().getHours() * 60 + new Date().getMinutes();

  const pendientes = [...relevos]
    .filter((r) => r.estado === "Pendiente" || r.estado === "Sin cubrir")
    .sort((a, b) => {
      const aEsHoy = a.fecha === hoyStr;
      const bEsHoy = b.fecha === hoyStr;
      const aIni = parseHora(a.inicio) ?? 0;
      const bIni = parseHora(b.inicio) ?? 0;
      const aFin = parseHora(a.fin) ?? 0;
      const bFin = parseHora(b.fin) ?? 0;

      const aUrgenteHoy = aEsHoy && aFin >= ahoraMin && aIni <= ahoraMin + 60;
      const bUrgenteHoy = bEsHoy && bFin >= ahoraMin && bIni <= ahoraMin + 60;

      if (aUrgenteHoy && !bUrgenteHoy) return -1;
      if (!aUrgenteHoy && bUrgenteHoy) return 1;

      return String(a.fecha || "").localeCompare(String(b.fecha || "")) || aIni - bIni;
    });

  if (typeof targetRelevoId === "number" || typeof targetRelevoId === "string") {
    relevoSosActual = relevos.find((r) => r.id === targetRelevoId) || pendientes[0] || null;
  } else {
    relevoSosActual = pendientes[0] || null;
  }

  const banner = $("sosBannerTurno");
  const autoBox = $("sosAutoBox");
  const listaSuplentes = $("listaSuplentesSos");
  const ruletaTexto = $("ruletaSuplenteTexto");
  $("btnAsignarRuletaSos").classList.add("oculto");
  $("btnWhatsappRuletaSos").classList.add("oculto");
  suplenteElegidoRuleta = null;

  if (!relevoSosActual) {
    banner.innerHTML = `
      <strong>✓ Sin emergencias críticas en este momento.</strong>
      <p style="margin:0.25rem 0 0 0;font-size:0.78rem;">Todos los programas programados cuentan con presentador asignado.</p>
    `;
    if (autoBox) autoBox.classList.add("oculto");
    ruletaTexto.textContent = "Sin relevos pendientes";
    listaSuplentes.innerHTML = `<div class="estado-vacio">No hay relevos urgentes por cubrir.</div>`;
    modal.classList.remove("oculto");
    sincronizarScrollModal();
    return;
  }

  banner.innerHTML = `
    <strong>⚠️ EMERGENCIA EN CABINA: Relevo sin cubrir</strong>
    <p style="margin:0.25rem 0 0 0;">
      <strong>${esc(relevoSosActual.programaNombre)}</strong> (${esc(relevoSosActual.canal)}) ·
      Fecha: <strong>${esc(relevoSosActual.fecha)}</strong> ·
      Horario: <strong>${rangoLegible(relevoSosActual.inicio, relevoSosActual.fin)}</strong> ·
      Falta: <strong>${esc(relevoSosActual.titular)}</strong>
    </p>
  `;

  ruletaTexto.textContent = "Presiona Girar Ruleta";

  const disponibles = obtenerSugerenciasDisponibles(
    relevoSosActual.titular,
    relevoSosActual.fecha,
    relevoSosActual.inicio,
    relevoSosActual.fin,
    relevoSosActual.id
  );

  if (autoBox) {
    if (disponibles.length === 0) {
      autoBox.classList.add("oculto");
      autoBox.innerHTML = "";
    } else {
      const top = disponibles[0];
      autoBox.classList.remove("oculto");
      autoBox.innerHTML = `
        <div>
          <strong style="color:var(--exito);">⚡ Solución automática en 1 clic</strong>
          <p style="margin:0.15rem 0 0 0;color:var(--texto-secundario);">
            Mejor libre: <strong>${esc(top.locutor.nombre)}</strong> (${top.relevosSemana}/${MAX_RELEVOS_SEMANA} sem)
          </p>
        </div>
        <button type="button" class="btn-primary" style="background:#059669;border-color:#10b981;" onclick="asignarDirectoSos('${esc(
          top.locutor.nombre
        )}')">⚡ Cubrir ya con ${esc(top.locutor.nombre.split(" ")[0])}</button>
      `;
    }
  }

  if (disponibles.length === 0) {
    listaSuplentes.innerHTML = `<div class="estado-vacio">No hay suplentes disponibles sin choques en este horario.</div>`;
  } else {
    listaSuplentes.innerHTML = disponibles.map((s) => `
      <div class="sugerencia-item" style="cursor:pointer;" onclick="seleccionarSuplenteSos(${s.locutor.id})">
        <div>
          <strong>${esc(s.locutor.nombre)}</strong>
          <span style="font-size:0.75rem;color:var(--texto-muted);margin-left:0.35rem;">(${s.relevosSemana}/${MAX_RELEVOS_SEMANA} sem · ${s.horasSemana.toFixed(1)}h)</span>
        </div>
        <button type="button" class="btn-primary" style="padding:0.25rem 0.65rem;font-size:0.75rem;">Elegir</button>
      </div>
    `).join("");
  }

  modal.classList.remove("oculto");
  sincronizarScrollModal();
}

window.asignarDirectoSos = (nombre) => {
  if (!relevoSosActual || !nombre) return;
  const res = ejecutarCubrirRelevo(relevoSosActual.id, nombre, true);
  if (!res.ok) {
    mostrarToast(res.error || "No se pudo asignar el relevo.", true);
    return;
  }
  detenerRuletaSos();
  reproducirFanfarria();
  $("modalSos").classList.add("oculto");
  sincronizarScrollModal();
  mostrarToast(`¡${nombre} asignado(a) automáticamente al relevo!`);
};

window.seleccionarSuplenteSos = (idONombre) => {
  const loc = locutores.find(
    (l) => l.id === idONombre || l.nombre.toLowerCase() === String(idONombre || "").toLowerCase()
  );
  const nombre = loc ? loc.nombre : String(idONombre || "");
  if (!nombre) return;
  suplenteElegidoRuleta = nombre;
  $("ruletaSuplenteTexto").textContent = `🎯 ${nombre}`;
  reproducirMicClick();
  $("btnAsignarRuletaSos").classList.remove("oculto");
  $("btnWhatsappRuletaSos").classList.remove("oculto");
};

function girarRuletaSos() {
  if (girandoRuleta || !relevoSosActual) return;
  const disponibles = obtenerSugerenciasDisponibles(
    relevoSosActual.titular,
    relevoSosActual.fecha,
    relevoSosActual.inicio,
    relevoSosActual.fin,
    relevoSosActual.id
  );

  if (disponibles.length === 0) {
    return mostrarToast("No hay suplentes disponibles sin choques de horario ni sobrecarga semanal.", true);
  }
  const nombres = disponibles.map((s) => s.locutor.nombre);

  detenerRuletaSos();
  girandoRuleta = true;
  $("btnGirarRuletaSos").disabled = true;
  $("btnAsignarRuletaSos").classList.add("oculto");
  $("btnWhatsappRuletaSos").classList.add("oculto");

  let iter = 0;
  const totalIters = nombres.length === 1 ? 6 : 22 + Math.floor(Math.random() * 8);
  let vel = 50;

  function paso() {
    if (!$("modalSos") || $("modalSos").classList.contains("oculto")) {
      detenerRuletaSos();
      return;
    }
    iter++;
    const idx = Math.floor(Math.random() * nombres.length);
    const candidato = nombres[idx];
    $("ruletaSuplenteTexto").textContent = candidato;
    reproducirRuletaTick();

    if (iter < totalIters) {
      vel = Math.floor(vel * 1.09);
      ruletaTimerId = setTimeout(paso, vel);
    } else {
      ruletaTimerId = null;
      girandoRuleta = false;
      $("btnGirarRuletaSos").disabled = false;
      suplenteElegidoRuleta = candidato;
      $("ruletaSuplenteTexto").textContent = `🎉 ¡${candidato}!`;
      reproducirFanfarria();
      $("btnAsignarRuletaSos").classList.remove("oculto");
      $("btnWhatsappRuletaSos").classList.remove("oculto");
    }
  }

  paso();
}

function asignarRuletaSos() {
  if (!relevoSosActual || !suplenteElegidoRuleta) return;
  const res = ejecutarCubrirRelevo(relevoSosActual.id, suplenteElegidoRuleta, true);
  if (!res.ok) {
    mostrarToast(res.error || "No se pudo asignar el relevo.", true);
    return;
  }
  detenerRuletaSos();
  $("modalSos").classList.add("oculto");
  sincronizarScrollModal();
  mostrarToast(`¡${suplenteElegidoRuleta} asignado(a) de emergencia al relevo!`);
}

async function whatsappRuletaSos() {
  if (!relevoSosActual || !suplenteElegidoRuleta) return;
  const horario = rangoLegible(relevoSosActual.inicio, relevoSosActual.fin);
  const texto = `🚨 *URGENTE ONDA VIVA* · Hola ${suplenteElegidoRuleta}, ¿puedes cubrir de inmediato el programa *${relevoSosActual.programaNombre}* (${relevoSosActual.canal}) el ${relevoSosActual.fecha} de ${horario}? Titular ausente: ${relevoSosActual.titular}.`;
  await copiarTextoPortapapeles(texto);
  mostrarToast("Mensaje de S.O.S. copiado para WhatsApp.");
}

// ---------------------------------------------------------------------------
// Inicialización de eventos
// ---------------------------------------------------------------------------
function conectarEventos() {
  $("filtroMesResumen").value = mesLocal();

  // Navegación por pestañas, barra inferior móvil y menú móvil de opciones
  const cambiarVista = (targetId) => {
    if (!targetId || !$(targetId)) return;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const activo = b.dataset.target === targetId;
      b.classList.toggle("activo", activo);
      b.setAttribute("aria-selected", String(activo));
    });
    document.querySelectorAll(".nav-movil-btn").forEach((b) => {
      const activo = b.dataset.target === targetId;
      b.classList.toggle("activo", activo);
    });
    document.querySelectorAll(".vista").forEach((v) => v.classList.remove("activa"));
    $(targetId).classList.add("activa");
    $("menuMovilOpciones").classList.add("oculto");
    $("btnMenuMovil").setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (targetId === "vista-relevos") dibujarGraficas();
  };

  document.querySelectorAll(".tab-btn, .nav-movil-btn").forEach((btn) => {
    btn.addEventListener("click", () => cambiarVista(btn.dataset.target));
  });

  document.querySelectorAll("[data-go-tab]").forEach((btn) => {
    btn.addEventListener("click", () => cambiarVista(btn.dataset.goTab));
  });

  document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = $(btn.dataset.scrollTarget);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  $("btnPausarMonitor")?.addEventListener("click", () => {
    monitorPausado = !monitorPausado;
    const trackEl = $("alAireTrack")?.querySelector(".ruleta-track");
    if (trackEl) trackEl.classList.toggle("pausado", monitorPausado);
    const btn = $("btnPausarMonitor");
    if (btn) btn.textContent = monitorPausado ? "▶ Reanudar" : "⏸ Pausar";
  });

  $("btnIrACrearCanalDesdeProg")?.addEventListener("click", () => {
    $("modalPrograma").classList.add("oculto");
    sincronizarScrollModal();
    cambiarVista("vista-canales");
  });

  $("btnIrPresentadoresDesdeProg")?.addEventListener("click", () => {
    $("modalAsignarTitularProg").classList.add("oculto");
    sincronizarScrollModal();
    cambiarVista("vista-locutores");
  });

  $("btnMenuMovil").addEventListener("click", () => {
    const panel = $("menuMovilOpciones");
    const oculto = panel.classList.toggle("oculto");
    $("btnMenuMovil").setAttribute("aria-expanded", String(!oculto));
  });

  // Selector de 7 temas visuales (Oscuro, Claro, Navidad, Azul, Rosa, Verde, Morado)
  const btnTema = $("btnTemaVisual");
  const menuTema = $("menuTemaVisual");
  if (btnTema && menuTema) {
    btnTema.addEventListener("click", (e) => {
      e.stopPropagation();
      const abierto = !menuTema.classList.contains("oculto");
      menuTema.classList.toggle("oculto", abierto);
      btnTema.setAttribute("aria-expanded", String(!abierto));
    });
    document.addEventListener("click", (e) => {
      const wrap = $("temaPickerWrap");
      if (wrap && !wrap.contains(e.target) && !menuTema.classList.contains("oculto")) {
        menuTema.classList.add("oculto");
        btnTema.setAttribute("aria-expanded", "false");
      }
    });
  }

  $("btnDescargarCopiaMovil").addEventListener("click", () => {
    $("menuMovilOpciones").classList.add("oculto");
    $("btnMenuMovil").setAttribute("aria-expanded", "false");
    $("btnDescargarCopia").click();
  });

  $("btnCargarCopiaMovil").addEventListener("click", () => {
    $("menuMovilOpciones").classList.add("oculto");
    $("btnMenuMovil").setAttribute("aria-expanded", "false");
    $("btnCargarCopia").click();
  });

  $("btnReiniciarTodoMovil").addEventListener("click", () => {
    $("menuMovilOpciones").classList.add("oculto");
    $("btnMenuMovil").setAttribute("aria-expanded", "false");
    $("btnReiniciarTodo").click();
  });

  $("btnIrARelevosPendientes")?.addEventListener("click", () => {
    cambiarVista("vista-relevos");
    setTimeout(() => {
      const el = $("panelTurnosPendientes") || $("listaPendientes");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("resaltar-pendientes");
        setTimeout(() => el.classList.remove("resaltar-pendientes"), 2000);
      }
    }, 100);
  });

  // Cerrar modales con botón X o clic fuera
  const paresCierre = [
    ["btnCerrarModalCanal", "modalCanal"],
    ["btnCerrarModalPrograma", "modalPrograma"],
    ["btnCerrarModalLocutor", "modalLocutor"],
    ["btnCerrarModalPerfil", "modalPerfil"],
    ["btnCerrarModalAnadirTurno", "modalAnadirTurno"],
    ["btnCerrarModalAsignarTitularProg", "modalAsignarTitularProg"],
    ["btnCancelarAsignarTitularProg", "modalAsignarTitularProg"],
    ["btnCerrarModalRelevo", "modalRelevo"],
    ["btnCerrarModalCubrir", "modalCubrirRelevo"],
    ["btnCancelarCubrir", "modalCubrirRelevo"],
    ["btnCerrarModalReporte", "modalReporte"],
    ["btnCerrarReporteSec", "modalReporte"],
    ["btnCerrarModalPermuta", "modalPermuta"],
    ["btnCancelarPermuta", "modalPermuta"],
    ["btnCerrarModalSos", "modalSos"],
    ["btnCerrarDiploma", "modalDiploma"],
    ["btnCerrarDiplomaSec", "modalDiploma"],
  ];
  paresCierre.forEach(([btnId, modalId]) => {
    const el = $(btnId);
    if (el) {
      el.addEventListener("click", () => {
        if (modalId === "modalSos") detenerRuletaSos();
        $(modalId).classList.add("oculto");
        sincronizarScrollModal();
      });
    }
  });

  // Alerta preventiva en vivo, Permuta 1:1 y Checklist de cabina
  $("btnResolverSosPreventiva")?.addEventListener("click", () => {
    const activas = obtenerAlertasPreventivas();
    const targetId = activas.length > 0 ? activas[0].relevo.id : null;
    abrirSosCabina(targetId);
  });
  $("btnOcultarAlertaPreventiva")?.addEventListener("click", () => {
    obtenerAlertasPreventivas().forEach((a) => alertasPreventivasOcultas.add(a.relevo.id));
    actualizarAlertaPreventiva();
  });

  $("btnChecklistTodo")?.addEventListener("click", () => {
    const chk = leerChecklistModal();
    const todos = Object.values(chk).every(Boolean);
    setChecklistModal({
      microfonos: !todos,
      consola: !todos,
      pautas: !todos,
      musica: !todos,
    });
  });

  const poblarSelectoresPermuta = () => {
    const selA = $("permutaLocutorA");
    const selB = $("permutaLocutorB");
    if (!selA || !selB) return;
    const opts =
      `<option value="">Selecciona presentador...</option>` +
      locutores.map((l) => `<option value="${l.id}">${esc(l.nombre)} (${esc(l.rol)})</option>`).join("");
    selA.innerHTML = opts;
    selB.innerHTML = opts;
  };

  const actualizarProgramasPermuta = (lado) => {
    const locId = $(`permutaLocutor${lado}`)?.value;
    const fecha = $(`permutaFecha${lado}`)?.value;
    const selProg = $(`permutaPrograma${lado}`);
    if (!selProg) return;
    const actual = selProg.value;
    const loc = locutores.find((l) => String(l.id) === String(locId));
    if (!loc || !fecha) {
      selProg.innerHTML = `<option value="">Elige presentador y fecha...</option>`;
      return;
    }
    const d = parseFechaLocal(fecha);
    const dia = Number.isNaN(d.getTime()) ? new Date().getDay() : d.getDay();
    const turnos = getTurnosTitularEnDia(loc.nombre, dia);
    if (turnos.length === 0) {
      selProg.innerHTML = `<option value="">Sin turnos asignados ese ${esc(nombreDia(dia))}</option>`;
      return;
    }
    selProg.innerHTML =
      `<option value="">Elige programa...</option>` +
      turnos
        .map(({ prog, turno }) => {
          const ini = turno.inicio || prog.inicio;
          const fin = turno.fin || prog.fin;
          return `<option value="${prog.id}">${esc(prog.nombre)} · ${esc(prog.canal)} (${esc(rangoLegible(ini, fin))})</option>`;
        })
        .join("");
    if (turnos.some(({ prog }) => String(prog.id) === actual)) {
      selProg.value = actual;
    } else if (turnos.length === 1) {
      selProg.value = String(turnos[0].prog.id);
    }
  };

  const obtenerEvaluacionPermutaActual = () =>
    evaluarPermutaJs({
      locutorA: locutores.find((l) => String(l.id) === String($("permutaLocutorA")?.value)),
      fechaA: $("permutaFechaA")?.value || "",
      progA: programas.find((p) => String(p.id) === String($("permutaProgramaA")?.value)),
      locutorB: locutores.find((l) => String(l.id) === String($("permutaLocutorB")?.value)),
      fechaB: $("permutaFechaB")?.value || "",
      progB: programas.find((p) => String(p.id) === String($("permutaProgramaB")?.value)),
    });

  const actualizarPreviewPermuta = () => {
    const box = $("permutaEstadoBox");
    if (!box) return;
    const locA = $("permutaLocutorA")?.value;
    const locB = $("permutaLocutorB")?.value;
    if (!locA || !locB) {
      box.className = "permuta-estado-box oculto";
      box.innerHTML = "";
      return;
    }
    const ev = obtenerEvaluacionPermutaActual();
    box.classList.remove("oculto", "ok", "warn", "err");
    if (!ev.valida) {
      box.classList.add("err");
      box.innerHTML = `<strong>⚠️ No disponible:</strong> ${esc(ev.motivo || "Revisa los datos.")}`;
      return;
    }
    const [r1, r2] = ev.items;
    box.classList.add(ev.sobrecargaAviso ? "warn" : "ok");
    box.innerHTML = `
      <strong>✓ Intercambio válido sin choques de horario</strong>
      <p style="margin:0.3rem 0 0 0;">• <strong>${esc(r1.relevo)}</strong> cubrirá «${esc(r1.programaNombre)}» el ${esc(r1.fecha)} (${esc(rangoLegible(r1.inicio, r1.fin))})</p>
      <p style="margin:0.15rem 0 0 0;">• <strong>${esc(r2.relevo)}</strong> cubrirá «${esc(r2.programaNombre)}» el ${esc(r2.fecha)} (${esc(rangoLegible(r2.inicio, r2.fin))})</p>
      ${ev.sobrecargaAviso ? `<p style="margin:0.35rem 0 0 0;color:var(--advertencia);font-weight:600;">⚠️ Sobrecarga semanal: ${esc(ev.sobrecargaAviso)}</p>` : ""}
    `;
  };

  $("btnAbrirPermuta")?.addEventListener("click", () => {
    const hoyStr = fechaLocal();
    poblarSelectoresPermuta();
    $("permutaFechaA").value = hoyStr;
    $("permutaFechaB").value = hoyStr;
    actualizarProgramasPermuta("A");
    actualizarProgramasPermuta("B");
    $("errorFormPermuta").classList.add("oculto");
    actualizarPreviewPermuta();
    $("modalPermuta").classList.remove("oculto");
    sincronizarScrollModal();
  });

  ["A", "B"].forEach((lado) => {
    $(`permutaLocutor${lado}`)?.addEventListener("change", () => {
      actualizarProgramasPermuta(lado);
      actualizarPreviewPermuta();
    });
    $(`permutaFecha${lado}`)?.addEventListener("change", () => {
      actualizarProgramasPermuta(lado);
      actualizarPreviewPermuta();
    });
    $(`permutaPrograma${lado}`)?.addEventListener("change", actualizarPreviewPermuta);
  });

  $("formularioPermuta")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormPermuta");
    errEl.classList.add("oculto");
    const ev = obtenerEvaluacionPermutaActual();
    if (!ev.valida || !ev.items) {
      const msg = ev.motivo || "Revisa los datos de la permuta.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    const confirmarYGuardarPermuta = () => {
      const baseId = Date.now();
      ev.items.forEach((item, idx) => {
        relevos.push({ id: baseId + idx, ...item });
      });
      guardarTodo();
      $("modalPermuta").classList.add("oculto");
      sincronizarScrollModal();
      refrescarVista();
      mostrarToast("Permuta 1:1 registrada: ambos relevos cubiertos sin choques.");
    };

    if (ev.sobrecargaAviso) {
      pedirConfirmacion(
        "Aviso de sobrecarga semanal en permuta",
        `${ev.sobrecargaAviso}. ¿Deseas confirmar el intercambio de todas formas?`,
        confirmarYGuardarPermuta,
        "Confirmar intercambio"
      );
      return;
    }

    confirmarYGuardarPermuta();
  });

  // Botones de S.O.S., Sonido y Grabación
  const btnSos = $("btnSosCabina");
  if (btnSos) btnSos.addEventListener("click", () => abrirSosCabina());

  const btnCabSos = $("btnCabinaSos");
  if (btnCabSos) {
    btnCabSos.addEventListener("click", () => {
      $("modalCabina").classList.add("oculto");
      sincronizarScrollModal();
      abrirSosCabina();
    });
  }

  const btnTglSon = $("btnToggleSonido");
  if (btnTglSon) btnTglSon.addEventListener("click", alternarSonido);

  const btnSenHor = $("btnCabinaSenalHoraria");
  if (btnSenHor) btnSenHor.addEventListener("click", reproducirPipsHorarios);

  const btnMicCl = $("btnCabinaMicClick");
  if (btnMicCl) btnMicCl.addEventListener("click", reproducirMicClick);

  const btnGirarRuleta = $("btnGirarRuletaSos");
  if (btnGirarRuleta) btnGirarRuleta.addEventListener("click", girarRuletaSos);

  const btnAsignarRuleta = $("btnAsignarRuletaSos");
  if (btnAsignarRuleta) btnAsignarRuleta.addEventListener("click", asignarRuletaSos);

  const btnWspRuleta = $("btnWhatsappRuletaSos");
  if (btnWspRuleta) btnWspRuleta.addEventListener("click", whatsappRuletaSos);

  const btnImpDiploma = $("btnImprimirDiploma");
  if (btnImpDiploma) {
    btnImpDiploma.addEventListener("click", () => {
      $("areaImpresion")?.classList.add("no-print");
      window.print();
    });
  }

  const btnGrabarVoz = $("btnGrabarVoz");
  if (btnGrabarVoz) btnGrabarVoz.addEventListener("click", iniciarGrabacionVoz);

  const btnDetenerVoz = $("btnDetenerVoz");
  if (btnDetenerVoz) btnDetenerVoz.addEventListener("click", detenerGrabacionVoz);

  const btnDescartarVoz = $("btnDescartarVoz");
  if (btnDescartarVoz) btnDescartarVoz.addEventListener("click", descartarGrabacionVoz);

  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        if (overlay.id === "modalConfirmar") {
          cerrarConfirmacion();
        } else {
          if (overlay.id === "modalSos") detenerRuletaSos();
          overlay.classList.add("oculto");
          sincronizarScrollModal();
        }
      }
    });
  });

  // Confirmación
  $("btnCerrarConfirmar").addEventListener("click", cerrarConfirmacion);
  $("btnCancelarConfirmar").addEventListener("click", cerrarConfirmacion);
  $("btnAceptarConfirmar").addEventListener("click", () => {
    const fn = accionConfirmar;
    cerrarConfirmacion();
    if (fn) fn();
  });

  // Canales
  $("btnAbrirModalCanal").addEventListener("click", () => {
    $("canalId").value = "";
    $("formularioCanal").reset();
    $("errorFormCanal").classList.add("oculto");
    $("tituloModalCanal").textContent = "Crear Canal";
    $("modalCanal").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("formularioCanal").addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormCanal");
    errEl.classList.add("oculto");

    const editId = $("canalId").value ? Number($("canalId").value) : null;
    const nombre = $("nombreCanal").value.trim();
    const frecuencia = $("frecuenciaCanal").value.trim() || "Sin frecuencia";
    if (!nombre) {
      const msg = "Faltan campos obligatorios: Nombre del canal.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    if (canales.some((c) => c.id !== editId && c.nombre.toLowerCase() === nombre.toLowerCase())) {
      const msg = "Ya existe un canal con ese nombre.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    if (editId) {
      const prev = canales.find((c) => c.id === editId);
      canales = canales.map((c) => (c.id === editId ? { ...c, nombre, frecuencia } : c));
      if (prev && prev.nombre !== nombre) {
        programas = programas.map((p) => (p.canal === prev.nombre ? { ...p, canal: nombre } : p));
        relevos = relevos.map((r) => (r.canal === prev.nombre ? { ...r, canal: nombre } : r));
      }
      mostrarToast("Canal actualizado.");
    } else {
      canales.push({ id: Date.now(), nombre, frecuencia });
      mostrarToast("Canal creado.");
    }
    guardarTodo();
    $("modalCanal").classList.add("oculto");
    sincronizarScrollModal();
    refrescarVista();
  });

  // Programas
  window.abrirAsignarTitularProg = (progId) => {
    const p = programas.find((x) => x.id === progId);
    if (!p) return;
    $("infoProgAsignarTitular").innerHTML = `
      <p><strong>${esc(p.nombre)}</strong> (${esc(p.canal)})</p>
      <p class="mono" style="font-size:0.78rem;color:var(--acento);">${rangoLegible(p.inicio, p.fin)} · ${diasLegibles(p.dias)}</p>
    `;
    const listaEl = $("listaCandidatosTitularProg");
    if (locutores.length === 0) {
      listaEl.innerHTML = `<p style="font-size:0.84rem;color:var(--texto-muted);">No hay presentadores creados aún. Ve a Presentadores para crear uno.</p>`;
    } else {
      listaEl.innerHTML = locutores
        .map((l) => {
          const yaAsignado = (l.programasId || []).some((t) => t.id === p.id);
          return `
            <div class="sugerencia-item">
              <div>
                <strong>${esc(l.nombre)}</strong> <span style="font-size:0.75rem;color:var(--texto-muted);">(${esc(l.rol)})</span>
              </div>
              ${
                yaAsignado
                  ? `<span class="ficha-estado estado-cubierto">Ya asignado</span>`
                  : `<button type="button" class="btn-primary" onclick="asignarTitularDirectoProg(${l.id}, ${p.id})">Asignar</button>`
              }
            </div>`;
        })
        .join("");
    }
    $("modalAsignarTitularProg").classList.remove("oculto");
    sincronizarScrollModal();
  };

  window.asignarTitularDirectoProg = (locId, progId) => {
    const loc = locutores.find((l) => l.id === locId);
    const p = programas.find((x) => x.id === progId);
    if (!loc || !p) return;
    const nuevoTurno = { id: p.id, inicio: p.inicio, fin: p.fin, dias: [...p.dias] };
    const checkCruce = verificarCruceTurnoLocutor(loc, nuevoTurno);
    if (checkCruce.cruce) {
      return mostrarToast(checkCruce.msg, true);
    }
    const eraSuplente = loc.rol === "Suplente";
    loc.programasId = (loc.programasId || []).filter((t) => t.id !== p.id);
    loc.programasId.push(nuevoTurno);
    loc.rol = "Titular";
    guardarTodo();
    $("modalAsignarTitularProg").classList.add("oculto");
    sincronizarScrollModal();
    refrescarVista();
    mostrarToast(
      eraSuplente
        ? `${loc.nombre} asignado(a) a "${p.nombre}" y ahora es Titular.`
        : `${loc.nombre} asignado(a) a "${p.nombre}".`
    );
  };

  $("btnAbrirModalPrograma").addEventListener("click", () => {
    $("programaId").value = "";
    $("formularioPrograma").reset();
    $("errorFormPrograma").classList.add("oculto");
    $("avisoSinCanalesProg")?.classList.toggle("oculto", canales.length > 0);
    poblarSelectCanales(canales[0]?.nombre || "");
    renderizarDias("diasPrograma", [1, 2, 3, 4, 5, 6]);
    $("tituloModalPrograma").textContent = "Crear Programa";
    $("modalPrograma").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("formularioPrograma").addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormPrograma");
    errEl.classList.add("oculto");

    const editId = $("programaId").value ? Number($("programaId").value) : null;
    const nombre = $("nombrePrograma").value.trim();
    const canal = $("selectCanalPrograma").value;
    const inicio = $("inicioHora").value;
    const fin = $("finHora").value;
    const dias = obtenerDias("diasPrograma");

    const faltantes = [];
    if (!nombre) faltantes.push("Nombre del programa");
    if (!canal) faltantes.push("Canal");
    if (!inicio) faltantes.push("Hora de inicio");
    if (!fin) faltantes.push("Hora de fin");
    if (dias.length === 0) faltantes.push("Días de transmisión");

    if (faltantes.length > 0) {
      const msg = `Completa los campos obligatorios: ${faltantes.join(", ")}.`;
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }
    const v = validarRangoHorario(inicio, fin);
    if (!v.valido) {
      errEl.textContent = v.msg;
      errEl.classList.remove("oculto");
      return mostrarToast(v.msg, true);
    }

    const candidato = { nombre, canal, inicio, fin, dias };
    const choque = programaChocaConOtro(candidato, editId);
    if (choque) {
      const msg = `Choque de horario con "${choque.nombre}" en ${canal}.`;
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    if (editId) {
      programas = programas.map((p) => (p.id === editId ? { id: editId, ...candidato } : p));
      relevos = relevos.map((r) =>
        r.programaId === editId
          ? { ...r, programaNombre: candidato.nombre, canal: candidato.canal }
          : r
      );
      mostrarToast("Programa actualizado.");
    } else {
      programas.push({ id: Date.now(), ...candidato });
      mostrarToast("Programa creado.");
    }
    guardarTodo();
    $("modalPrograma").classList.add("oculto");
    sincronizarScrollModal();
    refrescarVista();
  });

  // Presentadores
  $("btnAbrirModalLocutor").addEventListener("click", () => {
    $("locutorId").value = "";
    $("formularioLocutor").reset();
    $("errorFormLocutor").classList.add("oculto");
    $("tituloModalLocutor").textContent = "Crear Presentador";
    if ($("infoRolLocutorAuto")) {
      $("infoRolLocutorAuto").innerHTML =
        `<strong style="color:var(--advertencia);">Suplente</strong> — Todos los presentadores se crean como Suplente hasta que se les asigne un horario o programa.`;
    }
    $("modalLocutor").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("formularioLocutor").addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormLocutor");
    errEl.classList.add("oculto");

    const editId = $("locutorId").value ? Number($("locutorId").value) : null;
    const nombre = $("nombreLocutor").value.trim();
    if (!nombre) {
      const msg = "Completa los campos obligatorios: Nombre completo.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    if (locutores.some((l) => l.id !== editId && l.nombre.toLowerCase() === nombre.toLowerCase())) {
      const msg = "Ya existe un presentador con ese nombre.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    if (editId) {
      const prev = locutores.find((l) => l.id === editId);
      locutores = locutores.map((l) =>
        l.id === editId
          ? {
              ...l,
              nombre,
              rol: (l.programasId || []).length > 0 ? "Titular" : "Suplente",
            }
          : l
      );
      if (prev && prev.nombre !== nombre) {
        relevos = relevos.map((r) => ({
          ...r,
          titular: r.titular === prev.nombre ? nombre : r.titular,
          relevo: r.relevo === prev.nombre ? nombre : r.relevo,
        }));
      }
      mostrarToast("Presentador actualizado.");
    } else {
      locutores.push({ id: Date.now(), nombre, rol: "Suplente", programasId: [] });
      mostrarToast("Presentador creado como Suplente (pasará a Titular al asignarle un horario).");
    }
    guardarTodo();
    $("modalLocutor").classList.add("oculto");
    sincronizarScrollModal();
    refrescarVista();
  });

  $("btnEditarDesdePerfil").addEventListener("click", () => {
    const loc = locutores.find((l) => l.id === locutorPerfilId);
    if (!loc) return;
    $("errorFormLocutor").classList.add("oculto");
    $("locutorId").value = String(loc.id);
    $("nombreLocutor").value = loc.nombre;
    const rolAuto = (loc.programasId || []).length > 0 ? "Titular" : "Suplente";
    if ($("infoRolLocutorAuto")) {
      $("infoRolLocutorAuto").innerHTML =
        rolAuto === "Titular"
          ? `<strong style="color:var(--acento);">Titular</strong> — Tiene ${(loc.programasId || []).length} horario(s) asignado(s). Pasará a Suplente si se le quitan todos.`
          : `<strong style="color:var(--advertencia);">Suplente</strong> — Sin horarios asignados. Pasará a Titular en cuanto le asignes un turno.`;
    }
    $("tituloModalLocutor").textContent = "Editar Presentador";
    $("modalPerfil").classList.add("oculto");
    $("modalLocutor").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("btnEliminarLocutorPerfil").addEventListener("click", () => {
    const loc = locutores.find((l) => l.id === locutorPerfilId);
    if (!loc) return;
    $("modalPerfil").classList.add("oculto");
    const hoyStr = fechaLocal();
    const nomLower = loc.nombre.trim().toLowerCase();
    const cubiertosVigentes = relevos.filter(
      (r) => r.fecha >= hoyStr && r.estado === "Cubierto" && (r.relevo || "").trim().toLowerCase() === nomLower
    ).length;
    const pendientesPropios = relevos.filter(
      (r) => (r.estado === "Pendiente" || r.estado === "Sin cubrir") && (r.titular || "").trim().toLowerCase() === nomLower
    ).length;
    let detalle = `¿Eliminar a "${loc.nombre}" de la plantilla?`;
    if (cubiertosVigentes > 0 || pendientesPropios > 0) {
      detalle += ` Nota: tiene ${cubiertosVigentes} cobertura(s) futura(s)/hoy (que volverán a Pendiente) y ${pendientesPropios} relevo(s) pendiente(s) como titular.`;
    }
    pedirConfirmacion("Eliminar presentador", detalle, () => {
      locutores = locutores.filter((l) => l.id !== loc.id);
      if (cubiertosVigentes > 0) {
        relevos = relevos.map((r) =>
          r.fecha >= hoyStr && r.estado === "Cubierto" && (r.relevo || "").trim().toLowerCase() === nomLower
            ? { ...r, estado: "Pendiente", relevo: "" }
            : r
        );
      }
      guardarTodo();
      refrescarVista();
      mostrarToast(
        cubiertosVigentes > 0
          ? `Presentador eliminado. ${cubiertosVigentes} relevo(s) vigente(s) pasaron a Pendiente.`
          : "Presentador eliminado."
      );
    });
  });

  $("btnAnadirTurno").addEventListener("click", () => {
    const loc = locutores.find((l) => l.id === locutorPerfilId);
    if (!loc) return;
    $("errorFormTurno").classList.add("oculto");
    $("anadirLocutorId").value = String(loc.id);
    const select = $("selectProgramaTurno");
    const disponibles = programas.filter((p) => !loc.programasId.some((t) => t.id === p.id));
    select.innerHTML = `<option value="">Elige un programa...</option>`;
    disponibles.forEach((p) => {
      select.innerHTML += `<option value="${p.id}">${esc(p.nombre)} (${esc(p.canal)})</option>`;
    });
    $("contenedorHorasTurno").classList.add("oculto");
    $("modalPerfil").classList.add("oculto");
    $("modalAnadirTurno").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("selectProgramaTurno").addEventListener("change", () => {
    const p = programas.find((x) => String(x.id) === $("selectProgramaTurno").value);
    if (!p) {
      $("contenedorHorasTurno").classList.add("oculto");
      return;
    }
    $("horarioOriginalProg").textContent = rangoLegible(p.inicio, p.fin);
    if ($("diasOriginalProg")) $("diasOriginalProg").textContent = diasLegibles(p.dias);
    $("turnoInicioHora").value = p.inicio;
    $("turnoFinHora").value = p.fin;
    renderizarDias("diasTurno", p.dias);
    $("contenedorHorasTurno").classList.remove("oculto");
  });

  $("formularioAnadirTurno").addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormTurno");
    errEl.classList.add("oculto");

    const loc = locutores.find((l) => l.id === Number($("anadirLocutorId").value));
    const progId = Number($("selectProgramaTurno").value);
    const ini = $("turnoInicioHora").value;
    const fin = $("turnoFinHora").value;
    const dias = obtenerDias("diasTurno");

    const faltantes = [];
    if (!progId) faltantes.push("Programa");
    if (progId && !ini) faltantes.push("Hora de entrada");
    if (progId && !fin) faltantes.push("Hora de salida");
    if (progId && dias.length === 0) faltantes.push("Días asignados");

    if (!loc || faltantes.length > 0) {
      const msg = `Completa los campos obligatorios: ${faltantes.join(", ")}.`;
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }
    const v = validarRangoHorario(ini, fin);
    if (!v.valido) {
      errEl.textContent = v.msg;
      errEl.classList.remove("oculto");
      return mostrarToast(v.msg, true);
    }

    const progObj = programas.find((x) => x.id === progId);
    const nuevoTurno = { id: progId, inicio: ini, fin, dias };
    const dentroProg = validarTurnoDentroDePrograma(nuevoTurno, progObj);
    if (!dentroProg.valido) {
      errEl.textContent = dentroProg.msg;
      errEl.classList.remove("oculto");
      return mostrarToast(dentroProg.msg, true);
    }

    const checkCruce = verificarCruceTurnoLocutor(loc, nuevoTurno);
    if (checkCruce.cruce) {
      errEl.textContent = checkCruce.msg;
      errEl.classList.remove("oculto");
      return mostrarToast(checkCruce.msg, true);
    }

    const eraSuplente = loc.rol === "Suplente";
    loc.programasId = (loc.programasId || []).filter((t) => t.id !== progId);
    loc.programasId.push(nuevoTurno);
    loc.rol = "Titular";
    guardarTodo();
    $("modalAnadirTurno").classList.add("oculto");
    abrirPerfil(loc.id);
    refrescarVista();
    mostrarToast(
      eraSuplente
        ? "Turno asignado. El presentador ahora es Titular."
        : "Turno asignado."
    );
  });

  // Filtros de Presentadores
  ["filtroNombreLocutor", "filtroRolLocutor", "filtroProgramaLocutor"].forEach((id) => {
    $(id).addEventListener("input", mostrarLocutores);
    $(id).addEventListener("change", mostrarLocutores);
  });
  if ($("btnSoloConRelevoHoyLocutores")) {
    $("btnSoloConRelevoHoyLocutores").addEventListener("click", () => {
      soloConRelevoHoyLocutores = !soloConRelevoHoyLocutores;
      mostrarLocutores();
    });
  }
  if ($("grupoFiltroTitularModo")) {
    $("grupoFiltroTitularModo").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-modo]");
      if (!btn) return;
      filtroTitularModo = btn.getAttribute("data-modo") || "todos";
      actualizarSelectsLocutoresModalRelevo();
    });
  }

  // Relevos: abrir modal y eventos reactivos del formulario
  $("btnAbrirModalRelevo").addEventListener("click", abrirModalRelevoNuevo);

  $("btnAbrirModalDirectora")?.addEventListener("click", () => {
    inicializarFormularioDirectora();
    $("modalDirectora")?.classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("btnCerrarModalDirectora")?.addEventListener("click", () => {
    $("modalDirectora")?.classList.add("oculto");
    sincronizarScrollModal();
  });

  $("fechaRelevo").addEventListener("change", () => {
    const f = $("fechaRelevo").value;
    const progsConRelevo = obtenerProgramasConRelevoEnFecha(f, $("relevoEditId").value);

    // Si el programa actual ya tiene relevo en la nueva fecha, resetearlo para que no se duplique
    if (!$("relevoEditId").value && $("programaRelevo").value && progsConRelevo.has(Number($("programaRelevo").value))) {
      $("programaRelevo").value = "";
      $("relevoInicio").value = "";
      $("relevoFin").value = "";
    }

    forzarProgramaManualModal = false;
    poblarSelectProgramasRelevo($("programaRelevo").value, $("canalRelevo") ? $("canalRelevo").value : "");

    if (!$("relevoEditId").value && $("titular").value.trim()) {
      const dObj = parseFechaLocal(f);
      const diaNuevo = Number.isNaN(dObj.getTime()) ? new Date().getDay() : dObj.getDay();
      const turnos = getTurnosTitularEnDia($("titular").value, diaNuevo);
      const turnosLibres = turnos.filter((t) => !progsConRelevo.has(t.prog.id));
      const targetTurno = turnosLibres.length > 0 ? turnosLibres[0] : turnos[0];
      if (targetTurno) {
        seleccionarTurnoTitularForm(
          targetTurno.prog.id,
          targetTurno.turno.inicio || targetTurno.prog.inicio,
          targetTurno.turno.fin || targetTurno.prog.fin
        );
        return;
      }
      $("programaRelevo").value = "";
      $("relevoInicio").value = "";
      $("relevoFin").value = "";
    }
    actualizarDiaYCoincidenciasModalRelevo();
  });

  // Botones de fecha rápida
  if ($("btnFechaHoy")) {
    $("btnFechaHoy").addEventListener("click", () => {
      $("fechaRelevo").value = fechaLocal();
      $("fechaRelevo").dispatchEvent(new Event("change"));
    });
  }
  if ($("btnFechaManana")) {
    $("btnFechaManana").addEventListener("click", () => {
      $("fechaRelevo").value = fechaLocal(new Date(Date.now() + 86400000));
      $("fechaRelevo").dispatchEvent(new Event("change"));
    });
  }
  if ($("btnFechaPasado")) {
    $("btnFechaPasado").addEventListener("click", () => {
      $("fechaRelevo").value = fechaLocal(new Date(Date.now() + 172800000));
      $("fechaRelevo").dispatchEvent(new Event("change"));
    });
  }

  // Toggle de ocultar programas ya relevados
  if ($("checkOcultarRelevados")) {
    $("checkOcultarRelevados").addEventListener("change", () => {
      poblarSelectProgramasRelevo($("programaRelevo").value, $("canalRelevo") ? $("canalRelevo").value : "");
      actualizarDiaYCoincidenciasModalRelevo();
    });
  }

  // Botones de motivo rápido en 1 toque (delegación de eventos)
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-motivo-rapido");
    if (!btn) return;
    const mot = btn.getAttribute("data-motivo");
    if (mot && $("motivoTipo")) {
      $("motivoTipo").value = mot;
      $("campoMotivoOtro").classList.toggle("oculto", mot !== "Otro");
      // Actualizar estados visuales
      document.querySelectorAll(".btn-motivo-rapido").forEach(b => b.classList.remove("activo", "active"));
      btn.classList.add("activo");
      actualizarDiaYCoincidenciasModalRelevo();
    }
  });

  $("checkMultiDiaRelevo").addEventListener("change", actualizarDiaYCoincidenciasModalRelevo);
  $("fechaFinRelevo").addEventListener("change", actualizarDiaYCoincidenciasModalRelevo);

  if ($("canalRelevo")) {
    $("canalRelevo").addEventListener("change", () => {
      const canalNuevo = $("canalRelevo").value;
      const titularClean = $("titular").value.trim().toLowerCase();
      const titularObj = titularClean ? locutores.find((l) => l.nombre.trim().toLowerCase() === titularClean) : null;

      // Si hay un titular seleccionado que no pertenece al nuevo canal, limpiar titular
      if (titularObj) {
        const progsTitular = (titularObj.programasId || [])
          .map((t) => programas.find((x) => x.id === t.id))
          .filter(Boolean);
        const canalesTitular = Array.from(new Set(progsTitular.map((p) => p.canal).filter(Boolean)));
        if (canalesTitular.length > 0 && canalNuevo && !canalesTitular.includes(canalNuevo)) {
          $("titular").value = "";
          sincronizarSelectRapido("selectTitularRapido", "");
          $("programaRelevo").value = "";
          $("relevoInicio").value = "";
          $("relevoFin").value = "";
        }
      }

      const fechaObj = parseFechaLocal($("fechaRelevo").value);
      const diaSel = Number.isNaN(fechaObj.getTime()) ? new Date().getDay() : fechaObj.getDay();
      const actualId = $("programaRelevo").value;
      const actualPertenece = programas.some(
        (p) => String(p.id) === actualId && (!canalNuevo || p.canal === canalNuevo)
      );
      if (!canalNuevo) {
        poblarSelectProgramasRelevo(actualId, "");
      } else if (!actualPertenece) {
        let progsCanalDia = programas
          .filter((p) => p.canal === canalNuevo && p.dias.includes(diaSel))
          .sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));
        
        const ocultar = $("checkOcultarRelevados") ? $("checkOcultarRelevados").checked : true;
        if (ocultar) {
          const progsOcupados = obtenerProgramasConRelevoEnFecha($("fechaRelevo").value, $("relevoEditId").value);
          progsCanalDia = progsCanalDia.filter((p) => !progsOcupados.has(p.id));
        }

        if (progsCanalDia.length === 1) {
          poblarSelectProgramasRelevo(String(progsCanalDia[0].id), canalNuevo);
          $("relevoInicio").value = progsCanalDia[0].inicio;
          $("relevoFin").value = progsCanalDia[0].fin;
        } else {
          poblarSelectProgramasRelevo("", canalNuevo);
          $("relevoInicio").value = "";
          $("relevoFin").value = "";
        }
      } else {
        poblarSelectProgramasRelevo(actualId, canalNuevo);
      }
      actualizarDiaYCoincidenciasModalRelevo();
    });
  }

  const aplicarHorasReactivo = () => {
    const ini = $("relevoInicio") ? $("relevoInicio").value : "";
    const fin = $("relevoFin") ? $("relevoFin").value : "";
    const editId = $("relevoEditId") ? $("relevoEditId").value : "";
    const titClean = $("titular") ? $("titular").value.trim().toLowerCase() : "";
    const titObj = titClean ? locutores.find((l) => l.nombre.trim().toLowerCase() === titClean) : null;
    if (!editId && titObj && !forzarProgramaManualModal && ini && fin) {
      const fObj = parseFechaLocal($("fechaRelevo").value);
      const diaSel = Number.isNaN(fObj.getTime()) ? new Date().getDay() : fObj.getDay();
      const turnosHoy = getTurnosTitularEnDia(titObj.nombre, diaSel);
      const todosTitular = (titObj.programasId || [])
        .map((t) => {
          const p = programas.find((x) => x.id === t.id);
          return p ? { turno: t, prog: p } : null;
        })
        .filter(Boolean);
      const candidatos = turnosHoy.length > 0 ? turnosHoy : todosTitular;
      const match = coincidirProgramaPorHorasModal(ini, fin, candidatos);
      if (match) {
        poblarSelectCanalesRelevo(match.prog.canal);
        if ($("canalRelevo")) $("canalRelevo").value = match.prog.canal;
        poblarSelectProgramasRelevo(String(match.prog.id), match.prog.canal);
        if ($("programaRelevo")) $("programaRelevo").value = String(match.prog.id);
      }
    }
    actualizarDiaYCoincidenciasModalRelevo();
  };

  let ultimoTitularMatchId = null;

  const aplicarTitularReactivo = () => {
    forzarProgramaManualModal = false;
    mostrarEditarProgramaHoraModal = false;
    sincronizarSelectRapido("selectTitularRapido", $("titular").value);
    const titularClean = $("titular").value.trim().toLowerCase();
    const titularObj = titularClean ? locutores.find((l) => l.nombre.trim().toLowerCase() === titularClean) : null;
    const habiaTitularAntes = Boolean(ultimoTitularMatchId);
    ultimoTitularMatchId = titularObj ? titularObj.id : null;

    if (!$("relevoEditId").value && titularObj) {
      const fObj = parseFechaLocal($("fechaRelevo").value);
      const diaSel = Number.isNaN(fObj.getTime()) ? new Date().getDay() : fObj.getDay();
      const progsConRelevo = obtenerProgramasConRelevoEnFecha($("fechaRelevo").value, $("relevoEditId").value);

      // Canales a los que está asignado este titular
      const progsTitular = (titularObj.programasId || [])
        .map((t) => programas.find((x) => x.id === t.id))
        .filter(Boolean);
      const canalesTitular = Array.from(new Set(progsTitular.map((p) => p.canal).filter(Boolean)));

      if (progsTitular.length === 0) {
        poblarSelectCanalesRelevo("");
        $("canalRelevo").value = "";
        poblarSelectProgramasRelevo("", "");
        $("programaRelevo").value = "";
        $("relevoInicio").value = "";
        $("relevoFin").value = "";
        actualizarDiaYCoincidenciasModalRelevo();
        return;
      }

      let canalActual = $("canalRelevo") ? $("canalRelevo").value : "";
      if (canalesTitular.length === 1 || (canalesTitular.length > 0 && !canalesTitular.includes(canalActual))) {
        canalActual = canalesTitular[0] || "";
      }

      poblarSelectCanalesRelevo(canalActual);
      poblarSelectProgramasRelevo($("programaRelevo").value, canalActual);

      const turnos = getTurnosTitularEnDia($("titular").value, diaSel);
      const turnosCanal = canalActual ? turnos.filter((t) => t.prog.canal === canalActual) : turnos;
      const candidatos = turnosCanal.length > 0 ? turnosCanal : turnos;

      // Si ya escribió horas antes de elegir al titular, empatar automáticamente ese programa
      const iniActual = $("relevoInicio") ? $("relevoInicio").value : "";
      const finActual = $("relevoFin") ? $("relevoFin").value : "";
      if (!habiaTitularAntes && iniActual && finActual && candidatos.length > 0) {
        const matchHora = coincidirProgramaPorHorasModal(iniActual, finActual, candidatos);
        if (matchHora) {
          poblarSelectCanalesRelevo(matchHora.prog.canal);
          $("canalRelevo").value = matchHora.prog.canal;
          poblarSelectProgramasRelevo(String(matchHora.prog.id), matchHora.prog.canal);
          $("programaRelevo").value = String(matchHora.prog.id);
          actualizarDiaYCoincidenciasModalRelevo();
          return;
        }
      }

      const turnosLibres = candidatos.filter((t) => !progsConRelevo.has(t.prog.id));
      const targetTurno = turnosLibres.length > 0 ? turnosLibres[0] : candidatos[0];

      if (targetTurno) {
        seleccionarTurnoTitularForm(
          targetTurno.prog.id,
          targetTurno.turno.inicio || targetTurno.prog.inicio,
          targetTurno.turno.fin || targetTurno.prog.fin
        );
        return;
      }

      $("programaRelevo").value = "";
      $("relevoInicio").value = "";
      $("relevoFin").value = "";
    } else if (!titularClean && !$("relevoEditId").value) {
      poblarSelectCanalesRelevo("");
      $("canalRelevo").value = "";
      poblarSelectProgramasRelevo("", "");
      $("programaRelevo").value = "";
      $("relevoInicio").value = "";
      $("relevoFin").value = "";
    }
    actualizarDiaYCoincidenciasModalRelevo();
  };

  $("titular").addEventListener("input", aplicarTitularReactivo);
  $("selectTitularRapido").addEventListener("change", () => {
    const val = $("selectTitularRapido").value;
    $("titular").value = val;
    aplicarTitularReactivo();
  });
  $("btnCambiarHorarioRelevo")?.addEventListener("click", () => {
    mostrarEditarProgramaHoraModal = !mostrarEditarProgramaHoraModal;
    actualizarDiaYCoincidenciasModalRelevo();
  });
  $("inputCubrirManual").addEventListener("input", () => {
    sincronizarSelectRapido("selectCubrirManualRapido", $("inputCubrirManual").value);
  });
  $("selectCubrirManualRapido").addEventListener("change", () => {
    const val = $("selectCubrirManualRapido").value;
    if (val) $("inputCubrirManual").value = val;
  });
  $("relevoInicio").addEventListener("input", aplicarHorasReactivo);
  $("relevoInicio").addEventListener("change", aplicarHorasReactivo);
  $("relevoFin").addEventListener("input", aplicarHorasReactivo);
  $("relevoFin").addEventListener("change", aplicarHorasReactivo);

  $("btnSemanaAnterior").addEventListener("click", () => {
    semanaCalendarioOffset -= 1;
    renderizarCalendarioSemanal();
  });
  $("btnSemanaHoy").addEventListener("click", () => {
    semanaCalendarioOffset = 0;
    renderizarCalendarioSemanal();
  });
  $("btnSemanaSiguiente").addEventListener("click", () => {
    semanaCalendarioOffset += 1;
    renderizarCalendarioSemanal();
  });

  // Buscador de disponibilidad ("¿Quién está libre?")
  const ponerHoraDispAhora = () => {
    const ahora = new Date();
    const iniMin = ahora.getHours() * 60 + ahora.getMinutes();
    const finMin = Math.min(23 * 60 + 59, iniMin + 120);
    $("dispFecha").value = fechaLocal(ahora);
    $("dispInicio").value = minutosAHora24(iniMin);
    $("dispFin").value = minutosAHora24(finMin);
    actualizarBuscadorDisponibilidad();
  };
  ponerHoraDispAhora();
  $("btnDispAhora").addEventListener("click", ponerHoraDispAhora);
  ["dispFecha", "dispInicio", "dispFin"].forEach((id) => {
    $(id).addEventListener("change", actualizarBuscadorDisponibilidad);
    $(id).addEventListener("input", actualizarBuscadorDisponibilidad);
  });

  // Parte Diario WhatsApp (1 clic)
  $("btnParteDiario").addEventListener("click", async () => {
    const hoy = fechaLocal();
    const deHoy = [...relevos]
      .filter((r) => r.fecha === hoy)
      .sort((a, b) => (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0));

    if (deHoy.length === 0) return mostrarToast("No hay relevos programados para hoy.", true);

    const cubiertos = deHoy.filter((r) => r.estado === "Cubierto");
    const urgentes = deHoy.filter((r) => r.estado !== "Cubierto");
    const lineas = [
      `*PARTE DIARIO ONDA VIVA — ${hoy} (${nombreDia(new Date().getDay())})*`,
      `Total hoy: ${deHoy.length} | Cubiertos: ${cubiertos.length} | Por cubrir: ${urgentes.length}`,
      "",
    ];
    if (urgentes.length > 0) {
      lineas.push("⚠️ *PENDIENTES / SIN CUBRIR:*");
      urgentes.forEach((r) => {
        lineas.push(`• [${r.estado}] ${r.programaNombre} (${rangoLegible(r.inicio, r.fin)}) — Sale: ${r.titular}`);
      });
      lineas.push("");
    }
    if (cubiertos.length > 0) {
      lineas.push("✅ *CUBIERTOS:*");
      cubiertos.forEach((r) => {
        lineas.push(`• ${r.programaNombre} (${rangoLegible(r.inicio, r.fin)}) — ${r.titular} → ${r.relevo}`);
      });
    }
    const texto = lineas.join("\n");
    await copiarTextoPortapapeles(texto);
    mostrarToast("Parte diario de hoy copiado para WhatsApp / Cabina.");
  });

  $("programaRelevo").addEventListener("change", () => {
    const p = programas.find((x) => String(x.id) === $("programaRelevo").value);
    if (p) {
      if ($("canalRelevo")) {
        poblarSelectCanalesRelevo(p.canal);
        $("canalRelevo").value = p.canal;
        poblarSelectProgramasRelevo(String(p.id), p.canal);
      }
      $("relevoInicio").value = p.inicio;
      $("relevoFin").value = p.fin;
      if (!$("relevoEditId").value) {
        const titVal = $("titular").value.trim().toLowerCase();
        const titObj = titVal
          ? locutores.find((l) => l.nombre.trim().toLowerCase() === titVal)
          : null;
        const pertenece = titObj && (titObj.programasId || []).some((t) => t.id === p.id);
        if (!titVal || !pertenece) {
          const fechaObj = parseFechaLocal($("fechaRelevo").value);
          const diaSel = Number.isNaN(fechaObj.getTime()) ? new Date().getDay() : fechaObj.getDay();
          const tit = buscarTitularPrincipalDePrograma(p.id, diaSel);
          $("titular").value = tit ? tit.nombre : "";
          sincronizarSelectRapido("selectTitularRapido", $("titular").value);
        }
      }
    } else if (!$("relevoEditId").value) {
      $("relevoInicio").value = "";
      $("relevoFin").value = "";
    }
    actualizarDiaYCoincidenciasModalRelevo();
  });

  $("motivoTipo").addEventListener("change", () => {
    $("campoMotivoOtro").classList.toggle("oculto", $("motivoTipo").value !== "Otro");
  });

  const ejecutarGuardarRelevo = ({
    editId,
    fechasObjetivo,
    prog,
    estado,
    inicio,
    fin,
    titular,
    relevo,
    motivo,
    observaciones,
    checklist,
  }) => {
    const hoyStr = fechaLocal();
    const estadoFinal = relevo && estado === "Pendiente" ? "Cubierto" : estado;
    const baseId = Date.now();

    if (!editId && fechasObjetivo.length > 1) {
      fechasObjetivo.forEach((f, idx) => {
        const fObj = parseFechaLocal(f);
        relevos.push({
          id: baseId + idx,
          programaId: prog.id,
          programaNombre: prog.nombre,
          canal: prog.canal,
          inicio,
          fin,
          fecha: f,
          dia: Number.isNaN(fObj.getTime()) ? new Date().getDay() : fObj.getDay(),
          titular,
          relevo: estadoFinal === "Sin cubrir" ? "" : relevo,
          motivo,
          estado: estadoFinal,
          observaciones,
          audioNota: audioNotaActual,
          audioDuracion: audioDuracionActual,
          checklist: estadoFinal === "Cubierto" ? { ...checklist } : crearChecklistVacio(),
        });
      });
      const tienePasadas = fechasObjetivo.some((f) => f < hoyStr);
      mostrarToast(
        tienePasadas
          ? `${fechasObjetivo.length} relevo(s) registrado(s) (incluye fechas anteriores como registro).`
          : `${fechasObjetivo.length} relevo(s) registrado(s).`
      );
    } else {
      const f = fechasObjetivo[0];
      const fechaObj = parseFechaLocal(f);
      const esAnterior = Boolean(f && f < hoyStr);
      const registro = {
        id: editId || baseId,
        programaId: prog.id,
        programaNombre: prog.nombre,
        canal: prog.canal,
        inicio,
        fin,
        fecha: f,
        dia: Number.isNaN(fechaObj.getTime()) ? new Date().getDay() : fechaObj.getDay(),
        titular,
        relevo: estadoFinal === "Sin cubrir" ? "" : relevo,
        motivo,
        estado: estadoFinal,
        observaciones,
        audioNota: audioNotaActual,
        audioDuracion: audioDuracionActual,
        checklist: estadoFinal === "Cubierto" ? { ...checklist } : crearChecklistVacio(),
      };
      if (editId) {
        relevos = relevos.map((x) => (x.id === editId ? registro : x));
        mostrarToast(esAnterior ? "Relevo anterior actualizado como registro." : "Relevo actualizado.");
      } else {
        relevos.push(registro);
        mostrarToast(esAnterior ? "Relevo anterior guardado solo como registro." : "Relevo registrado.");
      }
    }

    guardarTodo();
    $("modalRelevo").classList.add("oculto");
    sincronizarScrollModal();
    refrescarVista();
  };

  const confirmarFechaAnteriorYGuardar = (payload) => {
    const hoyStr = fechaLocal();
    const pasadas = payload.fechasObjetivo.filter((f) => f < hoyStr);
    if (pasadas.length > 0) {
      const msg =
        payload.fechasObjetivo.length > 1
          ? `${pasadas.length} de las ${payload.fechasObjetivo.length} fechas seleccionadas son anteriores a hoy y solo se guardarán como registro histórico. ¿Deseas guardarlas?`
          : `Este relevo fue anterior (${pasadas[0]}); solo se va a guardar como registro histórico. ¿Deseas guardarlo?`;
      pedirConfirmacion(
        "Relevo con fecha anterior",
        msg,
        () => ejecutarGuardarRelevo(payload),
        "Guardar como registro"
      );
      return;
    }
    ejecutarGuardarRelevo(payload);
  };

  $("formularioRelevo").addEventListener("submit", (e) => {
    e.preventDefault();
    const errEl = $("errorFormRelevo");
    errEl.classList.add("oculto");

    const editId = $("relevoEditId").value ? Number($("relevoEditId").value) : null;
    const fecha = $("fechaRelevo").value;
    const multiDia = !editId && $("checkMultiDiaRelevo").checked;
    const fechaFin = $("fechaFinRelevo").value;
    const prog = programas.find((p) => String(p.id) === $("programaRelevo").value);
    const estado = editId ? estadoEdicionModal : "Pendiente";
    const relevo = editId ? relevoEdicionModal.trim() : "";
    const inicio = $("relevoInicio").value;
    const fin = $("relevoFin").value;
    const titular = $("titular").value.trim();
    const motivoTipoVal = $("motivoTipo").value;
    const motivoOtroVal = $("motivoOtro").value.trim();
    const motivo = motivoTipoVal === "Otro" ? motivoOtroVal : motivoTipoVal;
    const observaciones = $("observacionesRelevo").value.trim();

    const titularMatchSub = titular
      ? locutores.find((l) => l.nombre.trim().toLowerCase() === titular.toLowerCase()) || null
      : null;
    if (titularMatchSub && !editId && !prog && !forzarProgramaManualModal && (titularMatchSub.programasId || []).length === 0) {
      const msg = `${titularMatchSub.nombre} (${titularMatchSub.rol}) no tiene programas ni canales asignados, por lo que no necesita relevo. Si quieres que cubra un turno pendiente, usa el botón Cubrir sobre ese turno o elige un programa manualmente.`;
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    const faltantes = [];
    if (!fecha) faltantes.push("Fecha");
    if (multiDia && !fechaFin) faltantes.push("Fecha de fin");
    if (!prog) faltantes.push("Programa");
    if (!inicio) faltantes.push("Hora de inicio");
    if (!fin) faltantes.push("Hora de fin");
    if (!titular) faltantes.push("Presentador que falta");
    if (!motivoTipoVal) faltantes.push("Motivo");
    if (motivoTipoVal === "Otro" && !motivoOtroVal) faltantes.push("Especificación del motivo");

    if (faltantes.length > 0) {
      const msg = `Completa los campos obligatorios: ${faltantes.join(", ")}.`;
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    const v = validarRangoHorario(inicio, fin);
    if (!v.valido) {
      errEl.textContent = v.msg;
      errEl.classList.remove("oculto");
      return mostrarToast(v.msg, true);
    }

    let fechasObjetivo = [fecha];
    if (multiDia) {
      if (fechaFin < fecha) {
        const msg = "La fecha de fin no puede ser anterior a la fecha inicial.";
        errEl.textContent = msg;
        errEl.classList.remove("oculto");
        return mostrarToast(msg, true);
      }
      fechasObjetivo = generarFechasEnRango(fecha, fechaFin, prog.dias);
      if (fechasObjetivo.length === 0) {
        const msg = "Ningún día en ese rango coincide con los días de emisión del programa.";
        errEl.textContent = msg;
        errEl.classList.remove("oculto");
        return mostrarToast(msg, true);
      }
    }

    if (estado !== "Sin cubrir" && relevo && titular.toLowerCase() === relevo.toLowerCase()) {
      const msg = "El titular y el relevo no pueden ser la misma persona.";
      errEl.textContent = msg;
      errEl.classList.remove("oculto");
      return mostrarToast(msg, true);
    }

    let nombreRelevoFinal = estado === "Sin cubrir" ? "" : relevo;
    if (relevo && estado !== "Sin cubrir") {
      const relObj = locutores.find((l) => l.nombre.trim().toLowerCase() === relevo.toLowerCase());
      if (relObj) {
        nombreRelevoFinal = relObj.nombre;
      }
    }

    for (const f of fechasObjetivo) {
      const checkCruce = validarCrucesRelevo({
        prog,
        fecha: f,
        inicio,
        fin,
        titular,
        relevo: nombreRelevoFinal,
        estado,
        ignorarId: editId,
      });
      if (checkCruce.cruce) {
        errEl.textContent = checkCruce.msg;
        errEl.classList.remove("oculto");
        return mostrarToast(checkCruce.msg, true);
      }
    }

    const estadoNormalizado =
      nombreRelevoFinal && estado === "Pendiente"
        ? "Cubierto"
        : estado !== "Cubierto"
        ? estado
        : "Cubierto";
    const relevoNormalizado = estadoNormalizado === "Cubierto" ? nombreRelevoFinal : "";

    const payload = {
      editId,
      fechasObjetivo,
      prog,
      estado: estadoNormalizado,
      inicio,
      fin,
      titular,
      relevo: relevoNormalizado,
      motivo,
      observaciones,
      checklist: leerChecklistModal(),
    };

    confirmarFechaAnteriorYGuardar(payload);
  });

  $("btnConfirmarCubrir").addEventListener("click", () => window.confirmarCubrir(""));
  $("btnEditarDesdeCubrir")?.addEventListener("click", () => {
    if (!relevoCubrirId) return;
    const idEdit = relevoCubrirId;
    $("modalCubrirRelevo").classList.add("oculto");
    sincronizarScrollModal();
    window.editarRelevo(idEdit);
  });
  $("btnVolverSinCubrirModal").addEventListener("click", () => {
    if (relevoCubrirId) window.volverSinCubrir(relevoCubrirId, true);
  });

  // Filtros del historial de relevos
  ["buscador", "filtroLocutor", "filtroPrograma", "filtroEstado"].forEach((id) => {
    $(id).addEventListener("input", mostrarRelevos);
    $(id).addEventListener("change", mostrarRelevos);
  });

  const validarRangoFechasFiltro = (origen) => {
    const desdeEl = $("filtroFechaDesde");
    const hastaEl = $("filtroFechaHasta");
    const desde = desdeEl.value;
    const hasta = hastaEl.value;

    if (desde && hasta && desde > hasta) {
      if (origen === "desde") {
        hastaEl.value = desde;
        mostrarToast('La fecha "Hasta" se ajustó para no ser anterior a "Desde".', true);
      } else {
        hastaEl.value = desde;
        mostrarToast('La fecha "Hasta" no puede ser anterior a la fecha "Desde".', true);
      }
    }
    desdeEl.max = hastaEl.value || "";
    hastaEl.min = desdeEl.value || "";
    mostrarRelevos();
  };

  $("filtroFechaDesde").addEventListener("change", () => validarRangoFechasFiltro("desde"));
  $("filtroFechaHasta").addEventListener("change", () => validarRangoFechasFiltro("hasta"));

  if ($("btnSoloConRelevoHoyHistorial")) {
    $("btnSoloConRelevoHoyHistorial").addEventListener("click", () => {
      soloConRelevoHoyHistorial = !soloConRelevoHoyHistorial;
      mostrarRelevos();
    });
  }

  $("btnLimpiarFiltros").addEventListener("click", () => {
    $("buscador").value = "";
    $("filtroLocutor").value = "";
    $("filtroPrograma").value = "";
    $("filtroEstado").value = "";
    $("filtroFechaDesde").value = "";
    $("filtroFechaDesde").max = "";
    $("filtroFechaHasta").value = "";
    $("filtroFechaHasta").min = "";
    soloConRelevoHoyHistorial = false;
    mostrarRelevos();
  });

  $("filtroMesResumen").addEventListener("change", () => {
    actualizarResumenMensual();
    dibujarGraficas();
  });

  // Exportar Excel (.xlsx) con Calendario Visual + Detalle Quién/Por Qué + Equidad
  $("btnExportarExcel").addEventListener("click", () => {
    if (relevos.length === 0) return mostrarToast("No hay relevos para exportar.", true);
    const mes = $("filtroMesResumen")?.value || mesLocal();
    const info = exportarCalendarioExcelXLSX({
      mes,
      relevosCalendario: relevos,
      relevosDetalle: obtenerRelevosFiltrados(),
      locutores,
    });
    mostrarToast(`Calendario Excel (.xlsx) de ${info.mesMostrado} descargado.`);
  });

  // Reporte / Acta Mensual PDF / Imprimir
  const renderizarActaMensual = () => {
    const mes = $("reporteMes")?.value || $("filtroMesResumen").value || mesLocal();
    const canalSel = $("reporteCanal")?.value || "";
    const lista = [...relevos]
      .filter(
        (r) =>
          String(r.fecha || "").startsWith(mes) &&
          (!canalSel || r.canal === canalSel)
      )
      .sort(
        (a, b) =>
          a.fecha.localeCompare(b.fecha) ||
          (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0)
      );

    const cubiertos = lista.filter((r) => r.estado === "Cubierto").length;
    const pendientes = lista.length - cubiertos;
    const porcentaje = lista.length > 0 ? Math.round((cubiertos / lista.length) * 100) : 100;
    const horasTotales = lista
      .filter((r) => r.estado === "Cubierto" && r.relevo)
      .reduce((acc, r) => acc + duracionHoras(r.inicio, r.fin), 0);

    const motivosMap = {};
    lista.forEach((r) => {
      const m = (r.motivo || "Sin especificar").trim();
      motivosMap[m] = (motivosMap[m] || 0) + 1;
    });
    const motivos = Object.entries(motivosMap).sort((a, b) => b[1] - a[1]);

    const presMap = {};
    lista.forEach((r) => {
      if (r.titular) {
        if (!presMap[r.titular]) presMap[r.titular] = { cubrio: 0, relevado: 0, horas: 0 };
        presMap[r.titular].relevado += 1;
      }
      if (r.estado === "Cubierto" && r.relevo) {
        if (!presMap[r.relevo]) presMap[r.relevo] = { cubrio: 0, relevado: 0, horas: 0 };
        presMap[r.relevo].cubrio += 1;
        presMap[r.relevo].horas += duracionHoras(r.inicio, r.fin);
      }
    });
    const porPresentador = Object.entries(presMap)
      .map(([nombre, d]) => ({
        nombre,
        cubrio: d.cubrio,
        relevado: d.relevado,
        horas: d.horas,
        saldo: d.cubrio - d.relevado,
      }))
      .sort((a, b) => b.horas - a.horas || b.saldo - a.saldo);

    const etiquetaCanal = canalSel || "Todos los canales";
    $("tituloReporteMes").textContent = `Acta Mensual de Relevos · ${mes}`;

    const cuerpoActaHTML = `
      <p style="font-size:0.82rem;color:var(--texto-muted);margin-bottom:0.85rem;">
        Emisora: <strong>Onda Viva (Colegio Monterrosales)</strong> · Periodo: <strong>${esc(mes)}</strong> · Canal: <strong>${esc(etiquetaCanal)}</strong> · Generado: <strong>${esc(fechaLocal())}</strong>
      </p>

      <div class="acta-kpis">
        <div class="acta-kpi"><span>Total Relevos</span><strong>${lista.length}</strong></div>
        <div class="acta-kpi"><span>Cobertura</span><strong style="color:var(--exito);">${porcentaje}% (${cubiertos})</strong></div>
        <div class="acta-kpi"><span>Pendientes / S.C.</span><strong style="color:var(--advertencia);">${pendientes}</strong></div>
        <div class="acta-kpi"><span>Horas al Aire</span><strong style="color:var(--acento);">${horasTotales.toFixed(1)}h</strong></div>
      </div>

      ${
        motivos.length > 0
          ? `<h4 class="acta-seccion-titulo">Desglose por Motivo</h4>
             <div class="acta-motivos">
               ${motivos.map(([m, c]) => `<span class="acta-motivo-chip">${esc(m)}: <strong>${c}</strong></span>`).join("")}
             </div>`
          : ""
      }

      ${
        porPresentador.length > 0
          ? `<h4 class="acta-seccion-titulo">Resumen por Presentador</h4>
             <div style="overflow-x:auto;margin-bottom:1rem;">
               <table class="tabla-reporte">
                 <thead>
                   <tr><th>Presentador</th><th>Cubrió</th><th>Fue relevado</th><th>Horas al aire</th><th>Saldo</th></tr>
                 </thead>
                 <tbody>
                   ${porPresentador
                     .map(
                       (p) => `<tr>
                         <td><strong>${esc(p.nombre)}</strong></td>
                         <td class="mono">${p.cubrio}</td>
                         <td class="mono">${p.relevado}</td>
                         <td class="mono">${p.horas.toFixed(1)}h</td>
                         <td class="mono">${p.saldo > 0 ? "+" : ""}${p.saldo}</td>
                       </tr>`
                     )
                     .join("")}
                 </tbody>
               </table>
             </div>`
          : ""
      }

      <h4 class="acta-seccion-titulo">Detalle Completo de Bitácora</h4>
      <div style="overflow-x:auto;">
        <table class="tabla-reporte">
          <thead>
            <tr>
              <th>Fecha</th><th>Programa</th><th>Canal</th><th>Horario</th><th>Titular</th>
              <th>Relevo</th><th>Cabina</th><th>Motivo</th><th>Estado</th><th>Observaciones</th>
            </tr>
          </thead>
          <tbody>
            ${
              lista.length === 0
                ? `<tr><td colspan="10" style="text-align:center;">No hay relevos en ${esc(mes)} (${esc(etiquetaCanal)}).</td></tr>`
                : lista
                    .map((r) => {
                      const chk = contarChecklistListos(r.checklist);
                      return `
                      <tr>
                        <td class="mono">${esc(r.fecha)}</td>
                        <td>${esc(r.programaNombre)}</td>
                        <td>${esc(r.canal)}</td>
                        <td class="mono">${rangoLegible(r.inicio, r.fin)}</td>
                        <td>${esc(r.titular)}</td>
                        <td>${esc(r.relevo || "Sin asignar")}</td>
                        <td class="mono">${chk.listos}/${chk.total}</td>
                        <td>${esc(r.motivo || "—")}</td>
                        <td>${esc(r.estado)}</td>
                        <td>${esc(r.observaciones || "—")}</td>
                      </tr>`;
                    })
                    .join("")
            }
          </tbody>
        </table>
      </div>

      <div class="acta-firmas">
        <div>
          <div class="acta-firma-linea">Coordinación de Emisora · Onda Viva</div>
        </div>
        <div>
          <div class="acta-firma-linea">Dirección Académica · Colegio Monterrosales</div>
        </div>
      </div>`;

    $("contenidoReporteModal").innerHTML = cuerpoActaHTML;
    $("areaImpresion").classList.remove("no-print");
    $("areaImpresion").innerHTML = `<h1>Acta Mensual de Relevos · Onda Viva (${esc(mes)})</h1>${cuerpoActaHTML}`;
  };

  $("btnAbrirReporte").addEventListener("click", () => {
    const mesActual = $("filtroMesResumen").value || mesLocal();
    if ($("reporteMes")) $("reporteMes").value = mesActual;
    const selCanal = $("reporteCanal");
    if (selCanal) {
      const vistos = new Set();
      const nombres = [];
      canales.forEach((c) => {
        if (c.nombre && !vistos.has(c.nombre)) {
          vistos.add(c.nombre);
          nombres.push(c.nombre);
        }
      });
      relevos.forEach((r) => {
        if (r.canal && !vistos.has(r.canal)) {
          vistos.add(r.canal);
          nombres.push(r.canal);
        }
      });
      selCanal.innerHTML =
        `<option value="">Todos los canales</option>` +
        nombres.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
      selCanal.value = "";
    }
    renderizarActaMensual();
    $("modalReporte").classList.remove("oculto");
    sincronizarScrollModal();
  });

  $("reporteMes")?.addEventListener("change", renderizarActaMensual);
  $("reporteCanal")?.addEventListener("change", renderizarActaMensual);

  $("btnImprimirPDF").addEventListener("click", () => {
    $("modalDiploma")?.classList.add("oculto");
    renderizarActaMensual();
    window.print();
  });

  // Modo Cabina pantalla completa
  $("btnModoCabina").addEventListener("click", () => {
    renderizarModoCabina();
    $("modalCabina").classList.remove("oculto");
    sincronizarScrollModal();
    clearInterval(cabinaTimer);
    cabinaTimer = setInterval(renderizarModoCabina, 1000);
  });

  const cerrarCabina = () => {
    $("modalCabina").classList.add("oculto");
    sincronizarScrollModal();
    clearInterval(cabinaTimer);
    cabinaTimer = null;
  };
  $("btnSalirCabina").addEventListener("click", cerrarCabina);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("modalConfirmar").classList.contains("oculto")) {
      cerrarConfirmacion();
      return;
    }
    if (!$("modalCabina").classList.contains("oculto")) {
      cerrarCabina();
      return;
    }
    const abierto = Array.from(document.querySelectorAll(".modal-overlay:not(.oculto)")).pop();
    if (abierto) {
      abierto.classList.add("oculto");
      sincronizarScrollModal();
    }
  });

  // Auto-cubrir todos los relevos pendientes
  $("btnAutoCubrirPendientes").addEventListener("click", () => {
    const pendientes = [...relevos]
      .filter((r) => r.estado === "Pendiente" || r.estado === "Sin cubrir")
      .sort(
        (a, b) =>
          a.fecha.localeCompare(b.fecha) ||
          (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0)
      );

    if (pendientes.length === 0) return;

    let cubiertos = 0;
    let sinDisponible = 0;
    pendientes.forEach((pend) => {
      const disponibles = obtenerSugerenciasDisponibles(
        pend.titular,
        pend.fecha,
        pend.inicio,
        pend.fin,
        pend.id
      );
      if (disponibles.length > 0) {
        pend.relevo = disponibles[0].locutor.nombre;
        pend.estado = "Cubierto";
        cubiertos++;
      } else {
        sinDisponible++;
      }
    });

    if (cubiertos === 0) {
      return mostrarToast("No hay suplentes disponibles sin choques o bajo el límite de 3/sem.", true);
    }
    guardarTodo();
    refrescarVista();
    mostrarToast(
      sinDisponible > 0
        ? `${cubiertos} relevo(s) auto-cubierto(s); ${sinDisponible} sin disponible.`
        : `¡Listo! ${cubiertos} relevo(s) auto-cubierto(s).`
    );
  });

  // Borrar historial / Borrar todos los datos / Datos de ejemplo
  $("btnBorrarHistorial").addEventListener("click", () => {
    if (relevos.length === 0) return;
    pedirConfirmacion("Borrar historial", "¿Eliminar todos los relevos registrados?", () => {
      relevos = [];
      guardarTodo();
      refrescarVista();
      mostrarToast("Historial de relevos borrado.");
    });
  });

  $("btnReiniciarTodo").addEventListener("click", () => {
    pedirConfirmacion(
      "Empezar de cero",
      "Esto borrará canales, programas, presentadores y relevos para empezar desde cero. ¿Continuar?",
      () => {
        canales = [];
        programas = [];
        locutores = [];
        relevos = [];
        localStorage.removeItem("ov_comp_seed_v3");
        guardarTodo();
        refrescarVista();
        mostrarToast("Todos los datos fueron borrados.");
      }
    );
  });

  $("btnCargarEjemplo").addEventListener("click", cargarDatosDeEjemplo);
  $("btnCargarEjemploRapido").addEventListener("click", cargarDatosDeEjemplo);
  $("btnCargarEjemploRapido2").addEventListener("click", cargarDatosDeEjemplo2);
  $("btnCargarEjemplo2").addEventListener("click", cargarDatosDeEjemplo2);
  $("btnCerrarBanner").addEventListener("click", () => $("bannerBienvenida").classList.add("oculto"));

  // Copia de seguridad JSON (exportar / importar)
  $("btnDescargarCopia").addEventListener("click", () => {
    const copia = {
      version: 1,
      fecha: new Date().toISOString(),
      canales,
      programas,
      locutores,
      relevos,
      directora: directoraConfig,
    };
    const blob = new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `onda_viva_respaldo_${fechaLocal()}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    mostrarToast("Copia de seguridad descargada.");
  });

  $("btnCargarCopia").addEventListener("click", () => $("inputCargarCopia").click());

  $("inputCargarCopia").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const datos = JSON.parse(String(reader.result));
        if (!Array.isArray(datos.canales) || !Array.isArray(datos.programas) || !Array.isArray(datos.locutores) || !Array.isArray(datos.relevos)) {
          return mostrarToast("Archivo JSON inválido.", true);
        }
        canales = datos.canales;
        programas = datos.programas;
        locutores = datos.locutores.map((l) => ({
          ...l,
          programasId: Array.isArray(l.programasId) ? l.programasId : [],
          rol: Array.isArray(l.programasId) && l.programasId.length > 0 ? "Titular" : "Suplente",
        }));
        relevos = datos.relevos;
        if (datos.directora && typeof datos.directora === "object") {
          directoraConfig = {
            nombre: String(datos.directora.nombre || "Directora"),
            telefono: String(datos.directora.telefono || ""),
            correo: String(datos.directora.correo || ""),
          };
        }
        guardarTodo();
        refrescarVista();
        mostrarToast("Copia de seguridad restaurada.");
      } catch {
        mostrarToast("No se pudo leer el archivo JSON.", true);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });
}

// ============================================================================
// SISTEMA DE 7 TEMAS VISUALES (Oscuro, Claro, Navidad, Azul, Rosa, Verde, Morado)
// ============================================================================
const THEME_STORAGE_KEY = "ov_tema_activo";
const TEMAS_VISUALES = [
  { id: "oscuro", nombre: "Modo Oscuro", emoji: "🌙", desc: "Cabina nocturna clásica", bg: "#090E1A", acento: "#2563EB" },
  { id: "claro", nombre: "Modo Claro", emoji: "☀️", desc: "Diurno limpio y luminoso", bg: "#F1F5F9", acento: "#2563EB" },
  { id: "estelar", nombre: "Modo Estelar", emoji: "✨", desc: "Cielo estrellado rosa y agujero negro", bg: "#0F051D", acento: "#D946EF" },
  { id: "ciber", nombre: "Modo Ciberpunk", emoji: "⚡", desc: "Neón cian y magenta futurista", bg: "#030712", acento: "#06B6D4" },
  { id: "dorado", nombre: "Modo Galardón", emoji: "🏆", desc: "Oro real y lujo institucional", bg: "#110C05", acento: "#D4AF37" },
  { id: "navidad", nombre: "Modo Navidad", emoji: "🎄", desc: "Arbolitos, nieve y espíritu festivo", bg: "#071912", acento: "#DC2626" },
  { id: "azul", nombre: "Modo Azul", emoji: "💙", desc: "Azul cobalto radial", bg: "#051329", acento: "#0284C7" },
  { id: "rosa", nombre: "Modo Rosa", emoji: "🌸", desc: "Fucsia y rosa estudio", bg: "#1E0B18", acento: "#DB2777" },
  { id: "verde", nombre: "Modo Verde", emoji: "💚", desc: "Esmeralda bosque", bg: "#061A13", acento: "#059669" },
  { id: "morado", nombre: "Modo Morado", emoji: "💜", desc: "Amatista y violeta", bg: "#130B24", acento: "#7C3AED" },
];

let temaActual = (() => {
  const guardado = localStorage.getItem(THEME_STORAGE_KEY);
  return TEMAS_VISUALES.some((t) => t.id === guardado) ? guardado : "oscuro";
})();

function renderizarDecoracionesNavidad(activo) {
  const cont = $("decoracionesNavidad");
  if (!cont) return;
  if (!activo) {
    cont.classList.add("oculto");
    cont.innerHTML = "";
    return;
  }

  const copos = Array.from({ length: 24 }, (_, idx) => {
    const left = ((idx * 4.3 + 2) % 98).toFixed(1);
    const delay = ((idx * 0.45) % 6).toFixed(2);
    const duracion = (8 + (idx % 5) * 2.2).toFixed(1);
    const size = 11 + (idx % 4) * 4;
    const simbolo = idx % 3 === 0 ? "❅" : "❄";
    return `<span class="ov-snowflake" style="left:${left}%;animation-delay:${delay}s;animation-duration:${duracion}s;font-size:${size}px;">${simbolo}</span>`;
  }).join("");

  const arbolSVG = (clase, altura) => `
    <svg class="${clase}" viewBox="0 0 120 150" height="${altura}" fill="none">
      <rect x="52" y="122" width="16" height="24" rx="3" fill="#78350F"/>
      <polygon points="60,8 26,56 94,56" fill="#15803D"/>
      <polygon points="60,34 18,90 102,90" fill="#166534"/>
      <polygon points="60,62 10,126 110,126" fill="#14532D"/>
      <polygon points="60,2 63,10 71,10 65,15 67,23 60,18 53,23 55,15 49,10 57,10" fill="#FBBF24" class="ov-twinkle"/>
      <circle cx="48" cy="48" r="3.5" fill="#EF4444" class="ov-twinkle"/>
      <circle cx="72" cy="52" r="3.5" fill="#FBBF24" class="ov-twinkle-delay"/>
      <circle cx="38" cy="80" r="4" fill="#38BDF8" class="ov-twinkle-delay"/>
      <circle cx="62" cy="74" r="4" fill="#EF4444" class="ov-twinkle"/>
      <circle cx="84" cy="84" r="4" fill="#FBBF24" class="ov-twinkle"/>
      <circle cx="30" cy="112" r="4.5" fill="#FBBF24" class="ov-twinkle"/>
      <circle cx="56" cy="108" r="4.5" fill="#38BDF8" class="ov-twinkle-delay"/>
      <circle cx="82" cy="114" r="4.5" fill="#EF4444" class="ov-twinkle"/>
    </svg>`;

  cont.innerHTML = `${copos}${arbolSVG("navidad-arbol-izq", 140)}${arbolSVG("navidad-arbol-der", 120)}`;
  cont.classList.remove("oculto");
}

function renderizarMenuTemas() {
  const lista = $("listaTemasOpciones");
  const emojiEl = $("temaEmojiActual");
  const info = TEMAS_VISUALES.find((t) => t.id === temaActual) || TEMAS_VISUALES[0];
  if (emojiEl) emojiEl.textContent = info.emoji;
  if (!lista) return;

  lista.innerHTML = TEMAS_VISUALES.map(
    (t) => `
    <button type="button" class="tema-opcion ${t.id === temaActual ? "activo" : ""}" role="option" aria-selected="${t.id === temaActual}" data-tema="${t.id}">
      <div class="tema-opcion-izq">
        <span class="tema-swatch" style="background:linear-gradient(135deg, ${t.bg} 55%, ${t.acento} 100%);">${t.emoji}</span>
        <div>
          <div class="tema-nombre">${esc(t.nombre)}</div>
          <div class="tema-desc">${esc(t.desc)}</div>
        </div>
      </div>
      ${t.id === temaActual ? `<span style="color:var(--acento);font-weight:700;">✓</span>` : ""}
    </button>`
  ).join("");

  lista.querySelectorAll(".tema-opcion").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-tema");
      aplicarTema(id, true);
      $("menuTemaVisual")?.classList.add("oculto");
      $("btnTemaVisual")?.setAttribute("aria-expanded", "false");
    });
  });
}

function aplicarTema(temaId, notificar = false) {
  const valido = TEMAS_VISUALES.find((t) => t.id === temaId) || TEMAS_VISUALES[0];
  temaActual = valido.id;
  document.documentElement.setAttribute("data-theme", temaActual);
  localStorage.setItem(THEME_STORAGE_KEY, temaActual);

  const iconoMarca = $("iconoMarca");
  if (iconoMarca) iconoMarca.textContent = temaActual === "navidad" ? "🎄" : "OV";
  const copoMarca = $("navidadMarcaCopo");
  if (copoMarca) copoMarca.classList.toggle("oculto", temaActual !== "navidad");

  renderizarDecoracionesNavidad(temaActual === "navidad");
  renderizarMenuTemas();
  if (typeof dibujarGraficas === "function" && $("graficaSemanal")) {
    dibujarGraficas();
  }

  if (notificar) {
    reproducirMicClick();
    mostrarToast(`Tema cambiado a ${valido.nombre} ${valido.emoji}`);
  }
}

aplicarTema(temaActual, false);
renderizarMenuTemas();
actualizarBotonSonido();
conectarEventos();
// Inicializar checklist del modal para actualización en tiempo real del contador 0/4 → 4/4
inicializarChecklistModal();
refrescarVista();
setInterval(actualizarAlertaPreventiva, 30000);

// ===========================================================================
// GENERADOR EXCEL (.XLSX) NATIVO CON CALENDARIO VISUAL + DETALLE + EQUIDAD
// ===========================================================================
const MESES_ES_XLSX = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const CRC32_TABLE_XLSX = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32BytesXlsx(data) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE_XLSX[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function crearZipBlobXlsx(archivos) {
  const encoder = new TextEncoder();
  const ahora = new Date();
  const dosTime =
    ((ahora.getHours() & 0x1f) << 11) |
    ((ahora.getMinutes() & 0x3f) << 5) |
    ((ahora.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, ahora.getFullYear()) - 1980) & 0x7f) << 9) |
    (((ahora.getMonth() + 1) & 0x0f) << 5) |
    (ahora.getDate() & 0x1f);

  const localParts = [];
  const centralParts = [];

  for (const item of archivos) {
    const nameBytes = encoder.encode(item.name);
    const dataBytes = encoder.encode(item.content);
    const crc = crc32BytesXlsx(dataBytes);
    const size = dataBytes.length;

    // Offset is the current position in the final ZIP (before this file's local header)
    const offset = localParts.reduce((s, p) => s + p.length, 0);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0x81A40000, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
  }

  const localFilesSize = localParts.reduce((s, p) => s + p.length, 0);
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, archivos.length, true);
  ev.setUint16(10, archivos.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, localFilesSize, true);
  ev.setUint16(20, 0, true);

  // Concatenar todos los Uint8Array en un solo array
  const totalSize = localFilesSize + centralSize + eocd.length;
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(eocd, pos);

  return new Blob([result], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function escapeXmlXlsx(str) {
  return String(str ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetterXlsx(colIndex1Based) {
  let n = colIndex1Based;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function xmlNumCellXlsx(ref, value, styleId) {
  return `<c r="${ref}" s="${styleId}"><v>${Number.isFinite(value) ? value : 0}</v></c>`;
}

function estimarLineasTextoXlsx(texto, anchoCaracteres) {
  if (!texto) return 1;
  const anchoUtil = Math.max(10, anchoCaracteres - 2);
  return String(texto)
    .split("\n")
    .reduce((total, linea) => total + Math.max(1, Math.ceil(linea.length / anchoUtil)), 0);
}

function nombreMesAnioXlsx(yyyyMm) {
  const [yStr, mStr] = String(yyyyMm || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return yyyyMm;
  return `${MESES_ES_XLSX[m - 1]} ${y}`;
}

function exportarCalendarioExcelXLSX({ mes, relevosCalendario, relevosDetalle, locutores }) {
  const sharedStringsList = [];
  const sharedStringsMap = new Map();
  let totalStringRefs = 0;

  const xmlStrCellXlsx = (ref, value, styleId) => {
    const clean = String(value ?? "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
    let idx = sharedStringsMap.get(clean);
    if (idx === undefined) {
      idx = sharedStringsList.length;
      sharedStringsList.push(clean);
      sharedStringsMap.set(clean, idx);
    }
    totalStringRefs++;
    return `<c r="${ref}" s="${styleId}" t="s"><v>${idx}</v></c>`;
  };

  let mesCalendario = /^\d{4}-\d{2}$/.test(mes || "") ? mes : fechaLocal().slice(0, 7);
  const hayEnMesSeleccionado = relevosCalendario.some((r) =>
    String(r.fecha || "").startsWith(mesCalendario)
  );
  if (!hayEnMesSeleccionado) {
    const fuente = relevosDetalle.length > 0 ? relevosDetalle : relevosCalendario;
    const fechas = fuente
      .map((r) => String(r.fecha || ""))
      .filter((f) => /^\d{4}-\d{2}-\d{2}/.test(f))
      .sort();
    if (fechas.length > 0) {
      mesCalendario = fechas[fechas.length - 1].slice(0, 7);
    }
  }

  const [rawAnio, rawMes] = mesCalendario.split("-").map(Number);
  const ahora = new Date();
  const anioNum = Number.isFinite(rawAnio) && rawAnio >= 1970 ? rawAnio : ahora.getFullYear();
  const mesNum =
    Number.isFinite(rawMes) && rawMes >= 1 && rawMes <= 12 ? rawMes : ahora.getMonth() + 1;
  mesCalendario = `${anioNum}-${String(mesNum).padStart(2, "0")}`;
  const mesTitulo = nombreMesAnioXlsx(mesCalendario);

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="10">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/><family val="2"/></font>
    <font><sz val="9"/><color rgb="FF475569"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="9"/><color rgb="FF94A3B8"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="10"/><color rgb="FF065F46"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="10"/><color rgb="FF991B1B"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="16">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFBBF7D0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFDE68A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFECACA"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
  </fills>
  <borders count="6">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF16A34A"/></left>
      <right style="thin"><color rgb="FF16A34A"/></right>
      <top style="thin"><color rgb="FF16A34A"/></top>
      <bottom style="medium"><color rgb="FF16A34A"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFD97706"/></left>
      <right style="thin"><color rgb="FFD97706"/></right>
      <top style="thin"><color rgb="FFD97706"/></top>
      <bottom style="medium"><color rgb="FFD97706"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFDC2626"/></left>
      <right style="thin"><color rgb="FFDC2626"/></right>
      <top style="thin"><color rgb="FFDC2626"/></top>
      <bottom style="medium"><color rgb="FFDC2626"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF334155"/></top>
      <bottom style="medium"><color rgb="FF334155"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="28">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="9" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="10" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="13" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="14" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="2" fontId="0" fillId="11" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
    <xf numFmtId="2" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
    <xf numFmtId="0" fontId="7" fillId="15" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="8" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="9" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="5" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="2" fontId="2" fillId="3" borderId="5" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="15" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;

  const relevosDelMes = relevosCalendario
    .filter((r) => String(r.fecha || "").startsWith(mesCalendario))
    .sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) ||
        (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0)
    );

  const cubiertosMes = relevosDelMes.filter((r) => r.estado === "Cubierto").length;
  const pendientesMes = relevosDelMes.filter((r) => r.estado === "Pendiente").length;
  const sinCubrirMes = relevosDelMes.filter((r) => r.estado === "Sin cubrir").length;
  const pctMes =
    relevosDelMes.length > 0 ? Math.round((cubiertosMes / relevosDelMes.length) * 100) : 0;
  const horasMes = relevosDelMes
    .filter((r) => r.estado === "Cubierto")
    .reduce((sum, r) => sum + duracionHoras(r.inicio, r.fin), 0);

  const porFecha = new Map();
  for (const r of relevosDelMes) {
    const arr = porFecha.get(r.fecha) || [];
    arr.push(r);
    porFecha.set(r.fecha, arr);
  }

  const primerDiaMes = new Date(anioNum, mesNum - 1, 1, 0, 0, 0, 0);
  const ultimoDiaMes = new Date(anioNum, mesNum, 0, 0, 0, 0, 0);
  const gridInicio = inicioSemana(primerDiaMes);
  const gridFin = finSemana(ultimoDiaMes);

  const semanas = [];
  const cursor = new Date(gridInicio);
  while (cursor <= gridFin) {
    const semana = [];
    for (let i = 0; i < 7; i++) {
      semana.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    semanas.push(semana);
  }

  const calRows = [];
  const calMerges = ["A1:G1", "A2:G2", "A3:G3"];

  const makeRow = (rowIdx, height, cellsXml) =>
    `<row r="${rowIdx}" ht="${height.toFixed(1)}" customHeight="1">${cellsXml}</row>`;

  const makeMergedBand = (rowIdx, colCount, text, styleId) => {
    const cells = [xmlStrCellXlsx(`A${rowIdx}`, text, styleId)];
    for (let c = 2; c <= colCount; c++) {
      cells.push(`<c r="${colLetterXlsx(c)}${rowIdx}" s="${styleId}"/>`);
    }
    return cells.join("");
  };

  calRows.push(
    makeRow(
      1,
      34,
      makeMergedBand(
        1,
        7,
        `ONDA VIVA · CALENDARIO VISUAL DE RELEVOS — ${mesTitulo.toUpperCase()}`,
        1
      )
    )
  );

  const otrosRegistros = relevosCalendario.length - relevosDelMes.length;
  const extraNota =
    otrosRegistros > 0
      ? `  |  (+${otrosRegistros} en otros meses en "Detalle Quién y Por Qué")`
      : "";
  calRows.push(
    makeRow(
      2,
      23,
      makeMergedBand(
        2,
        7,
        `Total mes: ${relevosDelMes.length} relevos  |  Cubiertos: ${cubiertosMes} (${pctMes}%)  |  Pendientes: ${pendientesMes}  |  Sin cubrir: ${sinCubrirMes}  |  Horas al aire: ${horasMes.toFixed(
          1
        )}h${extraNota}`,
        2
      )
    )
  );
  calRows.push(
    makeRow(
      3,
      21,
      makeMergedBand(
        3,
        7,
        "Código visual:   🟢 Verde = Cubierto   ·   🟡 Ámbar = Pendiente   ·   🔴 Rojo = Sin cubrir   ·   ⚪ Blanco = Sin novedades",
        3
      )
    )
  );

  const diasCols = ["LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO", "DOMINGO"];
  calRows.push(
    makeRow(
      4,
      24,
      diasCols.map((d, idx) => xmlStrCellXlsx(`${colLetterXlsx(idx + 1)}4`, d, 4)).join("")
    )
  );

  let rowIdx = 5;
  const ANCHO_COL_CAL = 32;

  for (const semana of semanas) {
    const stripCells = [];
    const bodyCells = [];
    let maxLineas = 3;

    semana.forEach((diaDate, idx) => {
      const col = colLetterXlsx(idx + 1);
      const enMes = diaDate.getMonth() === mesNum - 1;
      const iso = fechaLocal(diaDate);
      const diaNum = diaDate.getDate();
      const lista = enMes ? porFecha.get(iso) || [] : [];

      let headerStyle = enMes ? 6 : 5;
      let bodyStyle = enMes ? 11 : 10;
      let headerLabel = enMes
        ? `${diaNum}`
        : `${diaNum} (${MESES_ES_XLSX[diaDate.getMonth()].slice(0, 3)})`;
      let bodyText = enMes ? "Sin relevos programados" : "";

      if (enMes && lista.length > 0) {
        const haySinCubrir = lista.some((x) => x.estado === "Sin cubrir");
        const hayPendiente = lista.some((x) => x.estado === "Pendiente");
        const sufijoRelevos = lista.length === 1 ? "1 relevo" : `${lista.length} relevos`;

        if (haySinCubrir) {
          headerStyle = 9;
          bodyStyle = 14;
          headerLabel = `${diaNum}  ·  🔴 ${sufijoRelevos}`;
        } else if (hayPendiente) {
          headerStyle = 8;
          bodyStyle = 13;
          headerLabel = `${diaNum}  ·  🟡 ${sufijoRelevos}`;
        } else {
          headerStyle = 7;
          bodyStyle = 12;
          headerLabel = `${diaNum}  ·  🟢 ${sufijoRelevos}`;
        }

        bodyText = lista
          .map((r) => {
            const { listos, total } = contarChecklistListos(r.checklist);
            const icono =
              r.estado === "Cubierto" ? "✓" : r.estado === "Pendiente" ? "⏳" : "⚠";
            const quienCubre =
              r.relevo && r.estado !== "Sin cubrir" ? r.relevo : "SIN ASIGNAR";
            const lineas = [
              `▶ ${r.inicio}-${r.fin} · ${r.programaNombre}`,
              `Canal: ${r.canal}`,
              `Falta: ${r.titular}`,
              `Cubre: ${quienCubre}`,
              `Por qué: ${r.motivo || "Sin especificar"}`,
              `Estado: ${icono} ${r.estado} (Cabina ${listos}/${total})`,
            ];
            if (r.observaciones) {
              lineas.push(`Nota: ${r.observaciones}`);
            }
            return lineas.join("\n");
          })
          .join("\n--------------------\n");
      }

      stripCells.push(xmlStrCellXlsx(`${col}${rowIdx}`, headerLabel, headerStyle));
      bodyCells.push(xmlStrCellXlsx(`${col}${rowIdx + 1}`, bodyText, bodyStyle));

      const est = estimarLineasTextoXlsx(bodyText, ANCHO_COL_CAL);
      if (est > maxLineas) maxLineas = est;
    });

    calRows.push(makeRow(rowIdx, 19, stripCells.join("")));
    const bodyHeight = Math.min(409, Math.max(58, maxLineas * 14.2 + 12));
    calRows.push(makeRow(rowIdx + 1, bodyHeight, bodyCells.join("")));
    rowIdx += 2;
  }

  calMerges.push(`A${rowIdx}:G${rowIdx}`);
  calRows.push(
    makeRow(
      rowIdx,
      21,
      makeMergedBand(
        rowIdx,
        7,
        `Generado el ${fechaLocal()} · Onda Viva Bitácora de Relevos · Consulta la pestaña "Detalle Quién y Por Qué" para filtros completos.`,
        3
      )
    )
  );

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:G${rowIdx}"/>
  <sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>
    <col min="1" max="7" width="${ANCHO_COL_CAL}" customWidth="1"/>
  </cols>
  <sheetData>${calRows.join("")}</sheetData>
  <mergeCells count="${calMerges.length}">${calMerges
    .map((ref) => `<mergeCell ref="${ref}"/>`)
    .join("")}</mergeCells>
  <pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const detalleOrdenado = [...relevosDetalle].sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      (parseHora(a.inicio) ?? 0) - (parseHora(b.inicio) ?? 0)
  );
  const totalHorasDetalle = detalleOrdenado.reduce(
    (sum, r) => sum + duracionHoras(r.inicio, r.fin),
    0
  );
  const cubiertosDet = detalleOrdenado.filter((r) => r.estado === "Cubierto").length;
  const pctDet =
    detalleOrdenado.length > 0 ? Math.round((cubiertosDet / detalleOrdenado.length) * 100) : 0;

  const detCols = [
    { title: "Fecha", width: 13 },
    { title: "Día", width: 13 },
    { title: "Canal", width: 20 },
    { title: "Programa", width: 24 },
    { title: "Horario", width: 19 },
    { title: "Horas", width: 9 },
    { title: "Quién Falta (Titular)", width: 23 },
    { title: "Quién Cubre (Relevo)", width: 23 },
    { title: "Por Qué (Motivo)", width: 20 },
    { title: "Estado", width: 15 },
    { title: "Cabina", width: 12 },
    { title: "Observaciones", width: 36 },
  ];

  const detRows = [];
  detRows.push(
    makeRow(
      1,
      32,
      makeMergedBand(1, 12, "ONDA VIVA · BITÁCORA DETALLADA (QUIÉN FALTA, QUIÉN CUBRE Y POR QUÉ)", 1)
    )
  );
  detRows.push(
    makeRow(
      2,
      22,
      makeMergedBand(
        2,
        12,
        `Exportado: ${fechaLocal()}  |  Registros: ${detalleOrdenado.length}  |  Cubiertos: ${cubiertosDet} (${pctDet}%)  |  Horas totales: ${totalHorasDetalle.toFixed(
          1
        )}h`,
        2
      )
    )
  );
  detRows.push(
    makeRow(
      3,
      24,
      detCols.map((c, idx) => xmlStrCellXlsx(`${colLetterXlsx(idx + 1)}3`, c.title, 4)).join("")
    )
  );

  let dRow = 4;
  detalleOrdenado.forEach((r, i) => {
    const par = i % 2 === 0;
    const stTxt = par ? 15 : 16;
    const stCtr = par ? 17 : 18;
    const stNum = par ? 19 : 20;
    const stEstado = r.estado === "Cubierto" ? 21 : r.estado === "Pendiente" ? 22 : 23;
    const hrs = duracionHoras(r.inicio, r.fin);
    const { listos, total } = contarChecklistListos(r.checklist);
    const horario = `${r.inicio} - ${r.fin}`;
    const quienCubre = r.relevo && r.estado !== "Sin cubrir" ? r.relevo : "Sin asignar";
    const obs = r.observaciones || "—";

    const cells = [
      xmlStrCellXlsx(`A${dRow}`, r.fecha, stCtr),
      xmlStrCellXlsx(`B${dRow}`, nombreDia(r.dia), stCtr),
      xmlStrCellXlsx(`C${dRow}`, r.canal, stTxt),
      xmlStrCellXlsx(`D${dRow}`, r.programaNombre, stTxt),
      xmlStrCellXlsx(`E${dRow}`, horario, stCtr),
      xmlNumCellXlsx(`F${dRow}`, hrs, stNum),
      xmlStrCellXlsx(`G${dRow}`, r.titular, stTxt),
      xmlStrCellXlsx(`H${dRow}`, quienCubre, stTxt),
      xmlStrCellXlsx(`I${dRow}`, r.motivo || "Sin especificar", stTxt),
      xmlStrCellXlsx(`J${dRow}`, r.estado, stEstado),
      xmlStrCellXlsx(`K${dRow}`, `${listos}/${total}`, stCtr),
      xmlStrCellXlsx(`L${dRow}`, obs, stTxt),
    ];

    const maxL = Math.max(
      1,
      estimarLineasTextoXlsx(r.programaNombre, 24),
      estimarLineasTextoXlsx(r.titular, 23),
      estimarLineasTextoXlsx(quienCubre, 23),
      estimarLineasTextoXlsx(obs, 36)
    );
    detRows.push(makeRow(dRow, Math.max(22, maxL * 14.5 + 8), cells.join("")));
    dRow++;
  });

  detRows.push(
    makeRow(
      dRow,
      24,
      [
        xmlStrCellXlsx(`A${dRow}`, "TOTALES", 24),
        xmlStrCellXlsx(`B${dRow}`, `${detalleOrdenado.length} relevos`, 24),
        xmlStrCellXlsx(`C${dRow}`, "", 24),
        xmlStrCellXlsx(`D${dRow}`, "", 24),
        xmlStrCellXlsx(`E${dRow}`, "Horas totales:", 24),
        xmlNumCellXlsx(`F${dRow}`, totalHorasDetalle, 25),
        xmlStrCellXlsx(`G${dRow}`, "", 24),
        xmlStrCellXlsx(`H${dRow}`, "", 24),
        xmlStrCellXlsx(`I${dRow}`, "", 24),
        xmlStrCellXlsx(`J${dRow}`, `${pctDet}% cub.`, 24),
        xmlStrCellXlsx(`K${dRow}`, "", 24),
        xmlStrCellXlsx(`L${dRow}`, "", 24),
      ].join("")
    )
  );

  const sheet2Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:L${dRow}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${detCols
    .map((c, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${c.width}" customWidth="1"/>`)
    .join("")}</cols>
  <sheetData>${detRows.join("")}</sheetData>
  <mergeCells count="2"><mergeCell ref="A1:L1"/><mergeCell ref="A2:L2"/></mergeCells>
  <pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const mapaLoc = new Map();
  locutores.forEach((l) => {
    mapaLoc.set(l.nombre.trim().toLowerCase(), {
      nombre: l.nombre,
      rol: l.rol,
      cubiertos: 0,
      faltas: 0,
      horas: 0,
    });
  });

  relevosDetalle.forEach((r) => {
    const titKey = (r.titular || "").trim().toLowerCase();
    if (titKey) {
      if (!mapaLoc.has(titKey)) {
        mapaLoc.set(titKey, {
          nombre: r.titular,
          rol: "Titular",
          cubiertos: 0,
          faltas: 0,
          horas: 0,
        });
      }
      mapaLoc.get(titKey).faltas++;
    }

    if (r.estado !== "Sin cubrir" && r.relevo) {
      const relKey = r.relevo.trim().toLowerCase();
      if (!mapaLoc.has(relKey)) {
        mapaLoc.set(relKey, {
          nombre: r.relevo,
          rol: "Suplente",
          cubiertos: 0,
          faltas: 0,
          horas: 0,
        });
      }
      const entry = mapaLoc.get(relKey);
      entry.cubiertos++;
      if (r.estado === "Cubierto") {
        entry.horas += duracionHoras(r.inicio, r.fin);
      }
    }
  });

  const resumenLocutores = Array.from(mapaLoc.values()).sort(
    (a, b) => b.cubiertos - a.cubiertos || b.horas - a.horas || a.nombre.localeCompare(b.nombre)
  );

  const presCols = [
    { title: "Presentador", width: 26 },
    { title: "Rol", width: 15 },
    { title: "Relevos Cubiertos (Apoyó)", width: 25 },
    { title: "Veces Relevado (Faltó)", width: 24 },
    { title: "Horas al Aire Cubiertas", width: 23 },
    { title: "Saldo de Equidad", width: 18 },
  ];

  const presRows = [];
  presRows.push(
    makeRow(
      1,
      32,
      makeMergedBand(1, 6, "ONDA VIVA · RESUMEN DE EQUIDAD POR PRESENTADOR", 1)
    )
  );
  presRows.push(
    makeRow(
      2,
      22,
      makeMergedBand(
        2,
        6,
        `Calculado sobre ${relevosDetalle.length} registros exportados · Saldo positivo = más apoyos brindados que faltas`,
        2
      )
    )
  );
  presRows.push(
    makeRow(
      3,
      24,
      presCols.map((c, idx) => xmlStrCellXlsx(`${colLetterXlsx(idx + 1)}3`, c.title, 4)).join("")
    )
  );

  let pRow = 4;
  resumenLocutores.forEach((p, i) => {
    const par = i % 2 === 0;
    const stTxt = par ? 15 : 16;
    const stCtr = par ? 17 : 18;
    const stNum = par ? 19 : 20;
    const saldo = p.cubiertos - p.faltas;
    const saldoTexto = saldo > 0 ? `+${saldo}` : `${saldo}`;
    const stSaldo = saldo > 0 ? 26 : saldo < 0 ? 27 : stCtr;

    presRows.push(
      makeRow(
        pRow,
        22,
        [
          xmlStrCellXlsx(`A${pRow}`, p.nombre, stTxt),
          xmlStrCellXlsx(`B${pRow}`, p.rol, stCtr),
          xmlNumCellXlsx(`C${pRow}`, p.cubiertos, stCtr),
          xmlNumCellXlsx(`D${pRow}`, p.faltas, stCtr),
          xmlNumCellXlsx(`E${pRow}`, p.horas, stNum),
          xmlStrCellXlsx(`F${pRow}`, saldoTexto, stSaldo),
        ].join("")
      )
    );
    pRow++;
  });

  const lastPresRow = Math.max(3, pRow - 1);
  const sheet3Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:F${lastPresRow}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${presCols
    .map((c, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${c.width}" customWidth="1"/>`)
    .join("")}</cols>
  <sheetData>${presRows.join("")}</sheetData>
  <mergeCells count="2"><mergeCell ref="A1:F1"/><mergeCell ref="A2:F2"/></mergeCells>
  <pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalStringRefs}" uniqueCount="${sharedStringsList.length}">${sharedStringsList
    .map((s) => `<si><t xml:space="preserve">${escapeXmlXlsx(s)}</t></si>`)
    .join("")}</sst>`;

  const isoNow = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:creator>Onda Viva</dc:creator>
  <dc:title>Calendario Visual de Relevos - ${escapeXmlXlsx(mesTitulo)}</dc:title>
  <cp:lastModifiedBy>Onda Viva</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${isoNow}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${isoNow}</dcterms:modified>
</cp:coreProperties>`;

  const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Microsoft Excel</Application>
  <DocSecurity>0</DocSecurity>
  <ScaleCrop>false</ScaleCrop>
  <HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>3</vt:i4></vt:variant></vt:vector></HeadingPairs>
  <TitlesOfParts><vt:vector size="3" baseType="lpstr"><vt:lpstr>Calendario Visual</vt:lpstr><vt:lpstr>Detalle Quién y Por Qué</vt:lpstr><vt:lpstr>Resumen Presentadores</vt:lpstr></vt:vector></TitlesOfParts>
  <LinksUpToDate>false</LinksUpToDate>
  <SharedDoc>false</SharedDoc>
  <HyperlinksChanged>false</HyperlinksChanged>
  <AppVersion>16.0300</AppVersion>
</Properties>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-package.extended-properties+xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/package/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="14400" activeTab="0"/></bookViews>
  <sheets>
    <sheet name="Calendario Visual" sheetId="1" state="visible" r:id="rId1"/>
    <sheet name="Detalle Quién y Por Qué" sheetId="2" state="visible" r:id="rId2"/>
    <sheet name="Resumen Presentadores" sheetId="3" state="visible" r:id="rId3"/>
  </sheets>
  <calcPr calcId="171027"/>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  const blob = crearZipBlobXlsx([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: relsXml },
    { name: "docProps/core.xml", content: coreXml },
    { name: "docProps/app.xml", content: appXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/sharedStrings.xml", content: sharedStringsXml },
    { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
    { name: "xl/worksheets/sheet2.xml", content: sheet2Xml },
    { name: "xl/worksheets/sheet3.xml", content: sheet3Xml },
  ]);

  const filename = `calendario_relevos_onda_viva_${mesCalendario}.xlsx`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return {
    filename,
    mesMostrado: mesTitulo,
    totalCalendario: relevosDelMes.length,
    totalDetalle: detalleOrdenado.length,
  };
}

// ============================================================================
// INICIALIZACIÓN AUTOMÁTICA AL CARGAR LA APP
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  const seed = localStorage.getItem("ov_comp_seed_v3");
  if (!seed) {
    cargarDatosDeEjemplo();
    localStorage.setItem("ov_comp_seed_v3", "1");
  }
  refrescarVista();
});

