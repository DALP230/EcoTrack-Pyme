import { useState, useEffect, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const loginLogoUrl = '/Logo-Ecotrack%20(2).png';
const dashboardHeaderLogoUrl = '/logo-ecotrack.png';

const colors = {
  luz: '#f59e0b',
  luzText: '#b45309',
  agua: '#0ea5e9',
  aguaText: '#0369a1',
  organicos: '#10b981',
  organicosText: '#15803d',
  inorganicos: '#14b8a6',
  inorganicosText: '#0f766e',
  otros: '#f97316',
  otrosText: '#b91c1c',
  primary: '#16a34a',
  loginInputBg: '#f0f9ff',
  loginInputBlue: '#0369a1',
  ink: '#0f172a',
  muted: '#64748b',
  line: '#e2e8f0'
};

const CAMPOS_DEFECTO = { luz: true, agua: true, organicos: true, inorganicos: true, otros: true };
const API_BASE = 'https://ecotrack-server-v1.onrender.com';

// ==========================================
// ESTILOS GLOBALES (tipografía, animaciones, hover)
// ==========================================
const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap');
.eco-root, .eco-root * { font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif; }
.eco-root h1, .eco-root h2, .eco-root h3, .eco-root h4 { font-family: 'Plus Jakarta Sans', 'Inter', sans-serif; letter-spacing: -0.015em; }
.eco-btn { transition: transform .15s ease, filter .15s ease, box-shadow .15s ease; }
.eco-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.07); }
.eco-btn:active:not(:disabled) { transform: translateY(0); }
.eco-btn:focus-visible { outline: 3px solid rgba(14,165,233,.45); outline-offset: 2px; }
.eco-row:hover { background-color: #f8fafc !important; }
.eco-root input:focus, .eco-root select:focus { border-color: #16a34a !important; box-shadow: 0 0 0 4px rgba(22,163,74,.14); }
.eco-enter { animation: ecoEnter .55s cubic-bezier(.2,.7,.2,1) both; }
@keyframes ecoEnter { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes slideInRight { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: none; } }
@keyframes ecoPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(74,222,128,.65); } 50% { box-shadow: 0 0 0 7px rgba(74,222,128,0); } }
.eco-live { width: 9px; height: 9px; border-radius: 50%; background: #4ade80; animation: ecoPulse 2s infinite; display: inline-block; }
.eco-header { position: sticky; top: 0; z-index: 20; display: flex; justify-content: space-between; align-items: center; padding: 12px 40px; background: rgba(255,255,255,.88); backdrop-filter: blur(14px); box-shadow: 0 6px 24px rgba(15,23,42,.06); }
.eco-header::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: linear-gradient(90deg, #16a34a, #14b8a6, #0ea5e9); }
.eco-hero { display: flex; justify-content: space-between; align-items: center; gap: 22px; flex-wrap: wrap; }
.eco-root ::-webkit-scrollbar { height: 8px; width: 8px; }
.eco-root ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; }
.data-inputs-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 16px; align-items: flex-end; width: 100%; }
@media (max-width: 950px) {
  .eco-header { flex-direction: column; gap: 12px; text-align: center; padding: 14px 20px; }
  .eco-header > div { justify-content: center; text-align: center !important; }
  .data-inputs-row { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 600px) {
  .data-inputs-row { grid-template-columns: 1fr; }
  .main-dashboard { padding: 16px 12px !important; }
}
@media (prefers-reduced-motion: reduce) {
  .eco-enter, .eco-live { animation: none !important; }
  .eco-btn { transition: none; }
}
`;

// ==========================================
// ICONOS (SVG de trazo, sustituyen a los emojis)
// ==========================================
const ICONOS = {
  bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  drop: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
  sheet: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  chart: '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  layers: '<path d="m12 2-10 5 10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
};

function Ico({ n, s = 18, style }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }} aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONOS[n] || '' }} />
  );
}

// Cuadro redondeado con un icono adentro (para títulos de sección y tarjetas)
function Insignia({ n, color, fondo, size = 42 }) {
  return (
    <span style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), background: fondo, color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Ico n={n} s={Math.round(size * 0.5)} />
    </span>
  );
}

// Botón con look uniforme (se le agrega className="eco-btn" al usarlo)
const boton = (fondo, extra = {}) => ({
  background: fondo, color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '12px', cursor: 'pointer',
  fontWeight: 700, fontSize: '13px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
  boxShadow: '0 6px 14px -6px rgba(15,23,42,0.35)', ...extra
});

const botonFantasma = (color, extra = {}) => ({
  background: '#fff', color, border: `2px dashed ${color}`, padding: '14px 16px', borderRadius: '14px', cursor: 'pointer',
  fontWeight: 700, fontSize: '14px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', ...extra
});

const thEstilo = { padding: '12px 10px', fontSize: '12px', fontWeight: 700, color: '#64748b' };
const theadEstilo = { backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0' };

// ==========================================
// UTILIDADES DE PERIODO Y TOTALES
// ==========================================
const dosDigitos = (n) => String(n).padStart(2, '0');
const mesActualTexto = () => {
  const a = new Date();
  return `${a.getFullYear()}-${dosDigitos(a.getMonth() + 1)}`;
};
const fechaTexto = () => {
  const a = new Date();
  return `${a.getFullYear()}-${dosDigitos(a.getMonth() + 1)}-${dosDigitos(a.getDate())}`;
};
const fmt = (n, dec = 2) => Number(n || 0).toFixed(dec);

// Fecha abreviada para los ejes de las gráficas: "5 dic", "12 nov"...
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (t) => {
  const d = new Date(t);
  if (isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
};
const fechaLarga = (t) => {
  const d = new Date(t);
  return isNaN(d.getTime()) ? String(t) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
};

const inicioDeDia = (fecha) => { const d = new Date(fecha); d.setHours(0, 0, 0, 0); return d; };
const finDeDia = (fecha) => { const d = new Date(fecha); d.setHours(23, 59, 59, 999); return d; };
const inicioDeSemana = (fecha) => {
  const d = new Date(fecha);
  const dia = d.getDay(); // 0 = domingo
  const diff = (dia === 0 ? -6 : 1) - dia; // la semana inicia en lunes
  const inicio = new Date(d);
  inicio.setDate(d.getDate() + diff);
  return inicioDeDia(inicio);
};

// tipo: 'hoy' | 'ayer' | 'ultimos2' | 'ultimos3' | 'semana' | 'semana_anterior' |
//       'actual' | 'anterior' | 'personalizado' (mes) | 'rango' (fechas) | 'todos'
const obtenerPeriodo = (tipo, opciones = {}) => {
  const ahora = new Date();

  if (tipo === 'todos') {
    return { todos: true, desde: null, hasta: null, etiqueta: 'Historial Completo', sufijo: 'Historial' };
  }
  if (tipo === 'hoy') {
    return { todos: false, desde: inicioDeDia(ahora), hasta: finDeDia(ahora), etiqueta: 'Hoy', sufijo: 'Hoy' };
  }
  if (tipo === 'ayer') {
    const ayer = new Date(ahora); ayer.setDate(ahora.getDate() - 1);
    return { todos: false, desde: inicioDeDia(ayer), hasta: finDeDia(ayer), etiqueta: 'Ayer', sufijo: 'Ayer' };
  }
  if (tipo === 'ultimos2' || tipo === 'ultimos3') {
    const dias = tipo === 'ultimos2' ? 1 : 2;
    const desde = new Date(ahora); desde.setDate(ahora.getDate() - dias);
    const etiqueta = tipo === 'ultimos2' ? 'Últimos 2 días' : 'Últimos 3 días';
    return { todos: false, desde: inicioDeDia(desde), hasta: finDeDia(ahora), etiqueta, sufijo: etiqueta.replace(/\s/g, '') };
  }
  if (tipo === 'semana' || tipo === 'semana_anterior') {
    const inicioActual = inicioDeSemana(ahora);
    if (tipo === 'semana') {
      return { todos: false, desde: inicioActual, hasta: finDeDia(ahora), etiqueta: 'Esta Semana', sufijo: 'EstaSemana' };
    }
    const inicio = new Date(inicioActual); inicio.setDate(inicioActual.getDate() - 7);
    const fin = new Date(inicioActual); fin.setDate(inicioActual.getDate() - 1);
    return { todos: false, desde: inicioDeDia(inicio), hasta: finDeDia(fin), etiqueta: 'Semana Anterior', sufijo: 'SemanaAnterior' };
  }
  if (tipo === 'actual' || tipo === 'anterior' || tipo === 'personalizado') {
    let mes = ahora.getMonth();
    let anio = ahora.getFullYear();
    if (tipo === 'anterior') {
      mes -= 1;
      if (mes < 0) { mes = 11; anio -= 1; }
    }
    if (tipo === 'personalizado' && /^\d{4}-\d{2}$/.test(opciones.mesPersonalizado || '')) {
      anio = Number(opciones.mesPersonalizado.slice(0, 4));
      mes = Number(opciones.mesPersonalizado.slice(5, 7)) - 1;
    }
    const desde = new Date(anio, mes, 1, 0, 0, 0, 0);
    const hasta = finDeDia(new Date(anio, mes + 1, 0));
    const nombre = desde.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    const prefijo = tipo === 'actual' ? 'Mes Actual' : tipo === 'anterior' ? 'Mes Anterior' : 'Mes Seleccionado';
    return { todos: false, desde, hasta, etiqueta: `${prefijo} (${nombre})`, sufijo: `${mes + 1}_${anio}` };
  }
  if (tipo === 'rango') {
    if (!opciones.desde || !opciones.hasta) {
      return { todos: false, desde: null, hasta: null, etiqueta: 'Rango sin definir', sufijo: 'Rango', incompleto: true };
    }
    const desde = inicioDeDia(new Date(`${opciones.desde}T00:00:00`));
    const hasta = finDeDia(new Date(`${opciones.hasta}T00:00:00`));
    return {
      todos: false, desde, hasta,
      etiqueta: `Del ${desde.toLocaleDateString()} al ${hasta.toLocaleDateString()}`,
      sufijo: `${opciones.desde}_a_${opciones.hasta}`
    };
  }
  return { todos: true, desde: null, hasta: null, etiqueta: 'Historial Completo', sufijo: 'Historial' };
};

const filtrarPorPeriodo = (lista, periodo) => {
  if (periodo.todos) return lista;
  if (!periodo.desde || !periodo.hasta) return [];
  return lista.filter(r => {
    const d = new Date(r.fecha_registro);
    return d >= periodo.desde && d <= periodo.hasta;
  });
};

const sumarRegistros = (lista) => lista.reduce(
  (a, r) => ({
    luz: a.luz + (Number(r.luz) || 0),
    agua: a.agua + (Number(r.agua) || 0),
    organicos: a.organicos + (Number(r.organicos) || 0),
    inorganicos: a.inorganicos + (Number(r.inorganicos) || 0),
    otros: a.otros + (Number(r.otros) || 0)
  }),
  { luz: 0, agua: 0, organicos: 0, inorganicos: 0, otros: 0 }
);

// ==========================================
// GRÁFICAS
// ==========================================
// Cada cuántas marcas mostrar una etiqueta en el eje X, para que no se encimen
const calcularIntervaloEjeX = (cantidad, maximoEtiquetas = 7) => Math.max(0, Math.ceil(cantidad / maximoEtiquetas) - 1);

// Eje X: fechas abreviadas ("5 sep"), horizontales, con aire a los lados para que no se recorten
const propsEjeXFechas = (cantidad) => ({
  interval: calcularIntervaloEjeX(cantidad),
  minTickGap: 14,
  angle: 0,
  textAnchor: 'middle',
  height: 32,
  tickMargin: 8,
  tickLine: false,
  axisLine: { stroke: '#cbd5e1' },
  padding: { left: 12, right: 12 },
  tick: { fontSize: 11, fontWeight: 600, fill: '#64748b' }
});

const propsEjeY = { tick: { fontSize: 11, fontWeight: 600, fill: '#64748b' }, tickLine: false, axisLine: false, width: 42 };
const MARGEN_GRAFICA = { top: 10, right: 22, left: 0, bottom: 0 };
const ESTILO_TOOLTIP = { fontWeight: 600, fontSize: 13, borderRadius: 14, border: '1px solid #e2e8f0', boxShadow: '0 12px 28px rgba(15,23,42,0.14)' };

// Contenedor común de las gráficas (minWidth:0 + overflow evitan que se "coma" un pedazo)
function TarjetaGrafica({ icono, titulo, subtitulo, color, colorTexto, fondo, children }) {
  return (
    <div className="eco-enter" style={{
      flex: '1 1 360px', minWidth: 0, boxSizing: 'border-box', backgroundColor: '#fff', padding: '22px 22px 14px',
      borderRadius: '24px', boxShadow: '0 14px 34px -14px rgba(15,23,42,0.18)', border: `1px solid ${colors.line}`,
      borderTop: `4px solid ${color}`, overflow: 'hidden'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
        <Insignia n={icono} color={colorTexto} fondo={fondo} size={42} />
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, color: colors.ink, fontSize: '17px', fontWeight: 800 }}>{titulo}</h3>
          <div style={{ color: colors.muted, fontSize: '12px', fontWeight: 500, marginTop: '2px' }}>{subtitulo}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

function GraficaLuz({ datos }) {
  const datosCronologicos = [...datos].slice(0, 31).reverse();
  return (
    <TarjetaGrafica icono="bolt" titulo="Consumo de electricidad" subtitulo="Lecturas recientes en kWh" color={colors.luz} colorTexto={colors.luzText} fondo="#fef3c7">
      <div style={{ width: '100%', height: 270 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datosCronologicos} margin={MARGEN_GRAFICA} barCategoryGap="20%">
            <defs>
              <linearGradient id="gradLuz" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.7} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="fecha_registro" tickFormatter={fechaCorta} {...propsEjeXFechas(datosCronologicos.length)} />
            <YAxis {...propsEjeY} />
            <Tooltip cursor={{ fill: 'rgba(245,158,11,0.08)' }} contentStyle={ESTILO_TOOLTIP} labelFormatter={fechaLarga} />
            <Legend iconType="circle" wrapperStyle={{ fontWeight: 600, fontSize: 13, paddingTop: 6 }} />
            <Bar dataKey="luz" name="Luz (kWh)" fill="url(#gradLuz)" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </TarjetaGrafica>
  );
}

function GraficaAgua({ datos }) {
  const datosCronologicos = [...datos].slice(0, 31).reverse();
  return (
    <TarjetaGrafica icono="drop" titulo="Consumo de agua" subtitulo="Lecturas recientes en m³" color={colors.agua} colorTexto={colors.aguaText} fondo="#e0f2fe">
      <div style={{ width: '100%', height: 270 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={datosCronologicos} margin={MARGEN_GRAFICA}>
            <defs>
              <linearGradient id="gradAgua" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="fecha_registro" tickFormatter={fechaCorta} {...propsEjeXFechas(datosCronologicos.length)} />
            <YAxis {...propsEjeY} />
            <Tooltip contentStyle={ESTILO_TOOLTIP} labelFormatter={fechaLarga} />
            <Legend iconType="circle" wrapperStyle={{ fontWeight: 600, fontSize: 13, paddingTop: 6 }} />
            <Area type="monotone" dataKey="agua" name="Agua (m³)" stroke={colors.agua} strokeWidth={3} fill="url(#gradAgua)"
              activeDot={{ r: 7, strokeWidth: 3, stroke: '#fff' }} dot={{ r: 3, strokeWidth: 2, fill: '#fff', stroke: colors.agua }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </TarjetaGrafica>
  );
}

// Residuos: pastel con el total del periodo + barras apiladas con la evolución diaria
function GraficaResiduos({ registros, periodo, camposHabilitados }) {
  const [vista, setVista] = useState('total');

  const tieneResiduos = (r) => [
    camposHabilitados.organicos && r.organicos,
    camposHabilitados.inorganicos && r.inorganicos,
    camposHabilitados.otros && r.otros
  ].some(v => v !== null && v !== undefined && v !== false);

  const conResiduosPeriodo = filtrarPorPeriodo(registros, periodo).filter(tieneResiduos);
  const totales = sumarRegistros(conResiduosPeriodo);

  const pieDataRaw = [
    camposHabilitados.organicos && { name: 'Orgánicos', value: Number(totales.organicos.toFixed(2)) },
    camposHabilitados.inorganicos && { name: 'Inorgánicos', value: Number(totales.inorganicos.toFixed(2)) },
    camposHabilitados.otros && { name: 'Otros', value: Number(totales.otros.toFixed(2)) },
  ].filter(d => d && d.value > 0);
  const datosGraficoPastel = pieDataRaw.length > 0 ? pieDataRaw : [{ name: 'Sin datos', value: 1 }];
  const coloresMapa = { 'Orgánicos': colors.organicos, 'Inorgánicos': colors.inorganicos, 'Otros': colors.otros };

  const porDiaMapa = {};
  registros.filter(tieneResiduos).forEach(r => {
    const d = new Date(r.fecha_registro);
    if (isNaN(d.getTime())) return;
    const clave = `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
    if (!porDiaMapa[clave]) {
      porDiaMapa[clave] = {
        clave,
        etiqueta: fechaCorta(d),
        organicos: 0, inorganicos: 0, otros: 0
      };
    }
    porDiaMapa[clave].organicos += Number(r.organicos) || 0;
    porDiaMapa[clave].inorganicos += Number(r.inorganicos) || 0;
    porDiaMapa[clave].otros += Number(r.otros) || 0;
  });
  const datosPorDia = Object.values(porDiaMapa).sort((a, b) => a.clave.localeCompare(b.clave)).slice(-31);

  const estiloTab = (activa) => ({
    padding: '7px 14px', borderRadius: '999px', cursor: 'pointer', fontWeight: 700, fontSize: '12px',
    border: `1.5px solid ${activa ? colors.organicosText : colors.line}`,
    backgroundColor: activa ? colors.organicosText : '#fff',
    color: activa ? '#fff' : colors.muted
  });

  if (!camposHabilitados.organicos && !camposHabilitados.inorganicos && !camposHabilitados.otros) {
    return null;
  }

  return (
    <TarjetaGrafica icono="leaf" titulo="Residuos" subtitulo={vista === 'total' ? periodo.etiqueta : 'Últimos 31 días en kg'} color={colors.organicos} colorTexto={colors.organicosText} fondo="#dcfce7">
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <button className="eco-btn" onClick={() => setVista('total')} style={estiloTab(vista === 'total')}>Distribución total</button>
        <button className="eco-btn" onClick={() => setVista('evolucion')} style={estiloTab(vista === 'evolucion')}>Evolución diaria</button>
      </div>

      <div style={{ width: '100%', height: 250 }}>
        <ResponsiveContainer width="100%" height="100%">
          {vista === 'total' ? (
            <PieChart>
              <Pie data={datosGraficoPastel} cx="50%" cy="46%" innerRadius={62} outerRadius={92} paddingAngle={4} cornerRadius={6} dataKey="value" stroke="none">
                {datosGraficoPastel.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={pieDataRaw.length > 0 ? coloresMapa[entry.name] : '#e2e8f0'} style={{ outline: 'none' }} />
                ))}
              </Pie>
              <Tooltip contentStyle={ESTILO_TOOLTIP} formatter={(value) => pieDataRaw.length > 0 ? `${value} kg` : '0 kg'} />
              <Legend iconType="circle" wrapperStyle={{ fontWeight: 600, fontSize: 13 }} />
            </PieChart>
          ) : (
            <BarChart data={datosPorDia} margin={MARGEN_GRAFICA}>
              <CartesianGrid strokeDasharray="3 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="etiqueta" {...propsEjeXFechas(datosPorDia.length)} />
              <YAxis {...propsEjeY} />
              <Tooltip cursor={{ fill: 'rgba(16,185,129,0.08)' }} contentStyle={ESTILO_TOOLTIP} formatter={(value) => `${Number(value).toFixed(2)} kg`} />
              <Legend iconType="circle" wrapperStyle={{ fontWeight: 600, fontSize: 13, paddingTop: 6 }} />
              {camposHabilitados.organicos && <Bar dataKey="organicos" name="Orgánicos" stackId="res" fill={colors.organicos} />}
              {camposHabilitados.inorganicos && <Bar dataKey="inorganicos" name="Inorgánicos" stackId="res" fill={colors.inorganicos} />}
              {camposHabilitados.otros && <Bar dataKey="otros" name="Otros" stackId="res" fill={colors.otros} radius={[6, 6, 0, 0]} />}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {vista === 'evolucion' && datosPorDia.length === 0 && (
        <p style={{ textAlign: 'center', color: colors.muted, fontWeight: 600, fontSize: '13px', margin: '4px 0 8px 0' }}>Aún no hay residuos registrados.</p>
      )}
    </TarjetaGrafica>
  );
}

// Tarjeta de indicador (totales del periodo seleccionado)
function TarjetaKpi({ icono, titulo, valor, unidad, color, fondo }) {
  return (
    <div className="eco-enter" style={{
      flex: '1 1 210px', backgroundColor: '#fff', borderRadius: '20px', padding: '18px 20px', border: `1px solid ${colors.line}`,
      boxShadow: '0 10px 26px -14px rgba(15,23,42,0.2)', display: 'flex', alignItems: 'center', gap: '14px'
    }}>
      <Insignia n={icono} color={color} fondo={fondo} size={46} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: colors.muted }}>{titulo}</div>
        <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '25px', fontWeight: 800, color: colors.ink, lineHeight: 1.15 }}>
          {valor}<span style={{ fontSize: '13px', fontWeight: 600, color: colors.muted, marginLeft: '5px' }}>{unidad}</span>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// SIMULACIÓN DE SENSORES (luz, agua y residuos)
// ==========================================
const MODO_DEMO = true;
const INTERVALO_SIMULACION_MS = MODO_DEMO ? 10000 : 90000;

const obtenerFechaHoy = () => new Date().toISOString().slice(0, 10);

const LIMITES_SIMULACION = {
  luz: { min: 18, max: 55, decimales: 3 },
  agua: { min: 0.3, max: 1.6, decimales: 3 },
  organicos: { min: 4, max: 20, decimales: 2 },
  inorganicos: { min: 3.5, max: 15, decimales: 2 },
  otros: { min: 0.6, max: 3.6, decimales: 2 }
};

const siguienteLectura = (actual, { min, max, decimales }) => {
  const rango = max - min;
  let valor;
  if (actual === null || actual === undefined || actual === '' || isNaN(Number(actual))) {
    valor = min + Math.random() * rango;
  } else {
    const centro = (min + max) / 2;
    const variacion = (Math.random() - 0.5) * rango * 0.14;
    const atraccion = (centro - Number(actual)) * 0.03;
    valor = Number(actual) + variacion + atraccion;
  }
  valor = Math.min(max, Math.max(min, valor));
  return Number(valor.toFixed(decimales));
};

// Una empresa "sin administrador" = ni ella ni su matriz tienen admin
const empresaSinAdmin = (e) => Number(e.total_admins || 0) === 0 && !e.cubierta_por_admin;

// ==========================================
// APP
// ==========================================
function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [hasCompany, setHasCompany] = useState(false);
  const [userRol, setUserRol] = useState('user'); // 'user' | 'admin' | 'superadmin'
  const [estadoAcceso, setEstadoAcceso] = useState('aprobado'); // 'aprobado' | 'pendiente' | 'rechazado'
  const [userData, setUserData] = useState({ id: null, nombre: '' });
  const [companyData, setCompanyData] = useState({ id: null, nombreComercial: '', rfc: '', ciudad: '', camposHabilitados: CAMPOS_DEFECTO });
  const [empresasDisponibles, setEmpresasDisponibles] = useState([]);
  const [cargandoEmpresas, setCargandoEmpresas] = useState(false);
  const [mostrarFormNuevaEmpresa, setMostrarFormNuevaEmpresa] = useState(false);
  const [nuevaEmpresa, setNuevaEmpresa] = useState({ nombreComercial: '', rfc: '', ciudad: '', empresaPadreId: '' });
  const [creandoEmpresa, setCreandoEmpresa] = useState(false);
  const [formData, setFormData] = useState({ nombre: '', correo: '', password: '' });
  const [empresasParaRegistro, setEmpresasParaRegistro] = useState([]);
  const [empresaIdRegistro, setEmpresaIdRegistro] = useState('');
  const [registros, setRegistros] = useState([]);
  const registrosRef = useRef([]);
  const datosListosRef = useRef(false);
  const [tipoReporte, setTipoReporte] = useState('actual');
  const [mesPersonalizado, setMesPersonalizado] = useState(mesActualTexto());
  const [rangoDesde, setRangoDesde] = useState(fechaTexto());
  const [rangoHasta, setRangoHasta] = useState(fechaTexto());

  // Panel global (super admin)
  const [empresasGlobal, setEmpresasGlobal] = useState([]);
  const [cargandoGlobal, setCargandoGlobal] = useState(false);
  const [formCrearAdmin, setFormCrearAdmin] = useState({ empresaId: '', nombre: '', correo: '', password: '' });
  const [creandoAdmin, setCreandoAdmin] = useState(false);
  const [mostrarFormCrearAdmin, setMostrarFormCrearAdmin] = useState(false);
  const [candidatosAdmin, setCandidatosAdmin] = useState([]);
  const [filtroSinAdmin, setFiltroSinAdmin] = useState(false);
  const formAdminRef = useRef(null);

  // Resumen de la empresa y sus sucursales (admin / super admin dentro de una empresa)
  const [resumenEmpresa, setResumenEmpresa] = useState([]);
  const [cargandoResumen, setCargandoResumen] = useState(false);

  // Usuarios de la empresa
  const [mostrarUsuarios, setMostrarUsuarios] = useState(false);
  const [usuariosEmpresa, setUsuariosEmpresa] = useState([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(false);
  const [mostrarFormUsuario, setMostrarFormUsuario] = useState(false);
  const [formNuevoUsuario, setFormNuevoUsuario] = useState({ nombre: '', correo: '', password: '', empresaId: '', rol: 'user' });
  const [creandoUsuario, setCreandoUsuario] = useState(false);

  // Solicitudes de acceso pendientes
  const [mostrarPendientes, setMostrarPendientes] = useState(false);
  const [usuariosPendientes, setUsuariosPendientes] = useState([]);
  const [cargandoPendientes, setCargandoPendientes] = useState(false);

  // Configuración de la empresa (renombrar + campos habilitados)
  const [mostrarConfigEmpresa, setMostrarConfigEmpresa] = useState(false);
  const [datosEdicionEmpresa, setDatosEdicionEmpresa] = useState({ nombreComercial: '', rfc: '', ciudad: '' });
  const [camposEdicion, setCamposEdicion] = useState(CAMPOS_DEFECTO);
  const [guardandoConfig, setGuardandoConfig] = useState(false);

  const [luz, setLuz] = useState({ actual: '' });
  const [agua, setAgua] = useState({ actual: '' });
  const [residuos, setResiduos] = useState({ organicos: '', inorganicos: '', otros: '' });
  const [editingRowId, setEditingRowId] = useState(null);
  const [editRowData, setEditRowData] = useState({});

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { sender: 'bot', text: '¡Hola! Soy el Asistente Virtual de EcoTrack. ¿En qué te puedo ayudar hoy?' }
  ]);
  const [alerta, setAlerta] = useState({ mostrar: false, mensaje: '', tipo: 'error' });

  const periodo = obtenerPeriodo(tipoReporte, { mesPersonalizado, desde: rangoDesde, hasta: rangoHasta });
  const camposHabilitados = { ...CAMPOS_DEFECTO, ...(companyData.camposHabilitados || {}) };
  const esAdministrador = userRol === 'admin' || userRol === 'superadmin';
  const esSuperAdmin = userRol === 'superadmin';

  // La página ya está en español: se le indica al navegador que NO la traduzca automáticamente
  // (el traductor expandía "sep" a "septiembre" en las gráficas y cambiaba textos como "Residuos")
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('lang', 'es');
    html.setAttribute('translate', 'no');
    html.classList.add('notranslate');
    if (!document.querySelector('meta[name="google"][content="notranslate"]')) {
      const meta = document.createElement('meta');
      meta.name = 'google';
      meta.content = 'notranslate';
      document.head.appendChild(meta);
    }
  }, []);

  const mostrarAlerta = (mensaje, tipo = 'error') => {
    setAlerta({ mostrar: true, mensaje, tipo });
    setTimeout(() => {
      setAlerta(prev => prev.mensaje === mensaje ? { ...prev, mostrar: false } : prev);
    }, 4500);
  };

  const cargarDatos = async () => {
    if (!companyData.id) return;
    try {
      const res = await fetch(`${API_BASE}/api/registros?empresa_id=${companyData.id}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        registrosRef.current = data;
        datosListosRef.current = true;
        setRegistros(data);
      }
    } catch (error) {
      console.error("Error cargando historial:", error);
    }
  };

  const cargarEmpresasParaRegistro = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/empresas`);
      const data = await res.json();
      if (Array.isArray(data)) setEmpresasParaRegistro(data);
    } catch (error) {
      console.error("Error cargando empresas para registro:", error);
    }
  };

  const cargarEmpresasPropias = async () => {
    if (!companyData.id) return;
    setCargandoEmpresas(true);
    try {
      const res = await fetch(`${API_BASE}/api/empresas/mias?empresa_id=${companyData.id}`);
      const data = await res.json();
      if (Array.isArray(data)) setEmpresasDisponibles(data);
    } catch (error) {
      console.error("Error cargando empresas propias:", error);
    } finally {
      setCargandoEmpresas(false);
    }
  };

  const cargarResumenGlobal = async () => {
    setCargandoGlobal(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/global/empresas`);
      const data = await res.json();
      if (Array.isArray(data)) setEmpresasGlobal(data);
    } catch (error) {
      console.error("Error cargando panel global:", error);
    } finally {
      setCargandoGlobal(false);
    }
  };

  const cargarResumen = async () => {
    if (!companyData.id) return;
    setCargandoResumen(true);
    try {
      const res = await fetch(`${API_BASE}/api/empresas/resumen?empresa_id=${companyData.id}`);
      const data = await res.json();
      if (Array.isArray(data)) setResumenEmpresa(data);
    } catch (error) {
      console.error("Error cargando resumen de la empresa:", error);
    } finally {
      setCargandoResumen(false);
    }
  };

  const cargarUsuariosEmpresa = async () => {
    if (!companyData.id) return;
    setCargandoUsuarios(true);
    try {
      const res = await fetch(`${API_BASE}/api/usuarios?empresa_id=${companyData.id}&incluir_sucursales=true`);
      const data = await res.json();
      if (Array.isArray(data)) setUsuariosEmpresa(data);
    } catch (error) {
      console.error("Error cargando usuarios de la empresa:", error);
    } finally {
      setCargandoUsuarios(false);
    }
  };

  const cargarPendientes = async () => {
    if (!companyData.id) return;
    setCargandoPendientes(true);
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/pendientes?empresa_id=${companyData.id}&incluir_sucursales=true`);
      const data = await res.json();
      if (Array.isArray(data)) setUsuariosPendientes(data);
    } catch (error) {
      console.error("Error cargando solicitudes pendientes:", error);
    } finally {
      setCargandoPendientes(false);
    }
  };

  // Usuarios de una empresa que se pueden promover a administrador (panel global)
  const cargarCandidatos = async (empresaId) => {
    if (!empresaId) { setCandidatosAdmin([]); return; }
    try {
      const res = await fetch(`${API_BASE}/api/usuarios?empresa_id=${empresaId}&incluir_sucursales=false&estado=todos`);
      const data = await res.json();
      if (Array.isArray(data)) setCandidatosAdmin(data.filter(u => u.rol === 'user'));
    } catch (error) {
      console.error("Error cargando candidatos a administrador:", error);
    }
  };

  const resolverSolicitud = async (usuarioId, estado) => {
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${usuarioId}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(estado === 'aprobado' ? "Acceso aprobado." : "Acceso actualizado.", 'success');
        setUsuariosPendientes(prev => prev.filter(u => u.id !== usuarioId));
        setUsuariosEmpresa(prev => prev.filter(u => u.id !== usuarioId));
        cargarResumen();
        if (estado === 'aprobado' && mostrarUsuarios) cargarUsuariosEmpresa();
      } else {
        mostrarAlerta(data.message || "No se pudo actualizar el estado.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al actualizar el estado.", 'error');
    }
  };

  const cambiarRolUsuario = async (usuarioId, rol) => {
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${usuarioId}/rol`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol, actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(rol === 'admin' ? "Ahora es administrador de esta empresa." : "Ahora es usuario normal.", 'success');
        cargarUsuariosEmpresa();
        cargarResumen();
      } else {
        mostrarAlerta(data.message || "No se pudo cambiar el rol.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al cambiar el rol.", 'error');
    }
  };

  const eliminarUsuario = async (u) => {
    if (!window.confirm(`¿Eliminar definitivamente la cuenta de "${u.nombre}" (${u.correo})? Esta acción es irreversible.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${u.id}?actuante_id=${userData.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta("Cuenta eliminada.", 'success');
        setUsuariosEmpresa(prev => prev.filter(x => x.id !== u.id));
        cargarResumen();
      } else {
        mostrarAlerta(data.message || "No se pudo eliminar la cuenta.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al eliminar la cuenta.", 'error');
    }
  };

  const restablecerPassword = async (u) => {
    const nueva = window.prompt(`Nueva contraseña para ${u.nombre} (mínimo 6 caracteres):`);
    if (nueva === null) return;
    if (nueva.trim().length < 6) return mostrarAlerta("La contraseña debe tener mínimo 6 caracteres.", 'error');
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${u.id}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: nueva.trim(), actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) mostrarAlerta(`Contraseña de ${u.nombre} restablecida.`, 'success');
      else mostrarAlerta(data.message || "No se pudo restablecer la contraseña.", 'error');
    } catch (error) {
      mostrarAlerta("Error de conexión al restablecer la contraseña.", 'error');
    }
  };

  const moverUsuario = async (u, empresaIdDestino) => {
    if (!empresaIdDestino || Number(empresaIdDestino) === Number(u.empresa_id)) return;
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${u.id}/empresa`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ empresa_id: Number(empresaIdDestino), actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`${u.nombre} fue movido de sucursal.`, 'success');
        cargarUsuariosEmpresa();
        cargarResumen();
      } else {
        mostrarAlerta(data.message || "No se pudo mover al usuario.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al mover al usuario.", 'error');
    }
  };

  const crearUsuarioDirecto = async () => {
    const { nombre, correo, password, empresaId, rol } = formNuevoUsuario;
    const empresaFinal = empresaId || companyData.id;
    if (nombre.trim().length < 3) return mostrarAlerta("El nombre debe tener por lo menos 3 caracteres.", 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return mostrarAlerta("Correo electrónico inválido.", 'error');
    if (password.trim().length < 6) return mostrarAlerta("La contraseña debe tener un mínimo de 6 caracteres.", 'error');
    setCreandoUsuario(true);
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/crear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(), correo: correo.trim().toLowerCase(), password: password.trim(),
          rol, empresaId: Number(empresaFinal), actuante_id: userData.id
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`Cuenta de "${data.usuario.nombre}" creada y aprobada.`, 'success');
        setFormNuevoUsuario({ nombre: '', correo: '', password: '', empresaId: '', rol: 'user' });
        setMostrarFormUsuario(false);
        cargarUsuariosEmpresa();
        cargarResumen();
      } else {
        mostrarAlerta(data.message || "No se pudo crear la cuenta.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al crear la cuenta.", 'error');
    } finally {
      setCreandoUsuario(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn && hasCompany && companyData.id) {
      cargarDatos();
      const intervalo = setInterval(cargarDatos, 60000);
      return () => clearInterval(intervalo);
    }
  }, [isLoggedIn, hasCompany, companyData.id]);

  useEffect(() => {
    if (!isLoggedIn || hasCompany) return;
    if (userRol === 'superadmin') cargarResumenGlobal();
    else if (userRol === 'admin') cargarEmpresasPropias();
  }, [isLoggedIn, hasCompany, userRol, companyData.id]);

  // Al entrar a una empresa como administrador: resumen de sucursales y lista de sucursales
  useEffect(() => {
    if (isLoggedIn && hasCompany && companyData.id && esAdministrador) {
      cargarResumen();
      cargarEmpresasPropias();
    }
  }, [isLoggedIn, hasCompany, companyData.id, userRol]);

  useEffect(() => {
    if (isRegistering) cargarEmpresasParaRegistro();
  }, [isRegistering]);

  // Simulación continua de luz, agua y residuos (respeta los campos habilitados)
  useEffect(() => {
    if (!isLoggedIn || !hasCompany || !companyData.id) return;

    datosListosRef.current = false;
    registrosRef.current = [];
    let enCurso = false;

    const ejecutarTick = async () => {
      if (enCurso || !datosListosRef.current) return;
      if (!MODO_DEMO) {
        const hora = new Date().getHours();
        if (hora < 7 || hora > 21) return;
      }
      enCurso = true;
      try {
        const hoy = obtenerFechaHoy();
        const filaHoy = registrosRef.current.find(
          r => r.origen === 'simulacion' && String(r.fecha_registro).slice(0, 10) === hoy
        );
        const lectura = {};
        Object.keys(LIMITES_SIMULACION).forEach(campo => {
          if (camposHabilitados[campo]) {
            lectura[campo] = siguienteLectura(filaHoy ? filaHoy[campo] : null, LIMITES_SIMULACION[campo]);
          }
        });

        await fetch(`${API_BASE}/api/registros`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...lectura, empresa_id: companyData.id, origen: 'simulacion' })
        });
        await cargarDatos();
      } catch (error) {
        console.error('Error de simulación:', error);
      } finally {
        enCurso = false;
      }
    };

    const primerTick = setTimeout(ejecutarTick, 3000);
    const tick = setInterval(ejecutarTick, INTERVALO_SIMULACION_MS);
    return () => {
      clearTimeout(primerTick);
      clearInterval(tick);
    };
  }, [isLoggedIn, hasCompany, companyData.id, companyData.camposHabilitados]);

  const reiniciarPanelesGestion = () => {
    setMostrarUsuarios(false);
    setUsuariosEmpresa([]);
    setMostrarFormUsuario(false);
    setMostrarPendientes(false);
    setUsuariosPendientes([]);
    setMostrarConfigEmpresa(false);
    setResumenEmpresa([]);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setHasCompany(false);
    setUserRol('user');
    setEstadoAcceso('aprobado');
    setUserData({ id: null, nombre: '' });
    setEditingRowId(null);
    setEditRowData({});
    setLuz({ actual: '' });
    setAgua({ actual: '' });
    setResiduos({ organicos: '', inorganicos: '', otros: '' });
    setFormData({ nombre: '', correo: '', password: '' });
    setCompanyData({ id: null, nombreComercial: '', rfc: '', ciudad: '', camposHabilitados: CAMPOS_DEFECTO });
    setMostrarFormNuevaEmpresa(false);
    setNuevaEmpresa({ nombreComercial: '', rfc: '', ciudad: '', empresaPadreId: '' });
    reiniciarPanelesGestion();
    setEmpresasGlobal([]);
    setEmpresasDisponibles([]);
    setMostrarFormCrearAdmin(false);
    setCandidatosAdmin([]);
    setFiltroSinAdmin(false);
  };

  const handleCambiarEmpresa = () => {
    setHasCompany(false);
    setRegistros([]);
    setEditingRowId(null);
    setEditRowData({});
    reiniciarPanelesGestion();
  };

  const handleCrearEmpresa = async () => {
    const nombreValido = nuevaEmpresa.nombreComercial.trim();
    if (!nombreValido) return mostrarAlerta("Ingresa el nombre comercial de la nueva empresa.", 'error');
    setCreandoEmpresa(true);
    try {
      const res = await fetch(`${API_BASE}/api/empresas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombreComercial: nombreValido,
          rfc: nuevaEmpresa.rfc.trim(),
          ciudad: nuevaEmpresa.ciudad.trim(),
          empresaPadreId: userRol === 'admin' ? companyData.id : (nuevaEmpresa.empresaPadreId ? Number(nuevaEmpresa.empresaPadreId) : null),
          actuante_id: userData.id
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`"${data.empresa.nombre_comercial}" creada correctamente.`, 'success');
        if (userRol === 'superadmin') {
          cargarResumenGlobal();
        } else {
          setEmpresasDisponibles(prev => [...prev, data.empresa]);
        }
        setNuevaEmpresa({ nombreComercial: '', rfc: '', ciudad: '', empresaPadreId: '' });
        setMostrarFormNuevaEmpresa(false);
      } else {
        mostrarAlerta(data.message || "No se pudo crear la empresa.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al crear la empresa.", 'error');
    } finally {
      setCreandoEmpresa(false);
    }
  };

  const eliminarEmpresaGlobal = async (empresa) => {
    const advertencia = `¿Eliminar "${empresa.nombre_comercial}" junto con sus ${empresa.total_usuarios} usuario(s) y ${empresa.total_registros} registro(s)? Esta acción es irreversible.`;
    if (!window.confirm(advertencia)) return;
    try {
      const res = await fetch(`${API_BASE}/api/empresas/${empresa.id}?actuante_id=${userData.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`"${empresa.nombre_comercial}" eliminada.`, 'success');
        setEmpresasGlobal(prev => prev.filter(e => e.id !== empresa.id));
      } else {
        mostrarAlerta(data.message || "No se pudo eliminar la empresa.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al eliminar la empresa.", 'error');
    }
  };

  // Abre el formulario de administrador ya apuntando a la empresa elegida
  const abrirAsignarAdmin = (emp) => {
    setFormCrearAdmin({ empresaId: String(emp.id), nombre: '', correo: '', password: '' });
    setMostrarFormCrearAdmin(true);
    cargarCandidatos(emp.id);
    setTimeout(() => {
      if (formAdminRef.current) formAdminRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const handleCrearAdmin = async () => {
    const { empresaId, nombre, correo, password } = formCrearAdmin;
    if (!empresaId) return mostrarAlerta("Selecciona la empresa para ese administrador.", 'error');
    if (!nombre.trim() || !correo.trim() || password.trim().length < 6) {
      return mostrarAlerta("Llena nombre, correo y una contraseña de al menos 6 caracteres.", 'error');
    }
    setCreandoAdmin(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/crear-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: nombre.trim(), correo: correo.trim().toLowerCase(), password: password.trim(), empresaId, actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`Administrador "${data.usuario.nombre}" creado para esa empresa.`, 'success');
        setFormCrearAdmin({ empresaId: '', nombre: '', correo: '', password: '' });
        setCandidatosAdmin([]);
        setMostrarFormCrearAdmin(false);
        cargarResumenGlobal();
      } else {
        mostrarAlerta(data.message || "No se pudo crear el administrador.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al crear el administrador.", 'error');
    } finally {
      setCreandoAdmin(false);
    }
  };

  const promoverCandidato = async (usuario) => {
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${usuario.id}/rol`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol: 'admin', actuante_id: userData.id })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        mostrarAlerta(`${usuario.nombre} ahora es administrador.`, 'success');
        setCandidatosAdmin(prev => prev.filter(u => u.id !== usuario.id));
        cargarResumenGlobal();
      } else {
        mostrarAlerta(data.message || "No se pudo promover al usuario.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al promover al usuario.", 'error');
    }
  };

  const abrirConfigEmpresa = () => {
    setDatosEdicionEmpresa({
      nombreComercial: companyData.nombreComercial || '',
      rfc: companyData.rfc || '',
      ciudad: companyData.ciudad || ''
    });
    setCamposEdicion(camposHabilitados);
    setMostrarConfigEmpresa(!mostrarConfigEmpresa);
  };

  const guardarConfigEmpresa = async () => {
    setGuardandoConfig(true);
    try {
      const resDatos = await fetch(`${API_BASE}/api/empresas/${companyData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...datosEdicionEmpresa, actuante_id: userData.id })
      });
      const resCampos = await fetch(`${API_BASE}/api/empresas/${companyData.id}/campos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campos: camposEdicion, actuante_id: userData.id })
      });
      const dataDatos = await resDatos.json();
      const dataCampos = await resCampos.json();
      if (resDatos.ok && dataDatos.success && resCampos.ok && dataCampos.success) {
        setCompanyData(prev => ({
          ...prev,
          nombreComercial: dataDatos.empresa.nombre_comercial,
          rfc: dataDatos.empresa.rfc,
          ciudad: dataDatos.empresa.ciudad,
          camposHabilitados: dataCampos.empresa.campos_habilitados
        }));
        mostrarAlerta("Configuración de la empresa actualizada.", 'success');
        setMostrarConfigEmpresa(false);
        cargarResumen();
      } else {
        mostrarAlerta("No se pudo guardar la configuración.", 'error');
      }
    } catch (error) {
      mostrarAlerta("Error de conexión al guardar la configuración.", 'error');
    } finally {
      setGuardandoConfig(false);
    }
  };

  const formatearFecha = (fechaRaw) => {
    if (!fechaRaw) return new Date().toLocaleDateString();
    const d = new Date(fechaRaw);
    return isNaN(d.getTime()) ? new Date().toLocaleDateString() : d.toLocaleDateString();
  };

  // Chatbot de soporte
  const gestionarEnvioMensaje = (textoDirecto = null) => {
    const textoAEnviar = textoDirecto || chatInput;
    if (!textoAEnviar.trim()) return;

    setChatMessages(prev => [...prev, { sender: 'user', text: textoAEnviar }]);
    const textoGuardado = textoAEnviar.toLowerCase();
    if (!textoDirecto) setChatInput('');

    setTimeout(() => {
      let respuestaBot = 'Si presentas problemas técnicos avanzados, por favor escribe a asistencia.ecotrack@gmail.com';

      if (textoGuardado.includes('hola') || textoGuardado.includes('buenos') || textoGuardado.includes('buenas')) {
        respuestaBot = '¡Hola! Bienvenido al soporte de EcoTrack. Estoy aquí para resolver tus dudas sobre el acceso o el uso básico del sistema.';
      } else if (textoGuardado.includes('contraseña') || textoGuardado.includes('password') || textoGuardado.includes('entrar')) {
        respuestaBot = 'Si olvidaste tu contraseña, pídele al administrador de tu empresa que la restablezca desde su panel, o utiliza el botón "Contactar al Administrador" en la pantalla de inicio de sesión.';
      } else if (textoGuardado.includes('pendiente') || textoGuardado.includes('aprob')) {
        respuestaBot = 'Si tu cuenta está "pendiente", significa que el administrador de tu empresa aún no aprueba tu acceso. Pídele que entre a su panel y te acepte en la sección de solicitudes.';
      } else if (textoGuardado.includes('registro') || textoGuardado.includes('cuenta') || textoGuardado.includes('crear cuenta')) {
        respuestaBot = 'Puedes crear una cuenta personal haciendo clic en el enlace "¿No tienes cuenta? Regístrate aquí" debajo del botón de Entrar. Tu acceso debe ser aprobado por el administrador de la empresa que elijas.';
      } else if (textoGuardado.includes('empresa')) {
        respuestaBot = 'Al iniciar sesión puedes elegir la empresa (o sucursal) con la que quieres trabajar, o crear una nueva con el botón correspondiente en esa misma pantalla.';
      } else if (textoGuardado.includes('sensor')) {
        respuestaBot = 'Los sensores de luz y agua envían sus lecturas automáticamente y el panel se actualiza solo, sin que tengas que hacer nada.';
      } else if (textoGuardado.includes('pdf') || textoGuardado.includes('reporte') || textoGuardado.includes('excel') || textoGuardado.includes('csv')) {
        respuestaBot = 'Puedes descargar tu reporte en PDF, CSV o Excel desde los botones en la parte superior del dashboard, eligiendo el periodo exacto que necesites: un día, varios días, una semana, un mes o un rango de fechas personalizado.';
      } else if (textoGuardado.includes('gracias')) {
        respuestaBot = '¡Con gusto! Si te surge otra duda, aquí estaré.';
      } else if (textoGuardado.includes('qué es') || textoGuardado.includes('ecotrack') || textoGuardado.includes('funciona')) {
        respuestaBot = 'EcoTrack es una plataforma diseñada para auditar y gestionar el impacto ecológico corporativo mediante el monitoreo de consumos y residuos.';
      }

      setChatMessages(prev => [...prev, { sender: 'bot', text: respuestaBot }]);
    }, 800);
  };

  // ==========================================
  // EXPORTACIÓN (PDF / CSV / EXCEL)
  // ==========================================
  const fechaParaExportar = (fechaRaw) => {
    const d = new Date(fechaRaw);
    if (isNaN(d.getTime())) return '';
    return `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;
  };

  const obtenerRegistrosParaExportar = (orden = 'asc') => {
    const ahora = new Date();
    const lista = [...filtrarPorPeriodo(registros, periodo)].sort((a, b) =>
      orden === 'asc'
        ? new Date(a.fecha_registro) - new Date(b.fecha_registro)
        : new Date(b.fecha_registro) - new Date(a.fecha_registro)
    );
    return { lista, ahora };
  };

  const validarPeriodoElegido = () => {
    if (tipoReporte === 'personalizado' && !/^\d{4}-\d{2}$/.test(mesPersonalizado || '')) {
      mostrarAlerta("Selecciona el mes que quieres descargar.", 'error');
      return false;
    }
    if (tipoReporte === 'rango') {
      if (!rangoDesde || !rangoHasta) {
        mostrarAlerta("Selecciona la fecha de inicio y de fin del rango.", 'error');
        return false;
      }
      if (new Date(rangoDesde) > new Date(rangoHasta)) {
        mostrarAlerta("La fecha de inicio no puede ser posterior a la fecha de fin.", 'error');
        return false;
      }
    }
    return true;
  };

  const generarReportePDF = () => {
    try {
      if (!validarPeriodoElegido()) return;
      const { lista, ahora } = obtenerRegistrosParaExportar('desc');

      if (lista.length === 0) {
        return mostrarAlerta("No hay registros almacenados en el periodo seleccionado para exportar.", 'error');
      }

      // ---------- Base del documento ----------
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const ANCHO = 210, M = 14, CW = ANCHO - M * 2;
      const C = {
        verde: [22, 163, 74], verdeOsc: [6, 78, 59], tinta: [15, 23, 42], gris: [100, 116, 139],
        linea: [226, 232, 240], fondo: [248, 250, 252], blanco: [255, 255, 255], menta: [220, 252, 231],
        luz: [180, 83, 9], luzBarra: [245, 158, 11],
        agua: [3, 105, 161], aguaBarra: [14, 165, 233],
        org: [21, 128, 61], orgBarra: [16, 185, 129],
        ino: [15, 118, 110], inoBarra: [20, 184, 166],
        otr: [185, 28, 28], otrBarra: [249, 115, 22]
      };
      const empresaNombre = companyData.nombreComercial || 'EcoTrack Principal';
      const generadoPor = `${userData.nombre || 'Usuario'} (${(userRol || 'user').toUpperCase()})`;

      doc.setProperties({
        title: `Reporte de Sostenibilidad - ${empresaNombre}`,
        subject: periodo.etiqueta,
        author: userData.nombre || 'EcoTrack',
        creator: 'Plataforma EcoTrack'
      });

      const texto = (txt, x, y, { size = 10, style = 'normal', color = C.tinta, align = 'left' } = {}) => {
        doc.setFont('helvetica', style);
        doc.setFontSize(size);
        doc.setTextColor(...color);
        doc.text(String(txt), x, y, { align });
      };

      const aplicarTabla = (opciones) => {
        if (typeof autoTable === 'function') {
          autoTable(doc, opciones);
        } else if (typeof doc.autoTable === 'function') {
          doc.autoTable(opciones);
        } else {
          throw new Error("No se pudo vincular el generador de tablas jsPDF.");
        }
      };

      const tipoResiduos = [
        { k: 'organicos', nombre: 'Orgánicos', color: C.orgBarra, texto: C.org },
        { k: 'inorganicos', nombre: 'Inorgánicos', color: C.inoBarra, texto: C.ino },
        { k: 'otros', nombre: 'Otros', color: C.otrBarra, texto: C.otr }
      ].filter(r => camposHabilitados[r.k]);
      const hayResiduos = tipoResiduos.length > 0;
      const t = sumarRegistros(lista);
      const resTotal = tipoResiduos.reduce((a, r) => a + t[r.k], 0);

      // ---------- Portada / encabezado ----------
      doc.setFillColor(...C.verdeOsc);
      doc.rect(0, 0, ANCHO, 42, 'F');
      try {
        doc.setGState(new doc.GState({ opacity: 0.08 }));
        doc.setFillColor(...C.blanco);
        doc.circle(ANCHO - 14, 6, 34, 'F');
        doc.circle(ANCHO - 62, 44, 20, 'F');
        doc.setGState(new doc.GState({ opacity: 1 }));
      } catch (e) { /* decoración opcional */ }
      doc.setFillColor(...C.verde);
      doc.rect(0, 42, ANCHO, 2.2, 'F');

      doc.setFillColor(...C.blanco);
      doc.circle(M + 8, 21, 8, 'F');
      texto('E', M + 8, 24.4, { size: 18, style: 'bold', color: C.verdeOsc, align: 'center' });
      texto('PLATAFORMA ECOTRACK', M + 21, 14.5, { size: 8, style: 'bold', color: [167, 243, 208] });
      texto('Reporte de Sostenibilidad', M + 21, 25, { size: 21, style: 'bold', color: C.blanco });
      texto('Gestión ambiental corporativa', M + 21, 32, { size: 9.5, color: [209, 250, 229] });
      texto('Emitido el', ANCHO - M, 14.5, { size: 8, color: [167, 243, 208], align: 'right' });
      texto(fechaParaExportar(ahora), ANCHO - M, 21, { size: 11, style: 'bold', color: C.blanco, align: 'right' });

      // ---------- Datos generales ----------
      let y = 53;
      doc.setFillColor(...C.fondo);
      doc.setDrawColor(...C.linea);
      doc.setLineWidth(0.3);
      doc.roundedRect(M, y, CW, 27, 3, 3, 'FD');
      const celda = (etiqueta, valor, x, yy) => {
        texto(etiqueta, x, yy, { size: 7.5, style: 'bold', color: C.gris });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        const linea = doc.splitTextToSize(String(valor), CW / 2 - 12)[0];
        texto(linea, x, yy + 5.5, { size: 11, style: 'bold' });
      };
      celda('EMPRESA', empresaNombre, M + 6, y + 8);
      celda('PERIODO', periodo.etiqueta, M + CW / 2 + 2, y + 8);
      celda('GENERADO POR', generadoPor, M + 6, y + 19.5);
      celda('REGISTROS INCLUIDOS', lista.length, M + CW / 2 + 2, y + 19.5);
      y += 27 + 9;

      // ---------- Indicadores ----------
      const kpis = [];
      if (camposHabilitados.luz) kpis.push({ etiqueta: 'Electricidad', valor: fmt(t.luz, 1), unidad: 'kWh', color: C.luzBarra });
      if (camposHabilitados.agua) kpis.push({ etiqueta: 'Agua', valor: fmt(t.agua, 2), unidad: 'm³', color: C.aguaBarra });
      if (hayResiduos) kpis.push({ etiqueta: 'Residuos totales', valor: fmt(resTotal, 1), unidad: 'kg', color: C.orgBarra });
      if (kpis.length > 0) {
        const hueco = 5;
        const ancho = (CW - hueco * (kpis.length - 1)) / kpis.length;
        kpis.forEach((k, i) => {
          const x = M + i * (ancho + hueco);
          doc.setFillColor(...C.blanco);
          doc.setDrawColor(...C.linea);
          doc.roundedRect(x, y, ancho, 26, 3, 3, 'FD');
          doc.setFillColor(...k.color);
          doc.roundedRect(x, y + 3, 2.4, 20, 1.2, 1.2, 'F');
          texto(k.etiqueta, x + 8, y + 9, { size: 9, style: 'bold', color: C.gris });
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(19);
          const anchoValor = doc.getTextWidth(k.valor);
          texto(k.valor, x + 8, y + 20, { size: 19, style: 'bold' });
          texto(k.unidad, x + 8 + anchoValor + 1.8, y + 20, { size: 10, color: C.gris });
        });
        y += 26 + 11;
      }

      const titulo = (txt) => {
        doc.setFillColor(...C.verde);
        doc.roundedRect(M, y - 4.4, 1.6, 5.8, 0.8, 0.8, 'F');
        texto(txt, M + 4.5, y, { size: 12.5, style: 'bold', color: C.verdeOsc });
        y += 5;
      };

      // ---------- Distribución de residuos ----------
      if (hayResiduos && resTotal > 0) {
        titulo('Distribución de residuos');
        const segmentos = tipoResiduos.map(r => ({ ...r, valor: t[r.k] })).filter(s => s.valor > 0);
        let x = M;
        segmentos.forEach(s => {
          const w = CW * s.valor / resTotal;
          doc.setFillColor(...s.color);
          doc.rect(x, y + 1, Math.max(w - 0.6, 0.5), 7, 'F');
          x += w;
        });
        const colLeyenda = CW / segmentos.length;
        segmentos.forEach((s, i) => {
          const lx = M + i * colLeyenda;
          doc.setFillColor(...s.color);
          doc.roundedRect(lx, y + 12.2, 3.2, 3.2, 0.8, 0.8, 'F');
          texto(s.nombre, lx + 5.5, y + 15, { size: 9.5, style: 'bold' });
          texto(`${fmt(s.valor, 2)} kg · ${fmt(s.valor / resTotal * 100, 0)}%`, lx + 5.5, y + 20, { size: 9, color: C.gris });
        });
        y += 20 + 11;
      }

      // ---------- Detalle de registros ----------
      if (y > 225) { doc.addPage(); y = 24; }
      titulo('Detalle de registros');

      const vacio = (v) => v === null || v === undefined || v === '';
      const columnas = [{ cabecera: 'Fecha', valor: r => formatearFecha(r.fecha_registro), color: C.tinta, total: 'Total' }];
      if (camposHabilitados.luz) columnas.push({ cabecera: 'Luz (kWh)', valor: r => vacio(r.luz) ? '—' : fmt(r.luz, 2), color: C.luz, total: fmt(t.luz, 2) });
      if (camposHabilitados.agua) columnas.push({ cabecera: 'Agua (m³)', valor: r => vacio(r.agua) ? '—' : fmt(r.agua, 3), color: C.agua, total: fmt(t.agua, 3) });
      tipoResiduos.forEach(tr => {
        columnas.push({ cabecera: `${tr.nombre} (kg)`, valor: r => vacio(r[tr.k]) ? '—' : fmt(r[tr.k], 2), color: tr.texto, total: fmt(t[tr.k], 2) });
      });
      if (tipoResiduos.length > 1) {
        columnas.push({
          cabecera: 'Total residuos (kg)',
          valor: r => tipoResiduos.some(tr => !vacio(r[tr.k])) ? fmt(tipoResiduos.reduce((a, tr) => a + (Number(r[tr.k]) || 0), 0), 2) : '—',
          color: C.verdeOsc,
          total: fmt(resTotal, 2)
        });
      }

      const margenTabla = { top: 16, left: M, right: M, bottom: 20 };
      const columnStyles = {};
      columnas.forEach((c, i) => {
        columnStyles[i] = { textColor: c.color, halign: i === 0 ? 'left' : 'right', fontStyle: i === 0 ? 'normal' : 'bold' };
      });

      aplicarTabla({
        head: [columnas.map(c => c.cabecera)],
        body: lista.map(r => columnas.map(c => c.valor(r))),
        foot: [columnas.map(c => c.total)],
        showFoot: 'lastPage',
        startY: y + 2,
        margin: margenTabla,
        theme: 'striped',
        styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 3.2, bottom: 3.2, left: 4, right: 4 }, textColor: C.tinta, lineWidth: 0 },
        headStyles: { fillColor: C.verdeOsc, textColor: C.blanco, fontStyle: 'bold', fontSize: 9.5 },
        footStyles: { fillColor: C.menta, textColor: C.verdeOsc, fontStyle: 'bold', fontSize: 10 },
        alternateRowStyles: { fillColor: C.fondo },
        columnStyles,
        didParseCell: (data) => {
          if (data.section === 'head' || data.section === 'foot') {
            data.cell.styles.halign = data.column.index === 0 ? 'left' : 'right';
          }
        }
      });
      y = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y + 40) + 12;

      // ---------- Total del día ----------
      const hoyTexto = fechaParaExportar(ahora);
      const filasHoy = lista.filter(r => fechaParaExportar(r.fecha_registro) === hoyTexto);
      if (filasHoy.length > 0) {
        if (y > 228) { doc.addPage(); y = 24; }
        titulo(`Total del día (${hoyTexto})`);
        const th = sumarRegistros(filasHoy);
        const resHoy = tipoResiduos.reduce((a, tr) => a + th[tr.k], 0);
        const filasDia = [['Registros incluidos', String(filasHoy.length)]];
        if (camposHabilitados.luz) filasDia.push(['Luz (kWh)', fmt(th.luz, 2)]);
        if (camposHabilitados.agua) filasDia.push(['Agua (m³)', fmt(th.agua, 3)]);
        tipoResiduos.forEach(tr => filasDia.push([`Residuos ${tr.nombre.toLowerCase()} (kg)`, fmt(th[tr.k], 2)]));
        if (hayResiduos) filasDia.push([{ content: 'Residuos totales (kg)', styles: { fontStyle: 'bold' } }, { content: fmt(resHoy, 2), styles: { fontStyle: 'bold' } }]);

        aplicarTabla({
          head: [['Concepto', 'Total']],
          body: filasDia,
          startY: y + 2,
          margin: margenTabla,
          tableWidth: 112,
          theme: 'striped',
          styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 3, bottom: 3, left: 4, right: 4 }, textColor: C.tinta, lineWidth: 0 },
          headStyles: { fillColor: C.verdeOsc, textColor: C.blanco, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: C.fondo },
          columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right', fontStyle: 'bold' } },
          didParseCell: (data) => {
            if (data.section === 'head') data.cell.styles.halign = data.column.index === 0 ? 'left' : 'right';
          }
        });
        y = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y + 50) + 10;
      }

      // ---------- Nota final ----------
      if (y > 262) { doc.addPage(); y = 24; }
      texto('Unidades: electricidad en kWh, agua en m³ y residuos en kg. Reporte generado automáticamente por la plataforma EcoTrack.', M, y, { size: 8, style: 'italic', color: C.gris });

      // ---------- Encabezado de continuación y pie de página (todas las hojas) ----------
      const totalPaginas = doc.internal.getNumberOfPages();
      for (let pagina = 1; pagina <= totalPaginas; pagina++) {
        doc.setPage(pagina);
        if (pagina > 1) {
          doc.setFillColor(...C.verdeOsc);
          doc.rect(0, 0, ANCHO, 10, 'F');
          doc.setFillColor(...C.verde);
          doc.rect(0, 10, ANCHO, 0.9, 'F');
          texto('EcoTrack · Reporte de Sostenibilidad', M, 6.4, { size: 8.5, style: 'bold', color: C.blanco });
          texto(empresaNombre, ANCHO - M, 6.4, { size: 8.5, color: [209, 250, 229], align: 'right' });
        }
        doc.setDrawColor(...C.linea);
        doc.setLineWidth(0.3);
        doc.line(M, 284, ANCHO - M, 284);
        texto('Plataforma EcoTrack · Gestión Ambiental Corporativa', M, 290, { size: 8, color: C.gris });
        texto(`Página ${pagina} de ${totalPaginas}`, ANCHO - M, 290, { size: 8, style: 'bold', color: C.gris, align: 'right' });
      }

      doc.save(`Reporte_EcoTrack_${periodo.sufijo}.pdf`);
    } catch (error) {
      mostrarAlerta("Error al generar el PDF: " + error.message, 'error');
    }
  };

  const numeroOVacio = (v) => (v === null || v === undefined || v === '' ? '' : Number(v));

  const construirFilasExportacion = (lista) => lista.map(r => {
    const org = numeroOVacio(r.organicos);
    const ino = numeroOVacio(r.inorganicos);
    const otr = numeroOVacio(r.otros);
    const hayResiduos = (camposHabilitados.organicos && org !== '') || (camposHabilitados.inorganicos && ino !== '') || (camposHabilitados.otros && otr !== '');
    const fila = { 'Fecha': fechaParaExportar(r.fecha_registro) };
    if (camposHabilitados.luz) fila['Luz (kWh)'] = numeroOVacio(r.luz);
    if (camposHabilitados.agua) fila['Agua (m³)'] = numeroOVacio(r.agua);
    if (camposHabilitados.organicos) fila['Orgánicos (kg)'] = org;
    if (camposHabilitados.inorganicos) fila['Inorgánicos (kg)'] = ino;
    if (camposHabilitados.otros) fila['Otros (kg)'] = otr;
    if (camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros) {
      fila['Residuos totales (kg)'] = hayResiduos ? Number(((camposHabilitados.organicos ? org || 0 : 0) + (camposHabilitados.inorganicos ? ino || 0 : 0) + (camposHabilitados.otros ? otr || 0 : 0)).toFixed(2)) : '';
    }
    return fila;
  });

  const descargarArchivo = (contenido, nombre, tipo) => {
    const blob = new Blob([contenido], { type: tipo });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  };

  const generarReporteCSV = () => {
    try {
      if (!validarPeriodoElegido()) return;
      const { lista } = obtenerRegistrosParaExportar('asc');
      if (lista.length === 0) {
        return mostrarAlerta("No hay registros almacenados en el periodo seleccionado para exportar.", 'error');
      }
      const filas = construirFilasExportacion(lista);
      const columnas = Object.keys(filas[0]);
      const escapar = (v) => {
        const texto = String(v === null || v === undefined ? '' : v);
        return /[",\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
      };
      const csv = [
        columnas.join(','),
        ...filas.map(f => columnas.map(c => escapar(f[c])).join(','))
      ].join('\r\n');
      descargarArchivo('\uFEFF' + csv, `Reporte_EcoTrack_${periodo.sufijo}.csv`, 'text/csv;charset=utf-8;');
      mostrarAlerta('CSV generado correctamente.', 'success');
    } catch (error) {
      mostrarAlerta("Error al generar el CSV: " + error.message, 'error');
    }
  };

  const generarReporteExcel = () => {
    try {
      if (!validarPeriodoElegido()) return;
      const { lista, ahora } = obtenerRegistrosParaExportar('asc');
      if (lista.length === 0) {
        return mostrarAlerta("No hay registros almacenados en el periodo seleccionado para exportar.", 'error');
      }
      const hojaRegistros = XLSX.utils.json_to_sheet(construirFilasExportacion(lista));
      hojaRegistros['!cols'] = Object.keys(construirFilasExportacion(lista)[0]).map((c) => ({ wch: Math.max(14, c.length + 4) }));
      hojaRegistros['!autofilter'] = { ref: hojaRegistros['!ref'] };

      const t = sumarRegistros(lista);
      const r2 = (n) => Number(n.toFixed(2));
      const filasResumen = [
        ['Reporte de Sostenibilidad - EcoTrack'],
        [],
        ['Empresa', companyData.nombreComercial || 'EcoTrack Principal'],
        ['Periodo', periodo.etiqueta],
        ['Generado por', `${userData.nombre || 'Usuario'} (Rol: ${(userRol || 'user').toUpperCase()})`],
        ['Fecha de emisión', fechaParaExportar(ahora)],
        [],
        ['Totales del periodo']
      ];
      if (camposHabilitados.luz) filasResumen.push(['Luz (kWh)', r2(t.luz)]);
      if (camposHabilitados.agua) filasResumen.push(['Agua (m³)', Number(t.agua.toFixed(3))]);
      if (camposHabilitados.organicos) filasResumen.push(['Orgánicos (kg)', r2(t.organicos)]);
      if (camposHabilitados.inorganicos) filasResumen.push(['Inorgánicos (kg)', r2(t.inorganicos)]);
      if (camposHabilitados.otros) filasResumen.push(['Otros (kg)', r2(t.otros)]);
      if (camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros) {
        filasResumen.push(['Residuos totales (kg)', r2(t.organicos + t.inorganicos + t.otros)]);
      }
      const hojaResumen = XLSX.utils.aoa_to_sheet(filasResumen);
      hojaResumen['!cols'] = [{ wch: 24 }, { wch: 44 }];
      hojaResumen['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];

      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, hojaResumen, 'Resumen');
      XLSX.utils.book_append_sheet(libro, hojaRegistros, 'Registros');
      XLSX.writeFile(libro, `Reporte_EcoTrack_${periodo.sufijo}.xlsx`);
      mostrarAlerta('Excel generado correctamente.', 'success');
    } catch (error) {
      mostrarAlerta("Error al generar el Excel: " + error.message, 'error');
    }
  };

  // ==========================================
  // ESTILOS COMPARTIDOS DE LA INTERFAZ
  // ==========================================
  const cardStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    backdropFilter: 'blur(12px)',
    padding: '26px',
    borderRadius: '24px',
    boxShadow: '0 16px 36px -16px rgba(15,23,42,0.18)',
    border: `1px solid ${colors.line}`
  };

  // Tarjeta de panel con una franja de color arriba
  const panelStyle = (color) => ({ ...cardStyle, backgroundColor: '#fff', borderTop: `4px solid ${color}`, minWidth: 0, boxSizing: 'border-box' });

  const tituloPanel = (icono, texto, color, fondo) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
      <Insignia n={icono} color={color} fondo={fondo} size={40} />
      <h3 style={{ margin: 0, color: colors.ink, fontWeight: 800, fontSize: '17px' }}>{texto}</h3>
    </div>
  );

  const renderEcoAlerta = () => {
    if (!alerta.mostrar) return null;
    const ok = alerta.tipo === 'success';
    return (
      <div className="eco-root" style={{
        position: 'fixed', top: '24px', right: '24px', zIndex: 9999, padding: '16px 18px', borderRadius: '18px',
        backgroundColor: ok ? '#ecfdf5' : '#fef2f2', color: ok ? '#065f46' : '#991b1b',
        border: `1px solid ${ok ? '#a7f3d0' : '#fecaca'}`, borderLeft: `6px solid ${ok ? colors.primary : '#ef4444'}`,
        boxShadow: '0 18px 40px rgba(15,23,42,0.18)', display: 'flex', alignItems: 'flex-start', gap: '12px',
        maxWidth: '400px', animation: 'slideInRight 0.45s ease-out'
      }}>
        <Ico n={ok ? 'checkCircle' : 'alert'} s={22} style={{ marginTop: '1px' }} />
        <div style={{ flex: 1, textAlign: 'left', lineHeight: '1.45', fontSize: '14px', fontWeight: 600 }}>
          <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 800, fontSize: '14px', marginBottom: '2px' }}>{ok ? 'Listo' : 'Revisa esto'}</div>
          {alerta.mensaje}
        </div>
        <button onClick={() => setAlerta({ ...alerta, mostrar: false })} aria-label="Cerrar" style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'flex' }}><Ico n="x" s={18} /></button>
      </div>
    );
  };

  const baseInputStyle = {
    padding: '13px 14px', borderRadius: '12px', backgroundColor: colors.loginInputBg, color: colors.loginInputBlue,
    fontWeight: 600, fontSize: '14px', outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s',
    boxSizing: 'border-box', border: '2px solid #bae6fd'
  };

  const loginInputStyle = { ...baseInputStyle, width: '100%' };

  // ==========================================
  // VISTA 1: LOGIN Y REGISTRO
  // ==========================================
  if (!isLoggedIn) {
    const empresaElegidaRegistro = empresasParaRegistro.find(e => String(e.id) === String(empresaIdRegistro));
    return (
      <div className="eco-root" style={{
        minHeight: '100vh', width: '100vw', display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center',
        background: 'linear-gradient(180deg, #7dd3fc 0%, #f0f9ff 70%, #ffffff 100%)',
        padding: '20px', boxSizing: 'border-box', position: 'relative', overflowX: 'hidden'
      }}>
        <style>{GLOBAL_CSS}</style>
        <style>{`
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus {
            -webkit-text-fill-color: #0369a1 !important;
            box-shadow: 0 0 0px 1000px #f0f9ff inset !important;
            transition: background-color 5000s ease-in-out 0s;
          }
          .beneficios-row {
            display: flex; flex-wrap: nowrap; justify-content: center; gap: 40px; margin-top: 60px; color: #1e293b; text-align: center; max-width: 1000px; padding-bottom: 40px;
          }
          @media (max-width: 900px) {
            .beneficios-row { flex-wrap: wrap; gap: 20px; }
            .beneficios-row > div { width: 45% !important; }
          }
          @media (max-width: 600px) {
            .beneficios-row > div { width: 100% !important; }
          }
        `}</style>

        {renderEcoAlerta()}

        <div style={{ textAlign: 'center', marginBottom: '-15px', marginTop: '-20px', width: '100%', maxWidth: '840px', zIndex: 1 }}>
          <img src={loginLogoUrl} alt="Logo Grande EcoTrack" style={{ height: '420px', maxWidth: '100%', display: 'block', margin: '0 auto', objectFit: 'contain' }} />
        </div>

        <div style={{ backgroundColor: '#fff', padding: '40px', borderRadius: '25px', width: '100%', maxWidth: '400px', textAlign: 'center', boxShadow: '0 10px 40px rgba(0,100,200,0.1)', boxSizing: 'border-box', zIndex: 2 }}>
          <h2 style={{ color: colors.aguaText, marginBottom: '20px', fontWeight: 800, fontSize: '24px' }}>{isRegistering ? 'Crear Cuenta Personal' : 'Acceso al Sistema'}</h2>

          <form style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {isRegistering && (
              <input type="text" placeholder="Tu nombre completo" style={loginInputStyle}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} />
            )}
            {isRegistering && (
              <select
                style={{ ...loginInputStyle, cursor: 'pointer' }}
                value={empresaIdRegistro}
                onChange={(e) => setEmpresaIdRegistro(e.target.value)}
              >
                <option value="">Selecciona tu empresa...</option>
                {empresasParaRegistro.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}
                  </option>
                ))}
              </select>
            )}
            {isRegistering && empresaElegidaRegistro && empresaElegidaRegistro.tiene_admin === false && (
              <p style={{ fontSize: '12px', color: '#b45309', margin: '-6px 0 0 0', textAlign: 'left', fontWeight: 'bold' }}>
                Esta empresa aún no tiene administrador. Tu solicitud la revisará el super admin de EcoTrack.
              </p>
            )}
            <input type="email" placeholder="Correo electrónico" style={loginInputStyle}
              onChange={(e) => setFormData({ ...formData, correo: e.target.value })} />
            <input type="password" placeholder="Contraseña (mínimo 6 caracteres)" style={loginInputStyle}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })} />

            {isRegistering && (
              <p style={{ fontSize: '12px', color: '#6b7280', margin: '-6px 0 0 0', textAlign: 'left' }}>
                Tu cuenta quedará pendiente hasta que el administrador de la empresa elegida apruebe tu acceso.
              </p>
            )}

            <button className="eco-btn" disabled={isLoggingIn} onClick={async () => {
              const correoValido = formData.correo.trim();
              const passwordValida = formData.password.trim();

              if (!correoValido || !passwordValida) return mostrarAlerta("Por favor, llena todos los campos obligatorios.", 'error');

              const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
              if (!emailRegex.test(correoValido)) return mostrarAlerta("Correo electrónico inválido (ejemplo: usuario@correo.com).", 'error');
              if (passwordValida.length < 6) return mostrarAlerta("La contraseña debe tener un mínimo de 6 caracteres.", 'error');

              if (isRegistering) {
                const nombreValido = formData.nombre.trim();
                if (!nombreValido) return mostrarAlerta("Por favor, ingresa tu nombre.", 'error');
                if (nombreValido.length < 3) return mostrarAlerta("El nombre debe tener por lo menos 3 caracteres.", 'error');
                if (!/^[a-zA-Z\u00e1\u00e9\u00ed\u00f3\u00fa\u00c1\u00c9\u00cd\u00d3\u00da\u00f1\u00d1\s]+$/.test(nombreValido)) {
                  return mostrarAlerta("El nombre únicamente acepta letras y espacios.", 'error');
                }
                if (!empresaIdRegistro) return mostrarAlerta("Selecciona la empresa a la que perteneces.", 'error');
              }

              setIsLoggingIn(true);
              const url = isRegistering ? 'registro' : 'login';

              try {
                const res = await fetch(`${API_BASE}/api/${url}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    nombre: formData.nombre.trim(),
                    correo: correoValido.toLowerCase(),
                    password: passwordValida,
                    empresaId: isRegistering ? empresaIdRegistro : undefined
                  })
                });
                const data = await res.json();

                if (res.ok) {
                  if (isRegistering) {
                    mostrarAlerta("Cuenta creada. Debes esperar a que el administrador de tu empresa apruebe tu acceso para poder iniciar sesión.", 'success');
                    setIsRegistering(false);
                    setEmpresaIdRegistro('');
                  } else {
                    const rolReal = data.rol === 'superadmin' ? 'superadmin' : data.rol === 'admin' ? 'admin' : 'user';
                    const estadoReal = data.estado_acceso || 'aprobado';
                    setUserRol(rolReal);
                    setEstadoAcceso(estadoReal);
                    setIsLoggedIn(true);
                    setUserData({ id: data.id, nombre: data.nombre || 'Usuario' });

                    if (rolReal === 'user' && estadoReal !== 'aprobado') {
                      // Se queda en la pantalla de espera / rechazo, no entra al dashboard
                    } else if (rolReal === 'superadmin') {
                      setHasCompany(false);
                    } else if (rolReal === 'admin') {
                      setCompanyData({
                        id: data.empresa_id || null,
                        nombreComercial: data.nombre_comercial || 'Empresa',
                        rfc: data.rfc,
                        ciudad: data.ciudad,
                        camposHabilitados: data.campos_habilitados || CAMPOS_DEFECTO
                      });
                      setHasCompany(false);
                    } else {
                      setCompanyData({
                        id: data.empresa_id || 1,
                        nombreComercial: data.nombre_comercial || 'Empresa',
                        rfc: data.rfc,
                        ciudad: data.ciudad,
                        camposHabilitados: data.campos_habilitados || CAMPOS_DEFECTO
                      });
                      setHasCompany(true);
                    }
                    if (rolReal !== 'user' || estadoReal === 'aprobado') {
                      mostrarAlerta(`Bienvenido, ${data.nombre || 'Usuario'}. Sesión iniciada correctamente.`, 'success');
                    }
                  }
                } else {
                  mostrarAlerta(data.message || "Credenciales incorrectas o error de acceso.", 'error');
                }
              } catch (error) {
                mostrarAlerta("Error de comunicación con el servidor.", 'error');
              } finally {
                setIsLoggingIn(false);
              }
            }} type="button" style={{ padding: '14px', background: isLoggingIn ? '#9ca3af' : colors.primary, color: '#fff', border: 'none', borderRadius: '12px', cursor: isLoggingIn ? 'not-allowed' : 'pointer', fontWeight: 700, marginTop: '10px', fontSize: '16px', boxShadow: '0 8px 18px -8px rgba(22,163,74,0.7)' }}>
              {isLoggingIn ? 'Procesando...' : (isRegistering ? 'REGISTRARSE' : 'INICIAR SESIÓN')}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '25px' }}>
            <button onClick={() => setIsRegistering(!isRegistering)} style={{ background: 'none', border: 'none', color: colors.loginInputBlue, cursor: 'pointer', textDecoration: 'underline', fontSize: '15px', fontWeight: 'bold' }}>
              {isRegistering ? '¿Ya tienes cuenta? Inicia sesión aquí' : '¿No tienes cuenta? Regístrate aquí'}
            </button>

            {!isRegistering && (
              <div style={{ marginTop: '15px', padding: '20px', borderRadius: '16px', backgroundColor: '#f8fafc', border: '2px solid #e2e8f0', textAlign: 'center' }}>
                <p style={{ color: '#1e293b', fontSize: '15px', fontWeight: 'bold', margin: '0 0 6px 0' }}>¿Olvidaste tu contraseña?</p>
                <p style={{ color: '#64748b', fontSize: '13px', margin: '0 0 16px 0', lineHeight: '1.5' }}>
                  Pídele al administrador de tu empresa que la restablezca desde su panel, o solicítalo al administrador del sistema.
                </p>
                <a href="mailto:asistencia.ecotrack@gmail.com?subject=Restablecer%20Contraseña%20-%20EcoTrack" style={{ color: colors.primary, fontWeight: 'bold', fontSize: '14px', textDecoration: 'underline', display: 'inline-block', padding: '5px' }}>
                  Contactar al Administrador
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="beneficios-row">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/ahorro.png" alt="Ahorro de recursos" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 800, color: colors.aguaText, letterSpacing: '0.5px' }}>AHORRO DE RECURSOS</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Identifica y reduce consumos innecesarios para disminuir costos operativos.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/destaca.png" alt="Cumplimiento Normativo" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 800, color: colors.aguaText, letterSpacing: '0.5px' }}>CUMPLE Y DESTACA</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Facilita el cumplimiento normativo y mejora drásticamente tu imagen sostenible.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/decisiones.png" alt="Decisiones Estratégicas" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 800, color: colors.aguaText, letterSpacing: '0.5px' }}>DECISIONES INTELIGENTES</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Datos claros y en tiempo real para mejores decisiones gerenciales.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/nube.png" alt="Acceso Centralizado" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 800, color: colors.aguaText, letterSpacing: '0.5px' }}>FÁCIL Y ACCESIBLE</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Plataforma en la nube moderna, accesible desde cualquier lugar y escalable.</p>
          </div>
        </div>

        <div style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 1000 }}>
          {isChatOpen ? (
            <div style={{ width: '340px', maxWidth: 'calc(100vw - 40px)', height: '480px', backgroundColor: '#fff', borderRadius: '22px', boxShadow: '0 24px 50px rgba(15,23,42,0.28)', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: `1px solid ${colors.line}` }}>
              <div style={{ background: 'linear-gradient(120deg, #064e3b, #0f766e)', color: '#fff', padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(255,255,255,0.16)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="leaf" s={22} /></span>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 800, fontSize: '15px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Asistente de Soporte</div>
                    <div style={{ fontSize: '12px', opacity: 0.9, display: 'flex', alignItems: 'center', gap: '6px' }}><span className="eco-live" style={{ width: 7, height: 7 }} /> En línea ahora</div>
                  </div>
                </div>
                <button onClick={() => setIsChatOpen(false)} aria-label="Cerrar chat" style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}><Ico n="x" s={20} /></button>
              </div>

              <div style={{ flex: 1, padding: '18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', backgroundColor: '#f8fafc' }}>
                {chatMessages.map((msg, index) => (
                  <div key={index} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '12px 16px', borderRadius: msg.sender === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', fontSize: '14px', lineHeight: '1.5', textAlign: 'left', backgroundColor: msg.sender === 'user' ? colors.primary : '#fff', color: msg.sender === 'user' ? '#fff' : '#1f2937', fontWeight: msg.sender === 'user' ? 600 : 400, boxShadow: '0 2px 6px rgba(15,23,42,0.08)' }}>
                    {msg.text}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '6px', padding: '8px 12px', overflowX: 'auto', backgroundColor: '#f1f5f9', borderTop: '1px solid #e5e7eb' }}>
                {['Olvidé mi contraseña', '¿Qué es EcoTrack?', '¿Cómo agrego una empresa?', '¿Cómo funcionan los sensores?'].map(text => (
                  <button className="eco-btn" key={text} onClick={() => gestionarEnvioMensaje(text)} style={{ whiteSpace: 'nowrap', padding: '7px 12px', borderRadius: '20px', border: `1.5px solid ${colors.primary}`, background: '#fff', color: colors.primary, fontSize: '12px', cursor: 'pointer', fontWeight: 700 }}>{text}</button>
                ))}
              </div>

              <div style={{ padding: '12px', display: 'flex', gap: '10px', backgroundColor: '#fff', borderTop: '1px solid #e5e7eb' }}>
                <input type="text" placeholder="Escribe tu consulta..." value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') gestionarEnvioMensaje(); }} style={{ flex: 1, minWidth: 0, padding: '12px', borderRadius: '12px', border: '2px solid #e2e8f0', fontSize: '14px', outline: 'none', color: '#1f2937', fontWeight: 600 }} />
                <button className="eco-btn" onClick={() => gestionarEnvioMensaje()} style={{ backgroundColor: colors.primary, color: '#fff', border: 'none', padding: '0 18px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, fontSize: '14px' }}>Enviar</button>
              </div>
            </div>
          ) : (
            <button className="eco-btn" onClick={() => setIsChatOpen(true)} aria-label="Abrir chat de soporte" style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'linear-gradient(135deg, #22c55e, #0f766e)', color: '#fff', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: '0 12px 28px rgba(22, 163, 74, 0.5)' }}><Ico n="chat" s={32} /></button>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 1B: ESPERANDO APROBACIÓN / ACCESO RECHAZADO (solo rol 'user')
  // ==========================================
  if (isLoggedIn && userRol === 'user' && estadoAcceso !== 'aprobado') {
    const esRechazado = estadoAcceso === 'rechazado';
    return (
      <div className="eco-root" style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', boxSizing: 'border-box', background: esRechazado ? 'linear-gradient(135deg, #fef2f2, #fff7ed)' : 'linear-gradient(135deg, #fffbeb, #f0f9ff)' }}>
        <style>{GLOBAL_CSS}</style>
        {renderEcoAlerta()}
        <div className="eco-enter" style={{ ...cardStyle, width: '100%', maxWidth: '460px', textAlign: 'center', padding: '42px 28px', borderTop: `5px solid ${esRechazado ? '#ef4444' : '#f59e0b'}` }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
            <Insignia n={esRechazado ? 'ban' : 'clock'} color={esRechazado ? '#b91c1c' : '#b45309'} fondo={esRechazado ? '#fee2e2' : '#fef3c7'} size={72} />
          </div>
          <h2 style={{ color: esRechazado ? '#b91c1c' : '#b45309', fontWeight: 800, fontSize: '23px', marginBottom: '14px' }}>
            {esRechazado ? 'Acceso rechazado' : 'Cuenta pendiente de aprobación'}
          </h2>
          <p style={{ color: '#4b5563', fontSize: '15px', lineHeight: '1.6', marginBottom: '26px' }}>
            {esRechazado
              ? 'El administrador de tu empresa rechazó tu solicitud de acceso. Contáctalo directamente si crees que fue un error.'
              : 'Tu cuenta todavía no ha sido aprobada por el administrador de tu empresa. Inténtalo de nuevo más tarde.'}
          </p>
          <button className="eco-btn" onClick={handleLogout} style={boton('#475569', { padding: '12px 24px', fontSize: '14px' })}><Ico n="logout" s={16} /> Cerrar sesión</button>
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 2A: PANEL GLOBAL (SOLO SUPER ADMIN)
  // ==========================================
  if (isLoggedIn && !hasCompany && userRol === 'superadmin') {
    const totalesGlobal = empresasGlobal.reduce((a, e) => ({
      usuarios: a.usuarios + Number(e.total_usuarios || 0),
      pendientes: a.pendientes + Number(e.total_pendientes || 0),
      registros: a.registros + Number(e.total_registros || 0)
    }), { usuarios: 0, pendientes: 0, registros: 0 });

    const empresasSinAdmin = empresasGlobal.filter(empresaSinAdmin);
    const empresasVisibles = filtroSinAdmin ? empresasSinAdmin : empresasGlobal;
    const empresasMatriz = empresasGlobal.filter(e => !e.empresa_padre_id);

    const estiloTarjetaStat = (color) => ({
      flex: '1 1 170px', backgroundColor: '#fff', borderRadius: '18px', padding: '16px 18px',
      border: `1px solid ${colors.line}`, borderLeft: `6px solid ${color}`, boxShadow: '0 10px 24px -14px rgba(15,23,42,0.2)'
    });
    const etiquetaStat = { fontSize: '13px', fontWeight: 600, color: colors.muted };
    const numeroStat = (color) => ({ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '28px', fontWeight: 800, color });

    const insignia = (contenido, fondo, color) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginTop: '4px', padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, backgroundColor: fondo, color }}>{contenido}</span>
    );

    return (
      <div className="eco-root" style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '36px 20px', boxSizing: 'border-box', background: 'linear-gradient(160deg, #e0f2fe 0%, #f0fdf4 55%, #f8fafc 100%)' }}>
        <style>{GLOBAL_CSS}</style>
        {renderEcoAlerta()}
        <div style={{ width: '100%', maxWidth: '1150px' }}>
          <div className="eco-enter" style={{ background: 'linear-gradient(120deg, #15803d 0%, #0f766e 55%, #0369a1 100%)', borderRadius: '28px', padding: '28px 30px', color: '#fff', position: 'relative', overflow: 'hidden', boxShadow: '0 24px 44px -16px rgba(15,118,110,0.55)', marginBottom: '22px' }}>
            <div style={{ position: 'absolute', right: '-50px', top: '-60px', width: '220px', height: '220px', borderRadius: '50%', background: 'rgba(255,255,255,0.09)' }} />
            <div style={{ position: 'absolute', right: '110px', bottom: '-80px', width: '170px', height: '170px', borderRadius: '50%', background: 'rgba(255,255,255,0.07)' }} />
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <span style={{ width: 56, height: 56, borderRadius: 18, background: 'rgba(255,255,255,0.18)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="globe" s={28} /></span>
                <div>
                  <h2 style={{ margin: 0, fontWeight: 800, fontSize: '27px' }}>Panel global de EcoTrack</h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '14px', opacity: 0.92 }}>Hola, {userData.nombre}. Aquí ves todas las empresas y sucursales, sin pertenecer a ninguna en particular.</p>
                </div>
              </div>
              <button className="eco-btn" onClick={handleLogout} style={boton('rgba(255,255,255,0.16)', { border: '1.5px solid rgba(255,255,255,0.5)', boxShadow: 'none', padding: '11px 20px' })}><Ico n="logout" s={16} /> Cerrar sesión</button>
            </div>
          </div>

          <div style={{ ...cardStyle, boxSizing: 'border-box', backgroundColor: 'rgba(255,255,255,0.7)' }}>
            {empresasSinAdmin.length > 0 && (
              <div style={{ marginBottom: '22px', padding: '18px 20px', borderRadius: '18px', backgroundColor: '#fffbeb', border: '1px solid #fcd34d', borderLeft: '6px solid #f59e0b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, color: '#b45309', fontSize: '15px', marginBottom: '6px' }}>
                  <Ico n="alert" s={18} />
                  {empresasSinAdmin.length === 1 ? '1 empresa no tiene administrador' : `${empresasSinAdmin.length} empresas no tienen administrador`}
                </div>
                <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#92400e', lineHeight: '1.5' }}>
                  Mientras no tengan uno, nadie aprueba a sus usuarios ni lleva su control. Asígnales un administrador (nuevo o uno de sus usuarios registrados) con un clic.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {empresasSinAdmin.map(emp => (
                    <button className="eco-btn" key={emp.id} onClick={() => abrirAsignarAdmin(emp)} style={boton('#f59e0b')}>
                      <Ico n="user" s={15} /> Asignar admin a {emp.nombre_comercial}
                      {Number(emp.total_pendientes) > 0 ? ` (${emp.total_pendientes} pendiente${Number(emp.total_pendientes) === 1 ? '' : 's'})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '26px' }}>
              <div style={estiloTarjetaStat(colors.primary)}>
                <div style={etiquetaStat}>Empresas y sucursales</div>
                <div style={numeroStat(colors.organicosText)}>{empresasGlobal.length}</div>
              </div>
              <div style={estiloTarjetaStat(colors.agua)}>
                <div style={etiquetaStat}>Usuarios aprobados</div>
                <div style={numeroStat(colors.aguaText)}>{totalesGlobal.usuarios}</div>
              </div>
              <div style={estiloTarjetaStat('#f59e0b')}>
                <div style={etiquetaStat}>Solicitudes pendientes</div>
                <div style={numeroStat('#b45309')}>{totalesGlobal.pendientes}</div>
              </div>
              <div style={estiloTarjetaStat(empresasSinAdmin.length > 0 ? '#ef4444' : colors.primary)}>
                <div style={etiquetaStat}>Sin administrador</div>
                <div style={numeroStat(empresasSinAdmin.length > 0 ? '#b91c1c' : colors.organicosText)}>{empresasSinAdmin.length}</div>
              </div>
              <div style={estiloTarjetaStat(colors.organicos)}>
                <div style={etiquetaStat}>Registros de consumo</div>
                <div style={numeroStat(colors.organicosText)}>{totalesGlobal.registros}</div>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '12px', cursor: 'pointer' }}>
              <input type="checkbox" checked={filtroSinAdmin} onChange={(e) => setFiltroSinAdmin(e.target.checked)} />
              Mostrar solo empresas sin administrador
            </label>

            {cargandoGlobal ? (
              <p style={{ color: '#6b7280', fontWeight: 600 }}>Cargando panel global...</p>
            ) : (
              <div style={{ backgroundColor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '20px', padding: '8px 14px 14px', marginBottom: '26px', width: '100%', overflowX: 'auto', boxSizing: 'border-box', boxShadow: '0 10px 26px -16px rgba(15,23,42,0.2)' }}>
                <table style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', textAlign: 'center' }}>
                  <thead>
                    <tr style={theadEstilo}>
                      <th style={{ ...thEstilo, textAlign: 'left' }}>Empresa</th>
                      <th style={{ ...thEstilo, textAlign: 'left' }}>Administrador(es)</th>
                      <th style={thEstilo}>Usuarios</th>
                      <th style={thEstilo}>Pendientes</th>
                      <th style={thEstilo}>Registros</th>
                      <th style={thEstilo}>Último registro</th>
                      <th style={thEstilo}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empresasVisibles.length === 0 ? (
                      <tr><td colSpan={7} style={{ padding: '24px', color: '#6b7280', fontWeight: 600 }}>{filtroSinAdmin ? 'Todas las empresas tienen administrador.' : 'No hay empresas registradas todavía.'}</td></tr>
                    ) : empresasVisibles.map(emp => {
                      const sinAdmin = empresaSinAdmin(emp);
                      const admins = Array.isArray(emp.admins) ? emp.admins : [];
                      return (
                        <tr className="eco-row" key={emp.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: sinAdmin ? '#fffbeb' : 'transparent' }}>
                          <td style={{ padding: '12px', textAlign: 'left', fontWeight: 700, color: colors.ink }}>
                            {emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}
                            {emp.ciudad && <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 400 }}>{emp.ciudad}</div>}
                            {Number(emp.total_sucursales) > 0 && <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 400 }}>{emp.total_sucursales} sucursal(es)</div>}
                          </td>
                          <td style={{ padding: '12px', textAlign: 'left', fontSize: '13px' }}>
                            {admins.length > 0 ? admins.map(a => (
                              <div key={a.id}>
                                <span style={{ fontWeight: 700, color: colors.ink }}>{a.nombre}</span>
                                <span style={{ color: '#6b7280' }}> · {a.correo}</span>
                              </div>
                            )) : sinAdmin
                              ? insignia(<><Ico n="alert" s={12} /> Sin administrador</>, '#fef3c7', '#b45309')
                              : insignia('La administra la matriz', '#e0f2fe', '#0369a1')}
                          </td>
                          <td style={{ padding: '12px', fontWeight: 700, color: colors.aguaText }}>{emp.total_usuarios}</td>
                          <td style={{ padding: '12px', fontWeight: 700, color: Number(emp.total_pendientes) > 0 ? '#b45309' : '#9ca3af' }}>{emp.total_pendientes}</td>
                          <td style={{ padding: '12px', fontWeight: 700, color: colors.organicosText }}>{emp.total_registros}</td>
                          <td style={{ padding: '12px', fontSize: '13px', color: '#4b5563' }}>{emp.ultimo_registro ? formatearFecha(emp.ultimo_registro) : '—'}</td>
                          <td style={{ padding: '12px' }}>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                              <button
                                className="eco-btn"
                                onClick={() => abrirAsignarAdmin(emp)}
                                style={boton(sinAdmin ? '#f59e0b' : colors.aguaText, { padding: '8px 12px' })}
                              >
                                <Ico n="user" s={14} /> {admins.length > 0 ? 'Agregar admin' : 'Asignar admin'}
                              </button>
                              <button
                                className="eco-btn"
                                onClick={() => {
                                  setCompanyData({ id: emp.id, nombreComercial: emp.nombre_comercial, rfc: emp.rfc, ciudad: emp.ciudad, camposHabilitados: emp.campos_habilitados || CAMPOS_DEFECTO });
                                  setHasCompany(true);
                                }}
                                style={boton(colors.primary, { padding: '8px 14px' })}
                              >
                                Entrar
                              </button>
                              <button
                                className="eco-btn"
                                onClick={() => eliminarEmpresaGlobal(emp)}
                                style={boton('#ef4444', { padding: '8px 12px' })}
                              >
                                <Ico n="trash" s={14} /> Eliminar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
              {mostrarFormNuevaEmpresa ? (
                <div style={{ flex: '1 1 300px', padding: '22px', borderRadius: '20px', backgroundColor: '#fff', border: `1px solid ${colors.line}`, textAlign: 'left', boxShadow: '0 10px 26px -16px rgba(15,23,42,0.2)' }}>
                  <h4 style={{ marginTop: 0, color: colors.organicosText, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}><Ico n="plus" s={18} /> Registrar nueva empresa o sucursal</h4>
                  <input type="text" placeholder="Nombre comercial" style={{ ...loginInputStyle, marginBottom: '12px' }}
                    value={nuevaEmpresa.nombreComercial}
                    onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, nombreComercial: e.target.value })} />
                  <input type="text" placeholder="RFC (opcional)" style={{ ...loginInputStyle, marginBottom: '12px' }}
                    value={nuevaEmpresa.rfc}
                    onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, rfc: e.target.value })} />
                  <input type="text" placeholder="Ciudad (opcional)" style={{ ...loginInputStyle, marginBottom: '12px' }}
                    value={nuevaEmpresa.ciudad}
                    onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, ciudad: e.target.value })} />
                  <select style={{ ...loginInputStyle, marginBottom: '18px', cursor: 'pointer' }}
                    value={nuevaEmpresa.empresaPadreId}
                    onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, empresaPadreId: e.target.value })}>
                    <option value="">Es una empresa principal (sin matriz)</option>
                    {empresasMatriz.map(emp => (
                      <option key={emp.id} value={emp.id}>Es sucursal de: {emp.nombre_comercial}</option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="eco-btn" disabled={creandoEmpresa} onClick={handleCrearEmpresa} style={boton(colors.primary, { flex: 1, padding: '14px', fontSize: '14px' })}>
                      <Ico n="check" s={16} /> {creandoEmpresa ? 'Creando...' : 'Guardar'}
                    </button>
                    <button className="eco-btn" onClick={() => setMostrarFormNuevaEmpresa(false)} style={boton('#94a3b8', { padding: '14px 18px', fontSize: '14px' })}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <button className="eco-btn" onClick={() => setMostrarFormNuevaEmpresa(true)} style={botonFantasma(colors.primary, { flex: '1 1 300px' })}>
                  <Ico n="plus" s={18} /> Registrar nueva empresa o sucursal
                </button>
              )}

              {mostrarFormCrearAdmin ? (
                <div ref={formAdminRef} style={{ flex: '1 1 300px', padding: '22px', borderRadius: '20px', backgroundColor: '#fff', border: `1px solid ${colors.line}`, textAlign: 'left', boxShadow: '0 10px 26px -16px rgba(15,23,42,0.2)' }}>
                  <h4 style={{ marginTop: 0, color: colors.aguaText, fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}><Ico n="user" s={18} /> Asignar administrador a una empresa</h4>
                  <select style={{ ...loginInputStyle, marginBottom: '12px', cursor: 'pointer' }}
                    value={formCrearAdmin.empresaId}
                    onChange={(e) => {
                      setFormCrearAdmin({ ...formCrearAdmin, empresaId: e.target.value });
                      cargarCandidatos(e.target.value);
                    }}>
                    <option value="">Selecciona la empresa...</option>
                    {empresasGlobal.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}</option>
                    ))}
                  </select>

                  {formCrearAdmin.empresaId && candidatosAdmin.length > 0 && (
                    <div style={{ marginBottom: '16px', padding: '14px', borderRadius: '14px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                      <div style={{ fontWeight: 700, fontSize: '13px', color: colors.organicosText, marginBottom: '8px' }}>
                        Promover a un usuario que ya se registró en esta empresa:
                      </div>
                      {candidatosAdmin.map(u => (
                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '6px 0', borderBottom: '1px solid #d1fae5' }}>
                          <div style={{ fontSize: '12px' }}>
                            <strong>{u.nombre}</strong> · {u.correo}
                            {u.estado_acceso !== 'aprobado' && <span style={{ color: '#b45309' }}> ({u.estado_acceso})</span>}
                          </div>
                          <button className="eco-btn" onClick={() => promoverCandidato(u)} style={boton(colors.primary, { padding: '6px 12px', fontSize: '12px' })}><Ico n="arrowUp" s={13} /> Hacer admin</button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ fontWeight: 700, fontSize: '13px', color: colors.aguaText, marginBottom: '8px' }}>
                    {candidatosAdmin.length > 0 ? 'O crea una cuenta de administrador nueva:' : 'Crear una cuenta de administrador nueva:'}
                  </div>
                  <input type="text" placeholder="Nombre del administrador" style={{ ...loginInputStyle, marginBottom: '12px' }}
                    value={formCrearAdmin.nombre}
                    onChange={(e) => setFormCrearAdmin({ ...formCrearAdmin, nombre: e.target.value })} />
                  <input type="email" placeholder="Correo" style={{ ...loginInputStyle, marginBottom: '12px' }}
                    value={formCrearAdmin.correo}
                    onChange={(e) => setFormCrearAdmin({ ...formCrearAdmin, correo: e.target.value })} />
                  <input type="password" placeholder="Contraseña (mínimo 6 caracteres)" style={{ ...loginInputStyle, marginBottom: '18px' }}
                    value={formCrearAdmin.password}
                    onChange={(e) => setFormCrearAdmin({ ...formCrearAdmin, password: e.target.value })} />
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="eco-btn" disabled={creandoAdmin} onClick={handleCrearAdmin} style={boton(colors.aguaText, { flex: 1, padding: '14px', fontSize: '14px' })}>
                      <Ico n="check" s={16} /> {creandoAdmin ? 'Creando...' : 'Crear administrador'}
                    </button>
                    <button className="eco-btn" onClick={() => { setMostrarFormCrearAdmin(false); setCandidatosAdmin([]); }} style={boton('#94a3b8', { padding: '14px 18px', fontSize: '14px' })}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <button className="eco-btn" onClick={() => setMostrarFormCrearAdmin(true)} style={botonFantasma(colors.aguaText, { flex: '1 1 300px' })}>
                  <Ico n="user" s={18} /> Asignar administrador a una empresa
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 2B: SELECCIÓN DE EMPRESA / SUCURSAL (ADMIN DE EMPRESA)
  // ==========================================
  if (isLoggedIn && !hasCompany) {
    return (
      <div className="eco-root" style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', boxSizing: 'border-box', background: 'linear-gradient(160deg, #e0f2fe 0%, #ecfdf5 60%, #d1fae5 100%)' }}>
        <style>{GLOBAL_CSS}</style>
        {renderEcoAlerta()}
        <div className="eco-enter" style={{ ...cardStyle, width: '100%', maxWidth: '500px', boxSizing: 'border-box', textAlign: 'center', padding: '40px 28px', borderTop: `5px solid ${colors.primary}` }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
            <Insignia n="building" color={colors.organicosText} fondo="#dcfce7" size={64} />
          </div>
          <h2 style={{ color: colors.ink, fontWeight: 800, fontSize: '26px', marginBottom: '14px' }}>Bienvenido, {userData.nombre}</h2>
          <div style={{ marginBottom: '22px', fontWeight: 700, color: userRol === 'admin' ? '#b91c1c' : colors.aguaText, fontSize: '13px', backgroundColor: userRol === 'admin' ? '#fee2e2' : '#e0f2fe', padding: '7px 16px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Ico n="lock" s={14} /> Nivel de acceso: {userRol.toUpperCase()}
          </div>
          <p style={{ color: '#4b5563', fontSize: '15px', lineHeight: '1.6', marginBottom: '28px' }}>Selecciona tu empresa o sucursal para comenzar a gestionar los datos de consumo.</p>

          {cargandoEmpresas ? (
            <p style={{ color: '#6b7280', fontWeight: 600 }}>Cargando empresas...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              {empresasDisponibles.length === 0 ? (
                <p style={{ color: '#6b7280', fontWeight: 600, fontSize: '14px' }}>No hay empresas asignadas a tu cuenta todavía.</p>
              ) : (
                empresasDisponibles.map((empresa) => (
                  <button
                    className="eco-btn"
                    key={empresa.id}
                    onClick={() => {
                      setCompanyData({ id: empresa.id, nombreComercial: empresa.nombre_comercial, rfc: empresa.rfc, ciudad: empresa.ciudad, camposHabilitados: empresa.campos_habilitados || CAMPOS_DEFECTO });
                      setHasCompany(true);
                    }}
                    style={boton(empresa.empresa_padre_id ? 'linear-gradient(120deg, #0f766e, #0369a1)' : 'linear-gradient(120deg, #16a34a, #0f766e)', { padding: '17px', width: '100%', fontSize: '16px', borderRadius: '16px' })}
                  >
                    <Ico n="building" s={20} /> {empresa.empresa_padre_id ? `Sucursal: ${empresa.nombre_comercial}` : `Ingresar a ${empresa.nombre_comercial}`}
                  </button>
                ))
              )}
            </div>
          )}

          {mostrarFormNuevaEmpresa ? (
            <div style={{ marginTop: '10px', padding: '20px', borderRadius: '18px', backgroundColor: '#f8fafc', border: `1px solid ${colors.line}`, textAlign: 'left' }}>
              <label style={{ fontWeight: 700, color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>Nombre de la sucursal *</label>
              <input type="text" placeholder="Ej. Sucursal Centro" style={{ ...loginInputStyle, marginBottom: '12px' }}
                value={nuevaEmpresa.nombreComercial}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, nombreComercial: e.target.value })} />

              <label style={{ fontWeight: 700, color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>RFC (opcional)</label>
              <input type="text" placeholder="RFC" style={{ ...loginInputStyle, marginBottom: '12px' }}
                value={nuevaEmpresa.rfc}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, rfc: e.target.value })} />

              <label style={{ fontWeight: 700, color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>Ciudad (opcional)</label>
              <input type="text" placeholder="Ciudad" style={{ ...loginInputStyle, marginBottom: '18px' }}
                value={nuevaEmpresa.ciudad}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, ciudad: e.target.value })} />

              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="eco-btn" disabled={creandoEmpresa} onClick={handleCrearEmpresa} style={boton(creandoEmpresa ? '#9ca3af' : colors.primary, { flex: 1, padding: '14px', fontSize: '14px', cursor: creandoEmpresa ? 'not-allowed' : 'pointer' })}>
                  <Ico n="check" s={16} /> {creandoEmpresa ? 'Creando...' : 'Guardar sucursal'}
                </button>
                <button className="eco-btn" onClick={() => setMostrarFormNuevaEmpresa(false)} style={boton('#94a3b8', { padding: '14px 18px', fontSize: '14px' })}>Cancelar</button>
              </div>
            </div>
          ) : (
            userRol === 'admin' && (
              <button className="eco-btn" onClick={() => setMostrarFormNuevaEmpresa(true)} style={botonFantasma(colors.primary, { width: '100%' })}>
                <Ico n="plus" s={18} /> Agregar nueva sucursal
              </button>
            )
          )}

          <div style={{ marginTop: '22px' }}>
            <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', textDecoration: 'underline', fontSize: '14px' }}>Cerrar sesión</button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 3: DASHBOARD PRINCIPAL
  // ==========================================
  const estiloSelectorReporte = { padding: '12px 14px', borderRadius: '12px', border: `2px solid ${colors.line}`, backgroundColor: '#fff', color: colors.ink, fontWeight: 600, outline: 'none', fontSize: '14px', cursor: 'pointer' };

  const CAMPOS_FORMULARIO = [
    { key: 'luz', label: 'Luz (kWh)', icono: 'bolt', value: luz.actual, setter: (val) => setLuz({ actual: val }), color: colors.luz, colorText: colors.luzText },
    { key: 'agua', label: 'Agua (m³)', icono: 'drop', value: agua.actual, setter: (val) => setAgua({ actual: val }), color: colors.agua, colorText: colors.aguaText },
    { key: 'organicos', label: 'Orgánicos (kg)', icono: 'leaf', value: residuos.organicos, setter: (val) => setResiduos({ ...residuos, organicos: val }), color: colors.organicos, colorText: colors.organicosText },
    { key: 'inorganicos', label: 'Inorgánicos (kg)', icono: 'trash', value: residuos.inorganicos, setter: (val) => setResiduos({ ...residuos, inorganicos: val }), color: colors.inorganicos, colorText: colors.inorganicosText },
    { key: 'otros', label: 'Otros (kg)', icono: 'alert', value: residuos.otros, setter: (val) => setResiduos({ ...residuos, otros: val }), color: colors.otros, colorText: colors.otrosText },
  ].filter(c => camposHabilitados[c.key]);

  // Totales del resumen de la empresa y sus sucursales
  const totalesResumen = resumenEmpresa.reduce((a, e) => ({
    usuarios: a.usuarios + Number(e.total_usuarios || 0),
    pendientes: a.pendientes + Number(e.total_pendientes || 0),
    admins: a.admins + Number(e.total_admins || 0),
    registros: a.registros + Number(e.total_registros || 0)
  }), { usuarios: 0, pendientes: 0, admins: 0, registros: 0 });
  const empresasResumenSinAdmin = resumenEmpresa.filter(empresaSinAdmin);
  const opcionesSucursal = empresasDisponibles.length > 0
    ? empresasDisponibles
    : [{ id: companyData.id, nombre_comercial: companyData.nombreComercial, empresa_padre_id: null }];

  // Totales del periodo elegido (indicadores del dashboard)
  const registrosPeriodo = filtrarPorPeriodo(registros, periodo);
  const totalesPeriodo = sumarRegistros(registrosPeriodo);
  const hayResiduosHabilitados = camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros;
  const totalResiduosPeriodo =
    (camposHabilitados.organicos ? totalesPeriodo.organicos : 0) +
    (camposHabilitados.inorganicos ? totalesPeriodo.inorganicos : 0) +
    (camposHabilitados.otros ? totalesPeriodo.otros : 0);

  const estiloStatMini = (color) => ({
    flex: '1 1 150px', backgroundColor: '#fff', borderRadius: '16px', padding: '12px 16px', border: `1px solid ${colors.line}`, borderLeft: `5px solid ${color}`
  });
  const etiquetaMini = { fontSize: '12px', fontWeight: 600, color: colors.muted };
  const numeroMini = (color) => ({ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '24px', fontWeight: 800, color });
  const estiloBtnTabla = (fondo) => boton(fondo, { padding: '6px 10px', borderRadius: '9px', fontSize: '11px', boxShadow: 'none', gap: '5px' });

  return (
    <div className="eco-root" style={{ width: '100vw', minHeight: '100vh', background: 'linear-gradient(180deg, #e0f2fe 0%, #f0fdf4 38%, #f8fafc 100%)', display: 'flex', flexDirection: 'column', color: colors.ink, overflowX: 'hidden' }}>

      <style>{GLOBAL_CSS}</style>

      {renderEcoAlerta()}

      <header className="eco-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <img src={dashboardHeaderLogoUrl} alt="Logo Horizontal EcoTrack" style={{ height: '64px', objectFit: 'contain' }} />
          <h1 style={{ color: colors.organicosText, margin: 0, fontWeight: 800, fontSize: '25px' }}>Plataforma EcoTrack</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', textAlign: 'left' }}>
            <span style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg, #22c55e, #0f766e)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px', flexShrink: 0 }}>
              {(userData.nombre || 'U').trim().charAt(0).toUpperCase()}
            </span>
            <div>
              <div style={{ fontWeight: 700, color: colors.ink, fontSize: '15px' }}>{userData.nombre}</div>
              <div style={{ fontSize: '13px', color: colors.primary, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><Ico n="pin" s={13} /> {companyData.nombreComercial}</div>
            </div>
          </div>
          {userRol === 'superadmin' && (
            <button className="eco-btn" onClick={() => { setHasCompany(false); reiniciarPanelesGestion(); }} style={boton('#334155', { padding: '11px 18px' })}><Ico n="back" s={16} /> Panel global</button>
          )}
          {userRol === 'admin' && (
            <button className="eco-btn" onClick={handleCambiarEmpresa} style={boton(colors.aguaText, { padding: '11px 18px' })}><Ico n="refresh" s={16} /> Cambiar sucursal</button>
          )}
          <button className="eco-btn" onClick={handleLogout} style={boton('#ef4444', { padding: '11px 18px' })}><Ico n="logout" s={16} /> Cerrar sesión</button>
        </div>
      </header>

      <main className="main-dashboard" style={{ padding: '26px 40px 36px', flex: 1, boxSizing: 'border-box', width: '100%', maxWidth: '1560px', margin: '0 auto' }}>

        {/* HERO: título + selector de periodo + descargas */}
        <section className="eco-hero eco-enter" style={{ background: 'linear-gradient(120deg, #15803d 0%, #0f766e 55%, #0369a1 100%)', borderRadius: '30px', padding: '30px 32px', color: '#fff', position: 'relative', overflow: 'hidden', boxShadow: '0 26px 50px -18px rgba(15,118,110,0.6)', marginBottom: '26px' }}>
          <div style={{ position: 'absolute', right: '-60px', top: '-80px', width: '260px', height: '260px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
          <div style={{ position: 'absolute', left: '34%', bottom: '-110px', width: '220px', height: '220px', borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
          <div style={{ position: 'relative', flex: '1 1 320px', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontWeight: 800, fontSize: '30px', lineHeight: 1.15 }}>Gestión ambiental en tiempo real</h2>
            <p style={{ margin: '10px 0 14px 0', fontSize: '15px', lineHeight: 1.55, opacity: 0.93, maxWidth: '460px' }}>Supervisa el consumo de luz y agua y el manejo de residuos de {companyData.nombreComercial}, y descarga tus reportes cuando los necesites.</p>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.3)', padding: '7px 14px', borderRadius: '999px', fontSize: '13px', fontWeight: 600 }}>
              <span className="eco-live" /> Datos en vivo · {periodo.etiqueta}
            </div>
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.96)', padding: '14px', borderRadius: '22px', boxShadow: '0 16px 34px -14px rgba(0,0,0,0.35)', flex: '0 1 auto' }}>
            <select
              value={tipoReporte}
              onChange={(e) => setTipoReporte(e.target.value)}
              style={estiloSelectorReporte}
            >
              <option value="hoy">Reporte: Hoy</option>
              <option value="ayer">Reporte: Ayer</option>
              <option value="ultimos2">Reporte: Últimos 2 días</option>
              <option value="ultimos3">Reporte: Últimos 3 días</option>
              <option value="semana">Reporte: Esta Semana</option>
              <option value="semana_anterior">Reporte: Semana Anterior</option>
              <option value="actual">Reporte: Mes Actual</option>
              <option value="anterior">Reporte: Mes Anterior</option>
              <option value="personalizado">Reporte: Elegir mes...</option>
              <option value="rango">Reporte: Rango de fechas...</option>
              <option value="todos">Reporte: Historial Completo</option>
            </select>
            {tipoReporte === 'personalizado' && (
              <input
                type="month"
                value={mesPersonalizado}
                max={mesActualTexto()}
                onChange={(e) => setMesPersonalizado(e.target.value)}
                style={estiloSelectorReporte}
              />
            )}
            {tipoReporte === 'rango' && (
              <>
                <input type="date" value={rangoDesde} max={fechaTexto()} onChange={(e) => setRangoDesde(e.target.value)} style={estiloSelectorReporte} />
                <span style={{ fontWeight: 700, color: '#6b7280' }}>a</span>
                <input type="date" value={rangoHasta} max={fechaTexto()} onChange={(e) => setRangoHasta(e.target.value)} style={estiloSelectorReporte} />
              </>
            )}
            <button className="eco-btn" onClick={generarReportePDF} style={boton('#0f766e', { padding: '12px 18px', fontSize: '14px' })}>
              <Ico n="file" s={16} /> PDF
            </button>
            <button className="eco-btn" onClick={generarReporteCSV} style={boton('#0369a1', { padding: '12px 18px', fontSize: '14px' })}>
              <Ico n="download" s={16} /> CSV
            </button>
            <button className="eco-btn" onClick={generarReporteExcel} style={boton('#15803d', { padding: '12px 18px', fontSize: '14px' })}>
              <Ico n="sheet" s={16} /> Excel
            </button>
          </div>
        </section>

        {/* INDICADORES DEL PERIODO */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
          {camposHabilitados.luz && <TarjetaKpi icono="bolt" titulo="Electricidad del periodo" valor={fmt(totalesPeriodo.luz, 1)} unidad="kWh" color={colors.luzText} fondo="#fef3c7" />}
          {camposHabilitados.agua && <TarjetaKpi icono="drop" titulo="Agua del periodo" valor={fmt(totalesPeriodo.agua, 2)} unidad="m³" color={colors.aguaText} fondo="#e0f2fe" />}
          {hayResiduosHabilitados && <TarjetaKpi icono="leaf" titulo="Residuos del periodo" valor={fmt(totalResiduosPeriodo, 1)} unidad="kg" color={colors.organicosText} fondo="#dcfce7" />}
          <TarjetaKpi icono="layers" titulo="Registros en el periodo" valor={registrosPeriodo.length} unidad="" color="#475569" fondo="#f1f5f9" />
        </div>

        {esAdministrador && (
          <>
            {/* RESUMEN DE LA EMPRESA Y SUS SUCURSALES */}
            <div className="eco-enter" style={{ ...panelStyle(colors.primary), marginBottom: '28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                {tituloPanel('building', 'Control de la empresa y sus sucursales', colors.organicosText, '#dcfce7')}
                <button className="eco-btn" onClick={cargarResumen} style={boton('#fff', { color: colors.primary, border: `2px solid ${colors.primary}`, boxShadow: 'none', padding: '7px 13px' })}><Ico n="refresh" s={14} /> Actualizar</button>
              </div>

              {empresasResumenSinAdmin.length > 0 && esSuperAdmin && (
                <div style={{ marginBottom: '16px', padding: '14px 16px', borderRadius: '14px', backgroundColor: '#fffbeb', border: '1px solid #fcd34d', borderLeft: '5px solid #f59e0b', fontSize: '13px', color: '#92400e', lineHeight: '1.5', display: 'flex', gap: '10px' }}>
                  <Ico n="alert" s={18} style={{ marginTop: '2px' }} />
                  <div>
                    <strong>{empresasResumenSinAdmin.map(e => e.nombre_comercial).join(', ')}</strong> {empresasResumenSinAdmin.length === 1 ? 'no tiene' : 'no tienen'} administrador.
                    Abajo, en "Usuarios de esta empresa", usa <strong>Hacer admin</strong> con alguien ya registrado, o crea una cuenta de administrador nueva desde el Panel Global.
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
                <div style={estiloStatMini(colors.aguaText)}>
                  <div style={etiquetaMini}>Usuarios aprobados</div>
                  <div style={numeroMini(colors.aguaText)}>{totalesResumen.usuarios}</div>
                </div>
                <div style={estiloStatMini('#f59e0b')}>
                  <div style={etiquetaMini}>Solicitudes pendientes</div>
                  <div style={numeroMini('#b45309')}>{totalesResumen.pendientes}</div>
                </div>
                <div style={estiloStatMini('#64748b')}>
                  <div style={etiquetaMini}>Administradores</div>
                  <div style={numeroMini('#334155')}>{totalesResumen.admins}</div>
                </div>
                <div style={estiloStatMini(colors.organicos)}>
                  <div style={etiquetaMini}>Sucursales / registros</div>
                  <div style={numeroMini(colors.organicosText)}>
                    {Math.max(0, resumenEmpresa.length - 1)} / {totalesResumen.registros}
                  </div>
                </div>
              </div>

              {cargandoResumen && resumenEmpresa.length === 0 ? (
                <p style={{ color: '#6b7280', fontWeight: 600 }}>Cargando resumen...</p>
              ) : (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={{ width: '100%', minWidth: '640px', borderCollapse: 'collapse', textAlign: 'center', fontSize: '13px' }}>
                    <thead>
                      <tr style={theadEstilo}>
                        <th style={{ ...thEstilo, textAlign: 'left' }}>Empresa / Sucursal</th>
                        <th style={{ ...thEstilo, textAlign: 'left' }}>Administrador(es)</th>
                        <th style={thEstilo}>Usuarios</th>
                        <th style={thEstilo}>Pendientes</th>
                        <th style={thEstilo}>Registros</th>
                        <th style={thEstilo}>Último registro</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumenEmpresa.length === 0 ? (
                        <tr><td colSpan={6} style={{ padding: '14px', color: '#6b7280' }}>Sin datos todavía.</td></tr>
                      ) : resumenEmpresa.map(e => {
                        const admins = Array.isArray(e.admins) ? e.admins : [];
                        return (
                          <tr className="eco-row" key={e.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: Number(e.id) === Number(companyData.id) ? '#f0fdf4' : 'transparent' }}>
                            <td style={{ padding: '10px', textAlign: 'left', fontWeight: 700 }}>
                              {e.empresa_padre_id ? `↳ ${e.nombre_comercial}` : e.nombre_comercial}
                              {Number(e.id) === Number(companyData.id) && <span style={{ color: colors.primary, fontWeight: 500 }}> (estás aquí)</span>}
                            </td>
                            <td style={{ padding: '10px', textAlign: 'left' }}>
                              {admins.length > 0 ? admins.map(a => a.nombre).join(', ') : (empresaSinAdmin(e) ? <span style={{ color: '#b45309', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Ico n="alert" s={13} /> Sin administrador</span> : <span style={{ color: '#6b7280' }}>La administra la matriz</span>)}
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700, color: colors.aguaText }}>{e.total_usuarios}</td>
                            <td style={{ padding: '10px', fontWeight: 700, color: Number(e.total_pendientes) > 0 ? '#b45309' : '#9ca3af' }}>{e.total_pendientes}</td>
                            <td style={{ padding: '10px', fontWeight: 700, color: colors.organicosText }}>{e.total_registros}</td>
                            <td style={{ padding: '10px', color: '#4b5563' }}>{e.ultimo_registro ? formatearFecha(e.ultimo_registro) : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', marginBottom: '30px', alignItems: 'flex-start' }}>
              {/* USUARIOS DE LA EMPRESA */}
              <div className="eco-enter" style={{ ...panelStyle(colors.agua), flex: '2 1 520px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  {tituloPanel('users', 'Usuarios de esta empresa', colors.aguaText, '#e0f2fe')}
                  <button
                    className="eco-btn"
                    onClick={() => {
                      const nuevoEstado = !mostrarUsuarios;
                      setMostrarUsuarios(nuevoEstado);
                      if (nuevoEstado) cargarUsuariosEmpresa();
                    }}
                    style={boton(colors.aguaText, { padding: '8px 14px' })}
                  >
                    <Ico n={mostrarUsuarios ? 'x' : 'eye'} s={15} /> {mostrarUsuarios ? 'Ocultar' : 'Ver'}
                  </button>
                </div>

                {mostrarUsuarios && (
                  <div style={{ marginTop: '18px', width: '100%' }}>
                    {mostrarFormUsuario ? (
                      <div style={{ marginBottom: '16px', padding: '18px', borderRadius: '16px', backgroundColor: '#f8fafc', border: `1px solid ${colors.line}`, textAlign: 'left' }}>
                        <h4 style={{ marginTop: 0, color: colors.aguaText, fontSize: '15px', fontWeight: 800 }}>Agregar una cuenta (queda aprobada de inmediato)</h4>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                          <input type="text" placeholder="Nombre completo" style={loginInputStyle}
                            value={formNuevoUsuario.nombre}
                            onChange={(e) => setFormNuevoUsuario({ ...formNuevoUsuario, nombre: e.target.value })} />
                          <input type="email" placeholder="Correo" style={loginInputStyle}
                            value={formNuevoUsuario.correo}
                            onChange={(e) => setFormNuevoUsuario({ ...formNuevoUsuario, correo: e.target.value })} />
                          <input type="password" placeholder="Contraseña (mín. 6)" style={loginInputStyle}
                            value={formNuevoUsuario.password}
                            onChange={(e) => setFormNuevoUsuario({ ...formNuevoUsuario, password: e.target.value })} />
                          <select style={{ ...loginInputStyle, cursor: 'pointer' }}
                            value={formNuevoUsuario.empresaId || String(companyData.id)}
                            onChange={(e) => setFormNuevoUsuario({ ...formNuevoUsuario, empresaId: e.target.value })}>
                            {opcionesSucursal.map(emp => (
                              <option key={emp.id} value={emp.id}>{emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}</option>
                            ))}
                          </select>
                          {esSuperAdmin && (
                            <select style={{ ...loginInputStyle, cursor: 'pointer' }}
                              value={formNuevoUsuario.rol}
                              onChange={(e) => setFormNuevoUsuario({ ...formNuevoUsuario, rol: e.target.value })}>
                              <option value="user">Usuario (solo visualiza)</option>
                              <option value="admin">Administrador</option>
                            </select>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button className="eco-btn" disabled={creandoUsuario} onClick={crearUsuarioDirecto} style={boton(creandoUsuario ? '#9ca3af' : colors.primary, { padding: '12px 20px' })}>
                            <Ico n="check" s={15} /> {creandoUsuario ? 'Creando...' : 'Crear cuenta'}
                          </button>
                          <button className="eco-btn" onClick={() => setMostrarFormUsuario(false)} style={boton('#94a3b8', { padding: '12px 18px' })}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <button className="eco-btn" onClick={() => setMostrarFormUsuario(true)} style={botonFantasma(colors.primary, { marginBottom: '16px', padding: '10px 16px', fontSize: '13px', borderRadius: '12px' })}>
                        <Ico n="plus" s={16} /> Agregar usuario
                      </button>
                    )}

                    {cargandoUsuarios ? (
                      <p style={{ color: '#6b7280', fontWeight: 600 }}>Cargando...</p>
                    ) : (
                      <div style={{ width: '100%', overflowX: 'auto' }}>
                        <p style={{ fontWeight: 600, color: '#334155', marginBottom: '10px', fontSize: '13px' }}>
                          Total: {usuariosEmpresa.length} cuenta(s) aprobada(s) ({usuariosEmpresa.filter(u => u.rol === 'admin').length} administrador(es)).
                        </p>
                        <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse', textAlign: 'center', fontSize: '13px' }}>
                          <thead>
                            <tr style={theadEstilo}>
                              <th style={{ ...thEstilo, textAlign: 'left' }}>Nombre</th>
                              <th style={{ ...thEstilo, textAlign: 'left' }}>Correo</th>
                              <th style={thEstilo}>Rol</th>
                              <th style={thEstilo}>Sucursal</th>
                              <th style={thEstilo}>Registrado</th>
                              <th style={thEstilo}>Acciones</th>
                            </tr>
                          </thead>
                          <tbody>
                            {usuariosEmpresa.length === 0 ? (
                              <tr><td colSpan={6} style={{ padding: '14px', color: '#6b7280' }}>Aún no hay cuentas aprobadas en esta empresa.</td></tr>
                            ) : usuariosEmpresa.map(u => {
                              const esYo = Number(u.id) === Number(userData.id);
                              const esAdminFila = u.rol === 'admin';
                              const puedeActuar = !esYo && (esSuperAdmin || !esAdminFila);
                              return (
                                <tr className="eco-row" key={u.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: esAdminFila ? '#fefce8' : 'transparent' }}>
                                  <td style={{ padding: '10px', textAlign: 'left', fontWeight: 700 }}>{u.nombre}{esYo && <span style={{ color: colors.primary, fontWeight: 500 }}> (tú)</span>}</td>
                                  <td style={{ padding: '10px', textAlign: 'left' }}>{u.correo}</td>
                                  <td style={{ padding: '10px' }}>
                                    <span style={{ padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, backgroundColor: esAdminFila ? '#fde68a' : '#e0f2fe', color: esAdminFila ? '#92400e' : colors.aguaText }}>
                                      {esAdminFila ? 'Admin' : 'Usuario'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '10px' }}>
                                    {puedeActuar && opcionesSucursal.length > 1 ? (
                                      <select value={u.empresa_id} onChange={(e) => moverUsuario(u, e.target.value)} style={{ padding: '6px', borderRadius: '9px', border: '2px solid #bae6fd', fontSize: '12px', fontWeight: 600, color: colors.aguaText, cursor: 'pointer' }}>
                                        {opcionesSucursal.map(emp => (
                                          <option key={emp.id} value={emp.id}>{emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}</option>
                                        ))}
                                      </select>
                                    ) : (u.nombre_comercial || '—')}
                                  </td>
                                  <td style={{ padding: '10px' }}>{u.fecha_creacion ? formatearFecha(u.fecha_creacion) : '—'}</td>
                                  <td style={{ padding: '10px' }}>
                                    {!puedeActuar ? (
                                      <span style={{ color: '#9ca3af', fontSize: '12px' }}>{esYo ? '—' : 'Solo el super admin'}</span>
                                    ) : (
                                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                        {esAdminFila ? (
                                          <button className="eco-btn" onClick={() => { if (window.confirm(`¿Quitar el rol de administrador a ${u.nombre}?`)) cambiarRolUsuario(u.id, 'user'); }} style={estiloBtnTabla('#b45309')}><Ico n="arrowDown" s={12} /> Quitar admin</button>
                                        ) : (
                                          <button className="eco-btn" onClick={() => cambiarRolUsuario(u.id, 'admin')} style={estiloBtnTabla(colors.aguaText)}><Ico n="arrowUp" s={12} /> Hacer admin</button>
                                        )}
                                        <button className="eco-btn" onClick={() => restablecerPassword(u)} style={estiloBtnTabla('#6366f1')}><Ico n="key" s={12} /> Contraseña</button>
                                        {!esAdminFila && (
                                          <button className="eco-btn" onClick={() => { if (window.confirm(`¿Quitar el acceso a ${u.nombre}? Podrá ver que fue rechazado al iniciar sesión.`)) resolverSolicitud(u.id, 'rechazado'); }} style={estiloBtnTabla('#f97316')}><Ico n="ban" s={12} /> Quitar acceso</button>
                                        )}
                                        <button className="eco-btn" onClick={() => eliminarUsuario(u)} style={estiloBtnTabla('#ef4444')}><Ico n="trash" s={12} /> Eliminar</button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SOLICITUDES PENDIENTES */}
              <div className="eco-enter" style={{ ...panelStyle('#f59e0b'), flex: '1 1 320px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  {tituloPanel('inbox', `Solicitudes pendientes${totalesResumen.pendientes > 0 ? ` (${totalesResumen.pendientes})` : ''}`, '#b45309', '#fef3c7')}
                  <button
                    className="eco-btn"
                    onClick={() => {
                      const nuevoEstado = !mostrarPendientes;
                      setMostrarPendientes(nuevoEstado);
                      if (nuevoEstado) cargarPendientes();
                    }}
                    style={boton('#f59e0b', { padding: '8px 14px' })}
                  >
                    <Ico n={mostrarPendientes ? 'x' : 'eye'} s={15} /> {mostrarPendientes ? 'Ocultar' : 'Ver'}
                  </button>
                </div>

                {mostrarPendientes && (
                  <div style={{ marginTop: '16px' }}>
                    {cargandoPendientes ? (
                      <p style={{ color: '#6b7280', fontWeight: 600 }}>Cargando...</p>
                    ) : usuariosPendientes.length === 0 ? (
                      <p style={{ color: '#6b7280', fontSize: '13px' }}>No hay solicitudes pendientes.</p>
                    ) : (
                      usuariosPendientes.map(u => (
                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '13px' }}>{u.nombre}</div>
                            <div style={{ fontSize: '12px', color: '#6b7280' }}>{u.correo} — {u.nombre_comercial}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button className="eco-btn" onClick={() => resolverSolicitud(u.id, 'aprobado')} style={boton(colors.primary, { padding: '7px 12px', fontSize: '12px' })}><Ico n="check" s={14} /> Aprobar</button>
                            <button className="eco-btn" onClick={() => resolverSolicitud(u.id, 'rechazado')} style={boton('#ef4444', { padding: '7px 12px', fontSize: '12px' })}><Ico n="x" s={14} /> Rechazar</button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* CONFIGURACIÓN */}
              <div className="eco-enter" style={{ ...panelStyle('#64748b'), flex: '1 1 320px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  {tituloPanel('sliders', 'Configuración de la empresa', '#334155', '#f1f5f9')}
                  <button className="eco-btn" onClick={abrirConfigEmpresa} style={boton('#334155', { padding: '8px 14px' })}>
                    <Ico n={mostrarConfigEmpresa ? 'x' : 'pencil'} s={15} /> {mostrarConfigEmpresa ? 'Ocultar' : 'Editar'}
                  </button>
                </div>

                {mostrarConfigEmpresa && (
                  <div style={{ marginTop: '16px', textAlign: 'left' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#6b7280' }}>Nombre comercial</label>
                    <input type="text" style={{ ...loginInputStyle, marginBottom: '10px', marginTop: '4px' }}
                      value={datosEdicionEmpresa.nombreComercial}
                      onChange={(e) => setDatosEdicionEmpresa({ ...datosEdicionEmpresa, nombreComercial: e.target.value })} />
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#6b7280' }}>Ciudad</label>
                    <input type="text" style={{ ...loginInputStyle, marginBottom: '14px', marginTop: '4px' }}
                      value={datosEdicionEmpresa.ciudad}
                      onChange={(e) => setDatosEdicionEmpresa({ ...datosEdicionEmpresa, ciudad: e.target.value })} />

                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#6b7280', display: 'block', marginBottom: '8px' }}>¿Qué tipos de consumo captura esta empresa?</label>
                    {[
                      { key: 'luz', label: 'Luz', icono: 'bolt', color: colors.luzText },
                      { key: 'agua', label: 'Agua', icono: 'drop', color: colors.aguaText },
                      { key: 'organicos', label: 'Residuos orgánicos', icono: 'leaf', color: colors.organicosText },
                      { key: 'inorganicos', label: 'Residuos inorgánicos', icono: 'trash', color: colors.inorganicosText },
                      { key: 'otros', label: 'Otros residuos', icono: 'alert', color: colors.otrosText },
                    ].map(c => (
                      <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', fontWeight: 500, marginBottom: '8px', cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!camposEdicion[c.key]}
                          onChange={(e) => setCamposEdicion({ ...camposEdicion, [c.key]: e.target.checked })} />
                        <span style={{ color: c.color, display: 'inline-flex' }}><Ico n={c.icono} s={15} /></span>
                        {c.label}
                      </label>
                    ))}

                    <button className="eco-btn" disabled={guardandoConfig} onClick={guardarConfigEmpresa} style={boton(guardandoConfig ? '#9ca3af' : colors.primary, { marginTop: '12px', width: '100%', padding: '13px', fontSize: '14px' })}>
                      <Ico n="check" s={16} /> {guardandoConfig ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* CAPTURA: solo administradores. El usuario normal solo visualiza. */}
        {esAdministrador ? (
          <div className="eco-enter" style={{ ...panelStyle(colors.primary), marginBottom: '30px' }}>
            <div style={{ marginBottom: '20px' }}>{tituloPanel('bolt', 'Captura de nuevos consumos', colors.organicosText, '#dcfce7')}</div>

            {CAMPOS_FORMULARIO.length === 0 ? (
              <p style={{ color: '#6b7280', fontWeight: 600 }}>El administrador desactivó todos los tipos de consumo para esta empresa.</p>
            ) : (
              <div className="data-inputs-row">
                {CAMPOS_FORMULARIO.map((item) => (
                  <div key={item.key}>
                    <label style={{ fontWeight: 700, color: item.colorText, fontSize: '13px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}><Ico n={item.icono} s={15} /> {item.label}</label>
                    <input type="number" value={item.value} onChange={(e) => item.setter(e.target.value)}
                      style={{ ...baseInputStyle, width: '100%', borderColor: item.color, fontSize: '15px', padding: '12px' }}
                      placeholder="0.00" />
                  </div>
                ))}

                <div>
                  <button className="eco-btn" onClick={async () => {
                    const valores = {};
                    for (const campo of CAMPOS_FORMULARIO) {
                      const str = String(campo.value).trim();
                      if (!str) return mostrarAlerta("Error: Todos los campos visibles son obligatorios. No dejes ninguno vacío.", 'error');
                      if (Number(str) <= 0) return mostrarAlerta("Error: Todos los consumos registrados deben ser estrictamente mayores a 0.", 'error');
                      valores[campo.key] = Number(str);
                    }

                    try {
                      const res = await fetch(`${API_BASE}/api/registros`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ...valores, empresa_id: companyData.id })
                      });
                      if (res.ok) {
                        mostrarAlerta("Registro de consumo guardado exitosamente.", 'success');
                        setLuz({ actual: '' }); setAgua({ actual: '' }); setResiduos({ organicos: '', inorganicos: '', otros: '' });
                        cargarDatos();
                      } else {
                        mostrarAlerta("Ocurrió un error al intentar guardar el registro en la base de datos.", 'error');
                      }
                    } catch (error) {
                      mostrarAlerta("Error de conexión al servidor.", 'error');
                    }
                  }} style={boton('linear-gradient(120deg, #16a34a, #0f766e)', { width: '100%', padding: '15px 20px', fontSize: '14px', borderRadius: '12px' })}><Ico n="check" s={16} /> Guardar datos</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ marginBottom: '26px', padding: '15px 20px', borderRadius: '16px', backgroundColor: '#e0f2fe', border: '1px solid #bae6fd', borderLeft: '5px solid #0ea5e9', color: colors.aguaText, fontWeight: 600, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '12px', lineHeight: 1.5 }}>
            <Ico n="eye" s={22} />
            <span>Estás en modo de solo lectura: puedes consultar las gráficas, el historial y descargar reportes. La captura y edición de datos las realiza el administrador de tu empresa.</span>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', marginBottom: '30px' }}>
          {camposHabilitados.luz && <GraficaLuz datos={registros} />}
          {camposHabilitados.agua && <GraficaAgua datos={registros} />}
          <GraficaResiduos registros={registros} periodo={periodo} camposHabilitados={camposHabilitados} />
        </div>

        <div className="eco-enter" style={{ ...panelStyle(colors.agua), padding: '24px' }}>
          <div style={{ borderBottom: `1px solid ${colors.line}`, paddingBottom: '16px', marginBottom: '14px' }}>
            {tituloPanel('calendar', 'Historial de registros', colors.aguaText, '#e0f2fe')}
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '800px', borderCollapse: 'collapse', textAlign: 'center' }}>
              <thead>
                <tr style={theadEstilo}>
                  <th style={{ ...thEstilo, padding: '14px', color: '#334155' }}>Fecha</th>
                  {camposHabilitados.luz && <th style={{ ...thEstilo, padding: '14px', color: colors.luzText }}>Luz (kWh)</th>}
                  {camposHabilitados.agua && <th style={{ ...thEstilo, padding: '14px', color: colors.aguaText }}>Agua (m³)</th>}
                  {camposHabilitados.organicos && <th style={{ ...thEstilo, padding: '14px', color: colors.organicosText }}>Orgánicos (kg)</th>}
                  {camposHabilitados.inorganicos && <th style={{ ...thEstilo, padding: '14px', color: colors.inorganicosText }}>Inorgánicos (kg)</th>}
                  {camposHabilitados.otros && <th style={{ ...thEstilo, padding: '14px', color: colors.otrosText }}>Otros (kg)</th>}
                  {esAdministrador && <th style={{ ...thEstilo, padding: '14px', color: '#334155' }}>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {registros.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: '34px', color: '#6b7280', fontSize: '15px', fontWeight: 600 }}>Aún no hay registros. Cuando lleguen lecturas, aparecerán aquí.</td></tr>
                ) : (
                  registros.map((row) => {
                    const isEditing = esAdministrador && editingRowId === row.id;
                    const idRegistro = row.id;
                    const celdas = [
                      { key: 'luz', value: row.luz, color: colors.luzText, border: colors.luz },
                      { key: 'agua', value: row.agua, color: colors.aguaText, border: colors.agua },
                      { key: 'organicos', value: row.organicos, color: colors.organicosText, border: colors.organicos },
                      { key: 'inorganicos', value: row.inorganicos, color: colors.inorganicosText, border: colors.inorganicos },
                      { key: 'otros', value: row.otros, color: colors.otrosText, border: colors.otros }
                    ].filter(c => camposHabilitados[c.key]);

                    return (
                      <tr className="eco-row" key={idRegistro} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: isEditing ? '#f0f9ff' : 'transparent', transition: 'background-color 0.2s' }}>
                        <td style={{ padding: '14px', fontSize: '14px', color: '#475569', fontWeight: 600 }}>{formatearFecha(row.fecha_registro)}</td>

                        {celdas.map(cell => (
                          <td key={cell.key} style={{ padding: '14px', fontWeight: 700, color: cell.color, fontSize: '15px' }}>
                            {isEditing ? (
                              <input type="number" style={{ ...baseInputStyle, width: '90px', padding: '8px', fontSize: '14px', textAlign: 'center', borderColor: cell.border }}
                                value={editRowData[cell.key] ?? ''}
                                onChange={(e) => setEditRowData({ ...editRowData, [cell.key]: e.target.value })} />
                            ) : (
                              cell.value === null || cell.value === undefined
                                ? '—'
                                : `${cell.value} ${cell.key === 'luz' ? 'kWh' : cell.key === 'agua' ? 'm³' : 'kg'}`
                            )}
                          </td>
                        ))}

                        {esAdministrador && (
                          <td style={{ padding: '14px' }}>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center' }}>
                              {isEditing ? (
                                <>
                                  <button className="eco-btn" onClick={async () => {
                                    const elStr = editRowData.luz !== undefined && editRowData.luz !== null ? String(editRowData.luz).trim() : '';
                                    const eaStr = editRowData.agua !== undefined && editRowData.agua !== null ? String(editRowData.agua).trim() : '';
                                    const eoStr = editRowData.organicos !== undefined && editRowData.organicos !== null ? String(editRowData.organicos).trim() : '';
                                    const eiStr = editRowData.inorganicos !== undefined && editRowData.inorganicos !== null ? String(editRowData.inorganicos).trim() : '';
                                    const eotStr = editRowData.otros !== undefined && editRowData.otros !== null ? String(editRowData.otros).trim() : '';

                                    try {
                                      const res = await fetch(`${API_BASE}/api/registros/${idRegistro}`, {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                          luz: elStr ? Number(elStr) : null,
                                          agua: eaStr ? Number(eaStr) : null,
                                          organicos: eoStr ? Number(eoStr) : null,
                                          inorganicos: eiStr ? Number(eiStr) : null,
                                          otros: eotStr ? Number(eotStr) : null
                                        })
                                      });
                                      if (res.ok) {
                                        mostrarAlerta("Registro histórico actualizado correctamente.", 'success');
                                        setEditingRowId(null);
                                        cargarDatos();
                                      } else {
                                        mostrarAlerta("Ocurrió un error al intentar actualizar el registro.", 'error');
                                      }
                                    } catch (error) {
                                      mostrarAlerta("Error de conexión al intentar actualizar los datos.", 'error');
                                    }
                                  }} style={boton(colors.primary, { padding: '8px 14px' })}><Ico n="check" s={14} /> Guardar</button>
                                  <button className="eco-btn" onClick={() => setEditingRowId(null)} style={boton('#94a3b8', { padding: '8px 14px' })}><Ico n="x" s={14} /> Cancelar</button>
                                </>
                              ) : (
                                <>
                                  <button className="eco-btn" onClick={() => {
                                    setEditingRowId(idRegistro);
                                    setEditRowData({ luz: row.luz, agua: row.agua, organicos: row.organicos, inorganicos: row.inorganicos, otros: row.otros });
                                  }} style={boton(colors.agua, { padding: '8px 14px' })}><Ico n="pencil" s={14} /> Editar</button>

                                  <button className="eco-btn" onClick={async () => {
                                    if (window.confirm("¿Estás seguro de eliminar este registro histórico? Esta acción es irreversible.")) {
                                      try {
                                        const res = await fetch(`${API_BASE}/api/registros/${idRegistro}`, { method: 'DELETE' });
                                        if (res.ok) {
                                          mostrarAlerta("Registro eliminado de la base de datos.", 'success');
                                          cargarDatos();
                                        } else {
                                          mostrarAlerta("No se pudo eliminar el registro histórico.", 'error');
                                        }
                                      } catch (error) {
                                        mostrarAlerta("Error de conexión al intentar eliminar el registro.", 'error');
                                      }
                                    }
                                  }} style={boton('#ef4444', { padding: '8px 14px' })}><Ico n="trash" s={14} /> Eliminar</button>
                                </>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <footer style={{ textAlign: 'center', padding: '22px', color: '#64748b', fontSize: '13px', borderTop: `1px solid ${colors.line}`, backgroundColor: 'rgba(255,255,255,0.85)' }}>
        © 2026 Plataforma EcoTrack. Todos los derechos reservados.
      </footer>
    </div>
  );
}

export default App;