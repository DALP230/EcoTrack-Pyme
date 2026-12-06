import { useState, useEffect, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend, PieChart, Pie, Cell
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
  loginInputBlue: '#0369a1'
};

const CAMPOS_DEFECTO = { luz: true, agua: true, organicos: true, inorganicos: true, otros: true };
const API_BASE = 'https://ecotrack-server-v1.onrender.com';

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
// Calcula cada cuántas marcas mostrar una etiqueta en el eje X, para que no se encimen
const calcularIntervaloEjeX = (cantidad, maximoEtiquetas = 6) => Math.max(0, Math.ceil(cantidad / maximoEtiquetas) - 1);

// Propiedades comunes del eje X: fechas abreviadas, en horizontal y centradas
const propsEjeXFechas = (cantidad) => ({
  interval: calcularIntervaloEjeX(cantidad),
  minTickGap: 18,
  angle: 0,
  textAnchor: 'middle',
  height: 30,
  tickMargin: 8,
  style: { fontSize: '12px', fontWeight: 'bold', fill: '#374151' }
});

function GraficaLuz({ datos }) {
  const datosCronologicos = [...datos].slice(0, 31).reverse();
  return (
    <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '20px', boxShadow: '0 8px 20px rgba(0,0,0,0.08)', border: `2px solid ${colors.luz}`, flex: '1 1 300px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '20px', color: colors.luzText, fontSize: '18px', textAlign: 'center', fontWeight: 'bold' }}>⚡ Consumo de Luz</h3>
      <div style={{ width: '100%', height: 270 }}>
        <ResponsiveContainer>
          <BarChart data={datosCronologicos} margin={{ bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="fecha_registro" tickFormatter={fechaCorta} {...propsEjeXFechas(datosCronologicos.length)} />
            <YAxis style={{ fontSize: '12px', fontWeight: 'bold', fill: '#374151' }} />
            <Tooltip contentStyle={{ fontWeight: 'bold', borderRadius: '8px' }} labelFormatter={(t) => { const d = new Date(t); return isNaN(d) ? t : d.toLocaleDateString(); }} />
            <Legend wrapperStyle={{ fontWeight: 'bold' }} />
            <Bar dataKey="luz" name="Luz (kWh)" fill={colors.luz} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function GraficaAgua({ datos }) {
  const datosCronologicos = [...datos].slice(0, 31).reverse();
  return (
    <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '20px', boxShadow: '0 8px 20px rgba(0,0,0,0.08)', border: `2px solid ${colors.agua}`, flex: '1 1 300px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '20px', color: colors.aguaText, fontSize: '18px', textAlign: 'center', fontWeight: 'bold' }}>💧 Consumo de Agua</h3>
      <div style={{ width: '100%', height: 270 }}>
        <ResponsiveContainer>
          <LineChart data={datosCronologicos} margin={{ bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="fecha_registro" tickFormatter={fechaCorta} {...propsEjeXFechas(datosCronologicos.length)} />
            <YAxis style={{ fontSize: '12px', fontWeight: 'bold', fill: '#374151' }} />
            <Tooltip contentStyle={{ fontWeight: 'bold', borderRadius: '8px' }} labelFormatter={(t) => { const d = new Date(t); return isNaN(d) ? t : d.toLocaleDateString(); }} />
            <Legend wrapperStyle={{ fontWeight: 'bold' }} />
            <Line type="monotone" dataKey="agua" name="Agua (m³)" stroke={colors.agua} strokeWidth={4} activeDot={{ r: 10, strokeWidth: 2, stroke: '#fff' }} dot={{ strokeWidth: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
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
    padding: '8px 14px', borderRadius: '20px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px',
    border: `2px solid ${colors.organicos}`,
    backgroundColor: activa ? colors.organicos : '#fff',
    color: activa ? '#fff' : colors.organicosText
  });

  if (!camposHabilitados.organicos && !camposHabilitados.inorganicos && !camposHabilitados.otros) {
    return null;
  }

  return (
    <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '20px', boxShadow: '0 8px 20px rgba(0,0,0,0.08)', border: `2px solid ${colors.organicos}`, flex: '1 1 300px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '12px', color: colors.organicosText, fontSize: '18px', textAlign: 'center', fontWeight: 'bold' }}>♻️ Residuos</h3>

      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '8px' }}>
        <button onClick={() => setVista('total')} style={estiloTab(vista === 'total')}>Distribución total</button>
        <button onClick={() => setVista('evolucion')} style={estiloTab(vista === 'evolucion')}>Evolución diaria</button>
      </div>
      <p style={{ textAlign: 'center', color: '#6b7280', fontWeight: 'bold', fontSize: '12px', margin: '0 0 10px 0' }}>
        {vista === 'total' ? periodo.etiqueta : 'Últimos 31 días'}
      </p>

      <div style={{ width: '100%', height: vista === 'total' ? 250 : 270, display: 'flex', justifyContent: 'center' }}>
        <ResponsiveContainer>
          {vista === 'total' ? (
            <PieChart>
              <Pie data={datosGraficoPastel} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                {datosGraficoPastel.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={pieDataRaw.length > 0 ? coloresMapa[entry.name] : '#d1d5db'} style={{ outline: 'none' }} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontWeight: 'bold', borderRadius: '8px' }} formatter={(value) => pieDataRaw.length > 0 ? `${value} kg` : '0 kg'} />
              <Legend wrapperStyle={{ fontWeight: 'bold' }} />
            </PieChart>
          ) : (
            <BarChart data={datosPorDia} margin={{ bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="etiqueta" {...propsEjeXFechas(datosPorDia.length)} />
              <YAxis style={{ fontSize: '12px', fontWeight: 'bold', fill: '#374151' }} />
              <Tooltip contentStyle={{ fontWeight: 'bold', borderRadius: '8px' }} formatter={(value) => `${Number(value).toFixed(2)} kg`} />
              <Legend wrapperStyle={{ fontWeight: 'bold' }} />
              {camposHabilitados.organicos && <Bar dataKey="organicos" name="Orgánicos" stackId="res" fill={colors.organicos} />}
              {camposHabilitados.inorganicos && <Bar dataKey="inorganicos" name="Inorgánicos" stackId="res" fill={colors.inorganicos} />}
              {camposHabilitados.otros && <Bar dataKey="otros" name="Otros" stackId="res" fill={colors.otros} radius={[6, 6, 0, 0]} />}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {vista === 'evolucion' && datosPorDia.length === 0 && (
        <p style={{ textAlign: 'center', color: '#6b7280', fontWeight: 'bold', fontSize: '13px', margin: '8px 0 0 0' }}>Aún no hay residuos registrados.</p>
      )}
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
      let respuestaBot = 'Si presentas problemas técnicos avanzados, por favor escribe a asistencia.ecotrack@gmail.com 📧';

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
        respuestaBot = '¡Con gusto! Si te surge otra duda, aquí estaré. 🍃';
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

      const doc = new jsPDF();

      // Encabezado con franja de color de marca, para que se vea como un reporte profesional
      doc.setFillColor(colors.primary);
      doc.rect(0, 0, 210, 22, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor('#ffffff');
      doc.text("EcoTrack — Reporte de Sostenibilidad", 14, 14);

      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(55, 65, 81);
      doc.text(`Empresa: ${companyData.nombreComercial || 'EcoTrack Principal'}`, 14, 32);
      doc.text(`Periodo: ${periodo.etiqueta}`, 14, 39);
      doc.text(`Generado por: ${userData.nombre || 'Usuario'} (Rol: ${(userRol || 'user').toUpperCase()})`, 14, 46);
      doc.text(`Fecha de emisión: ${ahora.toLocaleDateString()}`, 14, 53);

      doc.setDrawColor(colors.primary);
      doc.setLineWidth(0.4);
      doc.line(14, 58, 196, 58);

      const aplicarTabla = (opciones) => {
        if (typeof autoTable === 'function') {
          autoTable(doc, opciones);
        } else if (typeof doc.autoTable === 'function') {
          doc.autoTable(opciones);
        } else {
          throw new Error("No se pudo vincular el generador de tablas jsPDF.");
        }
      };

      const estilosBase = { fontSize: 11, cellPadding: 5, textColor: [31, 41, 55], font: 'helvetica', halign: 'center', lineColor: [209, 213, 219] };
      const estilosEncabezado = { fillColor: colors.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 12 };

      const columnasCabecera = ["Fecha"];
      if (camposHabilitados.luz) columnasCabecera.push("Luz (kWh)");
      if (camposHabilitados.agua) columnasCabecera.push("Agua (m³)");
      if (camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros) columnasCabecera.push("Residuos Totales (kg)");

      const tableRows = lista.map(r => {
        const hayResiduos = [
          camposHabilitados.organicos && r.organicos,
          camposHabilitados.inorganicos && r.inorganicos,
          camposHabilitados.otros && r.otros
        ].some(v => v !== null && v !== undefined && v !== false);
        const totalResiduos =
          (camposHabilitados.organicos ? Number(r.organicos) || 0 : 0) +
          (camposHabilitados.inorganicos ? Number(r.inorganicos) || 0 : 0) +
          (camposHabilitados.otros ? Number(r.otros) || 0 : 0);
        const fila = [formatearFecha(r.fecha_registro)];
        if (camposHabilitados.luz) fila.push({ content: `${fmt(r.luz, 2)} kWh`, styles: { textColor: colors.luzText, fontStyle: 'bold' } });
        if (camposHabilitados.agua) fila.push({ content: `${fmt(r.agua, 3)} m³`, styles: { textColor: colors.aguaText, fontStyle: 'bold' } });
        if (camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros) {
          fila.push({ content: hayResiduos ? `${fmt(totalResiduos, 2)} kg` : '—', styles: { textColor: colors.organicosText, fontStyle: 'bold' } });
        }
        return fila;
      });

      aplicarTabla({
        head: [columnasCabecera],
        body: tableRows,
        startY: 64,
        theme: 'grid',
        styles: estilosBase,
        headStyles: estilosEncabezado,
        alternateRowStyles: { fillColor: '#f9fafb' }
      });

      let y = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : 64) + 14;

      const dibujarResumen = (titulo, filas) => {
        const totales = sumarRegistros(filas);
        const totalResiduos = totales.organicos + totales.inorganicos + totales.otros;
        if (y > 180) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(colors.organicosText);
        doc.text(titulo, 14, y);

        const filasResumen = [["Registros incluidos", String(filas.length)]];
        if (camposHabilitados.luz) filasResumen.push(["Luz (kWh)", fmt(totales.luz, 2)]);
        if (camposHabilitados.agua) filasResumen.push(["Agua (m³)", fmt(totales.agua, 3)]);
        if (camposHabilitados.organicos) filasResumen.push(["Residuos orgánicos (kg)", fmt(totales.organicos, 2)]);
        if (camposHabilitados.inorganicos) filasResumen.push(["Residuos inorgánicos (kg)", fmt(totales.inorganicos, 2)]);
        if (camposHabilitados.otros) filasResumen.push(["Otros residuos (kg)", fmt(totales.otros, 2)]);
        if (camposHabilitados.organicos || camposHabilitados.inorganicos || camposHabilitados.otros) {
          filasResumen.push([{ content: "Residuos totales (kg)", styles: { fontStyle: 'bold' } }, { content: fmt(totalResiduos, 2), styles: { fontStyle: 'bold' } }]);
        }

        aplicarTabla({
          head: [["Concepto", "Total"]],
          body: filasResumen,
          startY: y + 5,
          theme: 'grid',
          styles: estilosBase,
          headStyles: estilosEncabezado,
          alternateRowStyles: { fillColor: '#f9fafb' },
          columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right', fontStyle: 'bold' } }
        });
        y = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y + 60) + 14;
      };

      dibujarResumen(`Resumen del periodo - ${periodo.etiqueta}`, lista);

      const hoyTexto = fechaParaExportar(ahora);
      const filasHoy = lista.filter(r => fechaParaExportar(r.fecha_registro) === hoyTexto);
      if (filasHoy.length > 0) {
        dibujarResumen(`Total del día (${hoyTexto})`, filasHoy);
      }

      // Pie de página profesional, igual en todas las hojas del documento
      const totalPaginas = doc.internal.getNumberOfPages();
      for (let pagina = 1; pagina <= totalPaginas; pagina++) {
        doc.setPage(pagina);
        doc.setDrawColor(colors.primary);
        doc.setLineWidth(0.3);
        doc.line(14, 285, 196, 285);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(107, 114, 128);
        doc.text('Plataforma EcoTrack — Gestión Ambiental Corporativa', 14, 291);
        doc.text(`Página ${pagina} de ${totalPaginas}`, 196, 291, { align: 'right' });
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
      hojaResumen['!cols'] = [{ wch: 22 }, { wch: 42 }];

      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, hojaResumen, 'Resumen');
      XLSX.utils.book_append_sheet(libro, hojaRegistros, 'Registros');
      XLSX.writeFile(libro, `Reporte_EcoTrack_${periodo.sufijo}.xlsx`);
      mostrarAlerta('Excel generado correctamente.', 'success');
    } catch (error) {
      mostrarAlerta("Error al generar el Excel: " + error.message, 'error');
    }
  };

  const cardStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    backdropFilter: 'blur(12px)',
    padding: '25px',
    borderRadius: '25px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.06)',
    border: '1px solid #e5e7eb'
  };

  const renderEcoAlerta = () => {
    if (!alerta.mostrar) return null;
    return (
      <div style={{
        position: 'fixed', top: '25px', right: '25px', zIndex: 9999, padding: '18px 26px', borderRadius: '16px',
        backgroundColor: alerta.tipo === 'success' ? '#def7ec' : '#fde8e8',
        color: alerta.tipo === 'success' ? '#03543f' : '#9b1c1c',
        border: `3px solid ${alerta.tipo === 'success' ? colors.organicos : '#f8b4b4'}`,
        boxShadow: '0 12px 30px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: '14px',
        fontWeight: 'bold', fontSize: '15px', maxWidth: '400px', fontFamily: 'sans-serif', animation: 'slideInRight 0.5s ease-out'
      }}>
        <span style={{ fontSize: '20px' }}>{alerta.tipo === 'success' ? '✅ ÉXITO:' : '⚠️ ERROR:'}</span>
        <div style={{ flex: 1, textAlign: 'left', lineHeight: '1.4' }}>{alerta.mensaje}</div>
        <button onClick={() => setAlerta({ ...alerta, mostrar: false })} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '18px', fontWeight: 'bold' }}>✕</button>
      </div>
    );
  };

  const baseInputStyle = {
    padding: '14px', borderRadius: '10px', backgroundColor: colors.loginInputBg, color: colors.loginInputBlue,
    fontWeight: 'bold', fontSize: '14px', outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s',
    boxSizing: 'border-box', border: '2px solid #bae6fd'
  };

  const loginInputStyle = { ...baseInputStyle, width: '100%' };

  // ==========================================
  // VISTA 1: LOGIN Y REGISTRO
  // ==========================================
  if (!isLoggedIn) {
    const empresaElegidaRegistro = empresasParaRegistro.find(e => String(e.id) === String(empresaIdRegistro));
    return (
      <div style={{
        minHeight: '100vh', width: '100vw', display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center',
        background: 'linear-gradient(180deg, #7dd3fc 0%, #f0f9ff 70%, #ffffff 100%)',
        padding: '20px', boxSizing: 'border-box', position: 'relative', overflowX: 'hidden'
      }}>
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
          <h2 style={{ color: colors.aguaText, marginBottom: '20px', fontWeight: 'bold', fontSize: '24px' }}>{isRegistering ? 'Crear Cuenta Personal' : 'Acceso al Sistema'}</h2>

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

            <button disabled={isLoggingIn} onClick={async () => {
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
            }} type="button" style={{ padding: '14px', background: isLoggingIn ? '#9ca3af' : colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: isLoggingIn ? 'not-allowed' : 'pointer', fontWeight: 'bold', marginTop: '10px', fontSize: '16px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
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
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 'bold', color: colors.aguaText, letterSpacing: '0.5px' }}>AHORRO DE RECURSOS</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Identifica y reduce consumos innecesarios para disminuir costos operativos.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/destaca.png" alt="Cumplimiento Normativo" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 'bold', color: colors.aguaText, letterSpacing: '0.5px' }}>CUMPLE Y DESTACA</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Facilita el cumplimiento normativo y mejora drásticamente tu imagen sostenible.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/decisiones.png" alt="Decisiones Estratégicas" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 'bold', color: colors.aguaText, letterSpacing: '0.5px' }}>DECISIONES INTELIGENTES</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Datos claros y en tiempo real para mejores decisiones gerenciales.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '200px' }}>
            <img src="/nube.png" alt="Acceso Centralizado" style={{ width: '70px', height: '70px', marginBottom: '15px', objectFit: 'contain' }} />
            <h3 style={{ fontSize: '15px', marginBottom: '10px', fontWeight: 'bold', color: colors.aguaText, letterSpacing: '0.5px' }}>FÁCIL Y ACCESIBLE</h3>
            <p style={{ fontSize: '13px', lineHeight: '1.4', opacity: '0.9', margin: 0 }}>Plataforma en la nube moderna, accesible desde cualquier lugar y escalable.</p>
          </div>
        </div>

        <div style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 1000, fontFamily: 'sans-serif' }}>
          {isChatOpen ? (
            <div style={{ width: '340px', maxWidth: 'calc(100vw - 40px)', height: '480px', backgroundColor: '#fff', borderRadius: '20px', boxShadow: '0 15px 35px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: `2px solid ${colors.primary}` }}>
              <div style={{ backgroundColor: '#064e3b', color: '#fff', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '22px' }}>🍃</span>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 'bold', fontSize: '15px' }}>Asistente de Soporte</div>
                    <div style={{ fontSize: '12px', opacity: 0.85 }}>En línea ahora</div>
                  </div>
                </div>
                <button onClick={() => setIsChatOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '20px', fontWeight: 'bold' }}>✕</button>
              </div>

              <div style={{ flex: 1, padding: '18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', backgroundColor: '#f9fafb' }}>
                {chatMessages.map((msg, index) => (
                  <div key={index} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '12px 16px', borderRadius: '14px', fontSize: '14px', lineHeight: '1.5', textAlign: 'left', backgroundColor: msg.sender === 'user' ? colors.primary : '#e5e7eb', color: msg.sender === 'user' ? '#fff' : '#1f2937', fontWeight: msg.sender === 'user' ? 'bold' : 'normal', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    {msg.text}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '6px', padding: '8px 12px', overflowX: 'auto', backgroundColor: '#f3f4f6', borderTop: '1px solid #e5e7eb' }}>
                {['Olvidé mi contraseña', '¿Qué es EcoTrack?', '¿Cómo agrego una empresa?', '¿Cómo funcionan los sensores?'].map(text => (
                  <button key={text} onClick={() => gestionarEnvioMensaje(text)} style={{ whiteSpace: 'nowrap', padding: '7px 12px', borderRadius: '20px', border: `2px solid ${colors.primary}`, background: '#fff', color: colors.primary, fontSize: '12px', cursor: 'pointer', fontWeight: 'bold', transition: 'all 0.2s' }}>{text}</button>
                ))}
              </div>

              <div style={{ padding: '12px', display: 'flex', gap: '10px', backgroundColor: '#fff', borderTop: '1px solid #e5e7eb' }}>
                <input type="text" placeholder="Escribe tu consulta..." value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') gestionarEnvioMensaje(); }} style={{ flex: 1, minWidth: 0, padding: '12px', borderRadius: '10px', border: '2px solid #ddd', fontSize: '14px', outline: 'none', color: '#1f2937', fontWeight: 'bold' }} />
                <button onClick={() => gestionarEnvioMensaje()} style={{ backgroundColor: colors.primary, color: '#fff', border: 'none', padding: '0 20px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}>Enviar</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setIsChatOpen(true)} style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: colors.primary, color: '#fff', border: 'none', cursor: 'pointer', fontSize: '36px', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: '0 6px 20px rgba(22, 163, 74, 0.5)' }}>💬</button>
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
      <div style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', boxSizing: 'border-box', backgroundColor: esRechazado ? '#fef2f2' : '#fffbeb' }}>
        {renderEcoAlerta()}
        <div style={{ ...cardStyle, width: '100%', maxWidth: '440px', textAlign: 'center', padding: '40px 25px', border: `3px solid ${esRechazado ? '#ef4444' : '#f59e0b'}` }}>
          <div style={{ fontSize: '48px', marginBottom: '10px' }}>{esRechazado ? '🚫' : '⏳'}</div>
          <h2 style={{ color: esRechazado ? '#b91c1c' : '#b45309', fontWeight: 'bold', fontSize: '22px', marginBottom: '15px' }}>
            {esRechazado ? 'Acceso rechazado' : 'Cuenta pendiente de aprobación'}
          </h2>
          <p style={{ color: '#4b5563', fontSize: '15px', lineHeight: '1.6', marginBottom: '25px' }}>
            {esRechazado
              ? 'El administrador de tu empresa rechazó tu solicitud de acceso. Contáctalo directamente si crees que fue un error.'
              : 'Tu cuenta todavía no ha sido aprobada por el administrador de tu empresa. Inténtalo de nuevo más tarde.'}
          </p>
          <button onClick={handleLogout} style={{ background: '#6b7280', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar Sesión</button>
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
      flex: '1 1 160px', backgroundColor: '#fff', borderRadius: '16px', padding: '16px 18px',
      border: `2px solid ${color}`, boxShadow: '0 4px 10px rgba(0,0,0,0.05)'
    });

    const insignia = (texto, fondo, color) => (
      <span style={{ display: 'inline-block', marginTop: '4px', padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 'bold', backgroundColor: fondo, color }}>{texto}</span>
    );

    return (
      <div style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '40px 20px', boxSizing: 'border-box', background: 'linear-gradient(135deg, #e0f2fe 0%, #ecfdf5 100%)' }}>
        {renderEcoAlerta()}
        <div style={{ ...cardStyle, width: '100%', maxWidth: '1100px', boxSizing: 'border-box', border: `3px solid ${colors.primary}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '6px' }}>
            <h2 style={{ color: colors.organicosText, fontWeight: 'bold', fontSize: '26px', margin: 0 }}>🌐 Panel Global — Super Admin</h2>
            <button onClick={handleLogout} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '12px 22px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 3px 5px rgba(239, 68, 68, 0.3)' }}>Cerrar Sesión</button>
          </div>
          <p style={{ color: '#4b5563', fontSize: '14px', marginBottom: '20px' }}>
            Hola, {userData.nombre}. Desde aquí ves todas las empresas y sucursales de EcoTrack, sin pertenecer a ninguna en particular.
          </p>

          {empresasSinAdmin.length > 0 && (
            <div style={{ marginBottom: '22px', padding: '16px 18px', borderRadius: '16px', backgroundColor: '#fffbeb', border: '3px solid #f59e0b' }}>
              <div style={{ fontWeight: 'bold', color: '#b45309', fontSize: '15px', marginBottom: '6px' }}>
                ⚠️ {empresasSinAdmin.length === 1 ? '1 empresa no tiene administrador' : `${empresasSinAdmin.length} empresas no tienen administrador`}
              </div>
              <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#92400e', lineHeight: '1.5' }}>
                Mientras no tengan uno, nadie aprueba a sus usuarios ni lleva su control. Asígnales un administrador (nuevo o uno de sus usuarios registrados) con un clic.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {empresasSinAdmin.map(emp => (
                  <button key={emp.id} onClick={() => abrirAsignarAdmin(emp)} style={{ background: '#f59e0b', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                    👤 Asignar admin a {emp.nombre_comercial}
                    {Number(emp.total_pendientes) > 0 ? ` (${emp.total_pendientes} pendiente${Number(emp.total_pendientes) === 1 ? '' : 's'})` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '28px' }}>
            <div style={estiloTarjetaStat(colors.primary)}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>EMPRESAS Y SUCURSALES</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: colors.organicosText }}>{empresasGlobal.length}</div>
            </div>
            <div style={estiloTarjetaStat(colors.aguaText)}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>USUARIOS APROBADOS</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: colors.aguaText }}>{totalesGlobal.usuarios}</div>
            </div>
            <div style={estiloTarjetaStat('#f59e0b')}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>SOLICITUDES PENDIENTES</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#b45309' }}>{totalesGlobal.pendientes}</div>
            </div>
            <div style={estiloTarjetaStat(empresasSinAdmin.length > 0 ? '#ef4444' : colors.primary)}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>SIN ADMINISTRADOR</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: empresasSinAdmin.length > 0 ? '#b91c1c' : colors.organicosText }}>{empresasSinAdmin.length}</div>
            </div>
            <div style={estiloTarjetaStat(colors.organicos)}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>REGISTROS DE CONSUMO</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: colors.organicosText }}>{totalesGlobal.registros}</div>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 'bold', color: '#374151', marginBottom: '10px', cursor: 'pointer' }}>
            <input type="checkbox" checked={filtroSinAdmin} onChange={(e) => setFiltroSinAdmin(e.target.checked)} />
            Mostrar solo empresas sin administrador
          </label>

          {cargandoGlobal ? (
            <p style={{ color: '#6b7280', fontWeight: 'bold' }}>Cargando panel global...</p>
          ) : (
            <div style={{ backgroundColor: '#fff', border: `3px solid ${colors.agua}`, borderRadius: '20px', padding: '18px', marginBottom: '28px', width: '100%', overflowX: 'auto', boxSizing: 'border-box' }}>
              <table style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', textAlign: 'center' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f3f4f6', color: '#1f2937', fontSize: '13px', borderBottom: '3px solid #d1d5db' }}>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Empresa</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Administrador(es)</th>
                    <th style={{ padding: '12px' }}>Usuarios</th>
                    <th style={{ padding: '12px' }}>Pendientes</th>
                    <th style={{ padding: '12px' }}>Registros</th>
                    <th style={{ padding: '12px' }}>Último registro</th>
                    <th style={{ padding: '12px' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {empresasVisibles.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: '20px', color: '#6b7280', fontWeight: 'bold' }}>{filtroSinAdmin ? 'Todas las empresas tienen administrador. 🎉' : 'No hay empresas registradas todavía.'}</td></tr>
                  ) : empresasVisibles.map(emp => {
                    const sinAdmin = empresaSinAdmin(emp);
                    const admins = Array.isArray(emp.admins) ? emp.admins : [];
                    return (
                      <tr key={emp.id} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: sinAdmin ? '#fffbeb' : 'transparent' }}>
                        <td style={{ padding: '12px', textAlign: 'left', fontWeight: 'bold', color: '#111827' }}>
                          {emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}
                          {emp.ciudad && <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 'normal' }}>{emp.ciudad}</div>}
                          {Number(emp.total_sucursales) > 0 && <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 'normal' }}>{emp.total_sucursales} sucursal(es)</div>}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'left', fontSize: '13px' }}>
                          {admins.length > 0 ? admins.map(a => (
                            <div key={a.id}>
                              <span style={{ fontWeight: 'bold', color: '#111827' }}>{a.nombre}</span>
                              <span style={{ color: '#6b7280' }}> · {a.correo}</span>
                            </div>
                          )) : sinAdmin
                            ? insignia('⚠️ Sin administrador', '#fef3c7', '#b45309')
                            : insignia('La administra la matriz', '#e0f2fe', '#0369a1')}
                        </td>
                        <td style={{ padding: '12px', fontWeight: 'bold', color: colors.aguaText }}>{emp.total_usuarios}</td>
                        <td style={{ padding: '12px', fontWeight: 'bold', color: Number(emp.total_pendientes) > 0 ? '#b45309' : '#9ca3af' }}>{emp.total_pendientes}</td>
                        <td style={{ padding: '12px', fontWeight: 'bold', color: colors.organicosText }}>{emp.total_registros}</td>
                        <td style={{ padding: '12px', fontSize: '13px', color: '#4b5563' }}>{emp.ultimo_registro ? formatearFecha(emp.ultimo_registro) : '—'}</td>
                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => abrirAsignarAdmin(emp)}
                              style={{ background: sinAdmin ? '#f59e0b' : colors.aguaText, color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
                            >
                              👤 {admins.length > 0 ? 'Agregar admin' : 'Asignar admin'}
                            </button>
                            <button
                              onClick={() => {
                                setCompanyData({ id: emp.id, nombreComercial: emp.nombre_comercial, rfc: emp.rfc, ciudad: emp.ciudad, camposHabilitados: emp.campos_habilitados || CAMPOS_DEFECTO });
                                setHasCompany(true);
                              }}
                              style={{ background: colors.primary, color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
                            >
                              Entrar
                            </button>
                            <button
                              onClick={() => eliminarEmpresaGlobal(emp)}
                              style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
                            >
                              🗑️ Eliminar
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
            {mostrarFormNuevaEmpresa ? (
              <div style={{ flex: '1 1 300px', padding: '20px', borderRadius: '16px', backgroundColor: '#f8fafc', border: '2px solid #e2e8f0', textAlign: 'left' }}>
                <h4 style={{ marginTop: 0, color: colors.organicosText }}>➕ Registrar nueva empresa o sucursal</h4>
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
                  <button disabled={creandoEmpresa} onClick={handleCrearEmpresa} style={{ flex: 1, padding: '14px', background: colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
                    {creandoEmpresa ? 'Creando...' : '✔️ Guardar'}
                  </button>
                  <button onClick={() => setMostrarFormNuevaEmpresa(false)} style={{ padding: '14px 18px', background: '#9ca3af', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>Cancelar</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setMostrarFormNuevaEmpresa(true)} style={{ flex: '1 1 300px', padding: '16px', background: '#fff', color: colors.primary, border: `3px dashed ${colors.primary}`, borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold' }}>
                ➕ Registrar nueva empresa o sucursal
              </button>
            )}

            {mostrarFormCrearAdmin ? (
              <div ref={formAdminRef} style={{ flex: '1 1 300px', padding: '20px', borderRadius: '16px', backgroundColor: '#f8fafc', border: '2px solid #e2e8f0', textAlign: 'left' }}>
                <h4 style={{ marginTop: 0, color: colors.aguaText }}>👤 Asignar administrador a una empresa</h4>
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
                  <div style={{ marginBottom: '16px', padding: '12px', borderRadius: '12px', backgroundColor: '#ecfdf5', border: '2px solid #a7f3d0' }}>
                    <div style={{ fontWeight: 'bold', fontSize: '13px', color: colors.organicosText, marginBottom: '8px' }}>
                      Promover a un usuario que ya se registró en esta empresa:
                    </div>
                    {candidatosAdmin.map(u => (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '6px 0', borderBottom: '1px solid #d1fae5' }}>
                        <div style={{ fontSize: '12px' }}>
                          <strong>{u.nombre}</strong> · {u.correo}
                          {u.estado_acceso !== 'aprobado' && <span style={{ color: '#b45309' }}> ({u.estado_acceso})</span>}
                        </div>
                        <button onClick={() => promoverCandidato(u)} style={{ background: colors.primary, color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>⬆️ Hacer admin</button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ fontWeight: 'bold', fontSize: '13px', color: colors.aguaText, marginBottom: '8px' }}>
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
                  <button disabled={creandoAdmin} onClick={handleCrearAdmin} style={{ flex: 1, padding: '14px', background: colors.aguaText, color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
                    {creandoAdmin ? 'Creando...' : '✔️ Crear administrador'}
                  </button>
                  <button onClick={() => { setMostrarFormCrearAdmin(false); setCandidatosAdmin([]); }} style={{ padding: '14px 18px', background: '#9ca3af', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>Cancelar</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setMostrarFormCrearAdmin(true)} style={{ flex: '1 1 300px', padding: '16px', background: '#fff', color: colors.aguaText, border: `3px dashed ${colors.aguaText}`, borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold' }}>
                👤 Asignar administrador a una empresa
              </button>
            )}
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
      <div style={{ minHeight: '100vh', width: '100vw', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', boxSizing: 'border-box', backgroundColor: '#ecfdf5', background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)' }}>
        {renderEcoAlerta()}
        <div style={{ ...cardStyle, width: '100%', maxWidth: '480px', boxSizing: 'border-box', textAlign: 'center', padding: '40px 25px', border: `3px solid ${colors.primary}` }}>
          <h2 style={{ color: colors.organicosText, fontWeight: 'bold', fontSize: '28px', marginBottom: '15px' }}>Bienvenido al Panel, {userData.nombre}</h2>
          <div style={{ marginBottom: '25px', fontWeight: 'bold', color: userRol === 'admin' ? '#ef4444' : colors.aguaText, fontSize: '16px', backgroundColor: userRol === 'admin' ? '#fee2e2' : '#e0f2fe', padding: '10px', borderRadius: '10px', display: 'inline-block' }}>
            Nivel de Acceso Asignado: {userRol.toUpperCase()}
          </div>
          <p style={{ color: '#4b5563', fontSize: '15px', lineHeight: '1.6', marginBottom: '30px' }}>Selecciona tu empresa o sucursal correspondiente para comenzar a gestionar los datos de consumo.</p>

          {cargandoEmpresas ? (
            <p style={{ color: '#6b7280', fontWeight: 'bold' }}>Cargando empresas...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              {empresasDisponibles.length === 0 ? (
                <p style={{ color: '#6b7280', fontWeight: 'bold', fontSize: '14px' }}>No hay empresas asignadas a tu cuenta todavía.</p>
              ) : (
                empresasDisponibles.map((empresa) => (
                  <button
                    key={empresa.id}
                    onClick={() => {
                      setCompanyData({ id: empresa.id, nombreComercial: empresa.nombre_comercial, rfc: empresa.rfc, ciudad: empresa.ciudad, camposHabilitados: empresa.campos_habilitados || CAMPOS_DEFECTO });
                      setHasCompany(true);
                    }}
                    style={{ padding: '18px', background: colors.primary, color: '#fff', border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold', width: '100%', fontSize: '17px', boxShadow: '0 5px 10px rgba(0,0,0,0.1)' }}
                  >
                    🏢 {empresa.empresa_padre_id ? `Sucursal: ${empresa.nombre_comercial}` : `Ingresar a ${empresa.nombre_comercial}`}
                  </button>
                ))
              )}
            </div>
          )}

          {mostrarFormNuevaEmpresa ? (
            <div style={{ marginTop: '10px', padding: '20px', borderRadius: '16px', backgroundColor: '#f8fafc', border: '2px solid #e2e8f0', textAlign: 'left' }}>
              <label style={{ fontWeight: 'bold', color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>Nombre de la sucursal *</label>
              <input type="text" placeholder="Ej. Sucursal Centro" style={{ ...loginInputStyle, marginBottom: '12px' }}
                value={nuevaEmpresa.nombreComercial}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, nombreComercial: e.target.value })} />

              <label style={{ fontWeight: 'bold', color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>RFC (opcional)</label>
              <input type="text" placeholder="RFC" style={{ ...loginInputStyle, marginBottom: '12px' }}
                value={nuevaEmpresa.rfc}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, rfc: e.target.value })} />

              <label style={{ fontWeight: 'bold', color: colors.aguaText, fontSize: '13px', marginBottom: '6px', display: 'block' }}>Ciudad (opcional)</label>
              <input type="text" placeholder="Ciudad" style={{ ...loginInputStyle, marginBottom: '18px' }}
                value={nuevaEmpresa.ciudad}
                onChange={(e) => setNuevaEmpresa({ ...nuevaEmpresa, ciudad: e.target.value })} />

              <div style={{ display: 'flex', gap: '10px' }}>
                <button disabled={creandoEmpresa} onClick={handleCrearEmpresa} style={{ flex: 1, padding: '14px', background: creandoEmpresa ? '#9ca3af' : colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: creandoEmpresa ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '14px' }}>
                  {creandoEmpresa ? 'Creando...' : '✔️ Guardar Sucursal'}
                </button>
                <button onClick={() => setMostrarFormNuevaEmpresa(false)} style={{ padding: '14px 18px', background: '#9ca3af', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}>Cancelar</button>
              </div>
            </div>
          ) : (
            userRol === 'admin' && (
              <button onClick={() => setMostrarFormNuevaEmpresa(true)} style={{ padding: '16px', background: '#fff', color: colors.primary, border: `3px dashed ${colors.primary}`, borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold', width: '100%', fontSize: '15px' }}>
                ➕ Agregar nueva sucursal
              </button>
            )
          )}

          <div style={{ marginTop: '20px' }}>
            <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', textDecoration: 'underline', fontSize: '14px' }}>Cerrar sesión</button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VISTA 3: DASHBOARD PRINCIPAL
  // ==========================================
  const estiloSelectorReporte = { padding: '13px', borderRadius: '10px', border: `3px solid ${colors.primary}`, backgroundColor: '#fff', color: colors.organicosText, fontWeight: 'bold', outline: 'none', fontSize: '14px', cursor: 'pointer' };

  const CAMPOS_FORMULARIO = [
    { key: 'luz', label: '⚡ Luz (kWh)', value: luz.actual, setter: (val) => setLuz({ actual: val }), color: colors.luz, colorText: colors.luzText },
    { key: 'agua', label: '💧 Agua (m³)', value: agua.actual, setter: (val) => setAgua({ actual: val }), color: colors.agua, colorText: colors.aguaText },
    { key: 'organicos', label: '♻️ Orgánicos (kg)', value: residuos.organicos, setter: (val) => setResiduos({ ...residuos, organicos: val }), color: colors.organicos, colorText: colors.organicosText },
    { key: 'inorganicos', label: '🗑️ Inorgánicos (kg)', value: residuos.inorganicos, setter: (val) => setResiduos({ ...residuos, inorganicos: val }), color: colors.inorganicos, colorText: colors.inorganicosText },
    { key: 'otros', label: '⚠️ Otros (kg)', value: residuos.otros, setter: (val) => setResiduos({ ...residuos, otros: val }), color: colors.otros, colorText: colors.otrosText },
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

  const estiloStatMini = (color) => ({
    flex: '1 1 140px', backgroundColor: '#fff', borderRadius: '14px', padding: '12px 16px', border: `2px solid ${color}`
  });

  return (
    <div style={{ width: '100vw', minHeight: '100vh', backgroundColor: '#f3f4f6', display: 'flex', flexDirection: 'column', fontFamily: 'sans-serif', color: '#1f2937', overflowX: 'hidden' }}>

      <style>{`
        .header-box { display: flex; justify-content: space-between; align-items: center; padding: 15px 50px; background-color: #fff; border-bottom: 5px solid ${colors.primary}; }
        .data-inputs-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 15px; align-items: flex-end; width: 100%; }
        @media (max-width: 950px) {
          .header-box { flex-direction: column; gap: 15px; text-align: center; padding: 15px 20px; }
          .header-box > div { justify-content: center; text-align: center !important; }
          .data-inputs-row { grid-template-columns: repeat(3, 1fr); }
        }
        @media (max-width: 600px) {
          .data-inputs-row { grid-template-columns: 1fr; }
          .main-dashboard { padding: 15px 12px !important; }
        }
      `}</style>

      {renderEcoAlerta()}

      <header className="header-box" style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.05)', zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <img src={dashboardHeaderLogoUrl} alt="Logo Horizontal EcoTrack" style={{ height: '75px', objectFit: 'contain' }} />
          <h1 style={{ color: colors.organicosText, margin: 0, fontWeight: 'bold', fontSize: '28px' }}>Plataforma EcoTrack</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '25px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div>
            <div style={{ fontWeight: 'bold', color: '#111827', fontSize: '16px' }}>{userData.nombre}</div>
            <div style={{ fontSize: '13px', color: colors.primary, fontWeight: 'bold' }}>📍 {companyData.nombreComercial} (Panel de Control)</div>
          </div>
          {userRol === 'superadmin' && (
            <button onClick={() => { setHasCompany(false); reiniciarPanelesGestion(); }} style={{ background: '#334155', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}>⬅ Panel Global</button>
          )}
          {userRol === 'admin' && (
            <button onClick={handleCambiarEmpresa} style={{ background: colors.aguaText, color: '#fff', border: 'none', padding: '12px 20px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 3px 5px rgba(3, 105, 161, 0.3)' }}>🔄 Cambiar Sucursal</button>
          )}
          <button onClick={handleLogout} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 3px 5px rgba(239, 68, 68, 0.3)' }}>Cerrar Sesión</button>
        </div>
      </header>

      <main className="main-dashboard" style={{ padding: '20px 40px', flex: 1, boxSizing: 'border-box' }}>

        <div className="header-box" style={{ ...cardStyle, marginBottom: '35px', borderBottom: 'none', borderLeft: `8px solid ${colors.primary}` }}>
          <div>
            <h2 style={{ color: colors.organicosText, marginTop: 0, fontWeight: 'bold', fontSize: '26px' }}>📊 Dashboard de Gestión Ambiental</h2>
            <p style={{ color: '#4b5563', margin: 0, fontSize: '16px', lineHeight: '1.5' }}>Supervisa y administra el impacto ecológico con estadísticas en tiempo real.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '10px' }}>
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
                <span style={{ fontWeight: 'bold', color: '#6b7280' }}>a</span>
                <input type="date" value={rangoHasta} max={fechaTexto()} onChange={(e) => setRangoHasta(e.target.value)} style={estiloSelectorReporte} />
              </>
            )}
            <button onClick={generarReportePDF} style={{ padding: '14px 24px', background: '#0f766e', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 4px 6px rgba(0,0,0,0.15)', fontSize: '14px' }}>
              🖨️ Descargar Reporte PDF
            </button>
            <button onClick={generarReporteCSV} style={{ padding: '14px 24px', background: '#0369a1', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 4px 6px rgba(0,0,0,0.15)', fontSize: '14px' }}>
              📄 Descargar CSV
            </button>
            <button onClick={generarReporteExcel} style={{ padding: '14px 24px', background: '#15803d', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 4px 6px rgba(0,0,0,0.15)', fontSize: '14px' }}>
              📊 Descargar Excel
            </button>
          </div>
        </div>

        {esAdministrador && (
          <>
            {/* RESUMEN DE LA EMPRESA Y SUS SUCURSALES */}
            <div style={{ ...cardStyle, backgroundColor: '#fff', border: `2px solid ${colors.primary}`, marginBottom: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                <h3 style={{ margin: 0, color: colors.organicosText, fontWeight: 'bold', fontSize: '18px' }}>🏢 Control de la empresa y sus sucursales</h3>
                <button onClick={cargarResumen} style={{ background: '#fff', color: colors.primary, border: `2px solid ${colors.primary}`, padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>🔄 Actualizar</button>
              </div>

              {empresasResumenSinAdmin.length > 0 && esSuperAdmin && (
                <div style={{ marginBottom: '14px', padding: '12px 14px', borderRadius: '12px', backgroundColor: '#fffbeb', border: '2px solid #f59e0b', fontSize: '13px', color: '#92400e', lineHeight: '1.5' }}>
                  ⚠️ <strong>{empresasResumenSinAdmin.map(e => e.nombre_comercial).join(', ')}</strong> {empresasResumenSinAdmin.length === 1 ? 'no tiene' : 'no tienen'} administrador.
                  Abajo, en "Usuarios de esta empresa", usa <strong>Hacer admin</strong> con alguien ya registrado, o crea una cuenta de administrador nueva desde el Panel Global.
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div style={estiloStatMini(colors.aguaText)}>
                  <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6b7280' }}>USUARIOS APROBADOS</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: colors.aguaText }}>{totalesResumen.usuarios}</div>
                </div>
                <div style={estiloStatMini('#f59e0b')}>
                  <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6b7280' }}>SOLICITUDES PENDIENTES</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b45309' }}>{totalesResumen.pendientes}</div>
                </div>
                <div style={estiloStatMini('#6b7280')}>
                  <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6b7280' }}>ADMINISTRADORES</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#374151' }}>{totalesResumen.admins}</div>
                </div>
                <div style={estiloStatMini(colors.organicos)}>
                  <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6b7280' }}>SUCURSALES / REGISTROS</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: colors.organicosText }}>
                    {Math.max(0, resumenEmpresa.length - 1)} / {totalesResumen.registros}
                  </div>
                </div>
              </div>

              {cargandoResumen && resumenEmpresa.length === 0 ? (
                <p style={{ color: '#6b7280', fontWeight: 'bold' }}>Cargando resumen...</p>
              ) : (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={{ width: '100%', minWidth: '640px', borderCollapse: 'collapse', textAlign: 'center', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f3f4f6', color: '#1f2937', borderBottom: '2px solid #d1d5db' }}>
                        <th style={{ padding: '8px', textAlign: 'left' }}>Empresa / Sucursal</th>
                        <th style={{ padding: '8px', textAlign: 'left' }}>Administrador(es)</th>
                        <th style={{ padding: '8px' }}>Usuarios</th>
                        <th style={{ padding: '8px' }}>Pendientes</th>
                        <th style={{ padding: '8px' }}>Registros</th>
                        <th style={{ padding: '8px' }}>Último registro</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumenEmpresa.length === 0 ? (
                        <tr><td colSpan={6} style={{ padding: '12px', color: '#6b7280' }}>Sin datos todavía.</td></tr>
                      ) : resumenEmpresa.map(e => {
                        const admins = Array.isArray(e.admins) ? e.admins : [];
                        return (
                          <tr key={e.id} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: Number(e.id) === Number(companyData.id) ? '#f0fdf4' : 'transparent' }}>
                            <td style={{ padding: '8px', textAlign: 'left', fontWeight: 'bold' }}>
                              {e.empresa_padre_id ? `↳ ${e.nombre_comercial}` : e.nombre_comercial}
                              {Number(e.id) === Number(companyData.id) && <span style={{ color: colors.primary, fontWeight: 'normal' }}> (estás aquí)</span>}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'left' }}>
                              {admins.length > 0 ? admins.map(a => a.nombre).join(', ') : (empresaSinAdmin(e) ? <span style={{ color: '#b45309', fontWeight: 'bold' }}>⚠️ Sin administrador</span> : <span style={{ color: '#6b7280' }}>La administra la matriz</span>)}
                            </td>
                            <td style={{ padding: '8px', fontWeight: 'bold', color: colors.aguaText }}>{e.total_usuarios}</td>
                            <td style={{ padding: '8px', fontWeight: 'bold', color: Number(e.total_pendientes) > 0 ? '#b45309' : '#9ca3af' }}>{e.total_pendientes}</td>
                            <td style={{ padding: '8px', fontWeight: 'bold', color: colors.organicosText }}>{e.total_registros}</td>
                            <td style={{ padding: '8px', color: '#4b5563' }}>{e.ultimo_registro ? formatearFecha(e.ultimo_registro) : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '30px', marginBottom: '35px' }}>
              {/* USUARIOS DE LA EMPRESA */}
              <div style={{ ...cardStyle, flex: '2 1 520px', backgroundColor: '#fff', border: `2px solid ${colors.aguaText}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <h3 style={{ margin: 0, color: colors.aguaText, fontWeight: 'bold', fontSize: '18px' }}>👥 Usuarios de esta empresa</h3>
                  <button
                    onClick={() => {
                      const nuevoEstado = !mostrarUsuarios;
                      setMostrarUsuarios(nuevoEstado);
                      if (nuevoEstado) cargarUsuariosEmpresa();
                    }}
                    style={{ background: colors.aguaText, color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
                  >
                    {mostrarUsuarios ? 'Ocultar' : 'Ver'}
                  </button>
                </div>

                {mostrarUsuarios && (
                  <div style={{ marginTop: '16px', width: '100%' }}>
                    {mostrarFormUsuario ? (
                      <div style={{ marginBottom: '16px', padding: '16px', borderRadius: '14px', backgroundColor: '#f8fafc', border: '2px solid #e2e8f0', textAlign: 'left' }}>
                        <h4 style={{ marginTop: 0, color: colors.aguaText, fontSize: '15px' }}>➕ Agregar una cuenta (queda aprobada de inmediato)</h4>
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
                          <button disabled={creandoUsuario} onClick={crearUsuarioDirecto} style={{ padding: '12px 20px', background: creandoUsuario ? '#9ca3af' : colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                            {creandoUsuario ? 'Creando...' : '✔️ Crear cuenta'}
                          </button>
                          <button onClick={() => setMostrarFormUsuario(false)} style={{ padding: '12px 18px', background: '#9ca3af', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => setMostrarFormUsuario(true)} style={{ marginBottom: '16px', padding: '10px 16px', background: '#fff', color: colors.primary, border: `2px dashed ${colors.primary}`, borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                        ➕ Agregar usuario
                      </button>
                    )}

                    {cargandoUsuarios ? (
                      <p style={{ color: '#6b7280', fontWeight: 'bold' }}>Cargando...</p>
                    ) : (
                      <div style={{ width: '100%', overflowX: 'auto' }}>
                        <p style={{ fontWeight: 'bold', color: '#111827', marginBottom: '10px', fontSize: '13px' }}>
                          Total: {usuariosEmpresa.length} cuenta(s) aprobada(s) ({usuariosEmpresa.filter(u => u.rol === 'admin').length} administrador(es)).
                        </p>
                        <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse', textAlign: 'center', fontSize: '13px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f3f4f6', color: '#1f2937', borderBottom: '2px solid #d1d5db' }}>
                              <th style={{ padding: '8px', textAlign: 'left' }}>Nombre</th>
                              <th style={{ padding: '8px', textAlign: 'left' }}>Correo</th>
                              <th style={{ padding: '8px' }}>Rol</th>
                              <th style={{ padding: '8px' }}>Sucursal</th>
                              <th style={{ padding: '8px' }}>Registrado</th>
                              <th style={{ padding: '8px' }}>Acciones</th>
                            </tr>
                          </thead>
                          <tbody>
                            {usuariosEmpresa.length === 0 ? (
                              <tr><td colSpan={6} style={{ padding: '12px', color: '#6b7280' }}>Aún no hay cuentas aprobadas en esta empresa.</td></tr>
                            ) : usuariosEmpresa.map(u => {
                              const esYo = Number(u.id) === Number(userData.id);
                              const esAdminFila = u.rol === 'admin';
                              const puedeActuar = !esYo && (esSuperAdmin || !esAdminFila);
                              const estiloBtn = (fondo) => ({ background: fondo, color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' });
                              return (
                                <tr key={u.id} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: esAdminFila ? '#fefce8' : 'transparent' }}>
                                  <td style={{ padding: '8px', textAlign: 'left', fontWeight: 'bold' }}>{u.nombre}{esYo && <span style={{ color: colors.primary, fontWeight: 'normal' }}> (tú)</span>}</td>
                                  <td style={{ padding: '8px', textAlign: 'left' }}>{u.correo}</td>
                                  <td style={{ padding: '8px' }}>
                                    <span style={{ padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 'bold', backgroundColor: esAdminFila ? '#fde68a' : '#e0f2fe', color: esAdminFila ? '#92400e' : colors.aguaText }}>
                                      {esAdminFila ? 'ADMIN' : 'USUARIO'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '8px' }}>
                                    {puedeActuar && opcionesSucursal.length > 1 ? (
                                      <select value={u.empresa_id} onChange={(e) => moverUsuario(u, e.target.value)} style={{ padding: '6px', borderRadius: '8px', border: '2px solid #bae6fd', fontSize: '12px', fontWeight: 'bold', color: colors.aguaText, cursor: 'pointer' }}>
                                        {opcionesSucursal.map(emp => (
                                          <option key={emp.id} value={emp.id}>{emp.empresa_padre_id ? `↳ ${emp.nombre_comercial}` : emp.nombre_comercial}</option>
                                        ))}
                                      </select>
                                    ) : (u.nombre_comercial || '—')}
                                  </td>
                                  <td style={{ padding: '8px' }}>{u.fecha_creacion ? formatearFecha(u.fecha_creacion) : '—'}</td>
                                  <td style={{ padding: '8px' }}>
                                    {!puedeActuar ? (
                                      <span style={{ color: '#9ca3af', fontSize: '12px' }}>{esYo ? '—' : 'Solo el super admin'}</span>
                                    ) : (
                                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                        {esAdminFila ? (
                                          <button onClick={() => { if (window.confirm(`¿Quitar el rol de administrador a ${u.nombre}?`)) cambiarRolUsuario(u.id, 'user'); }} style={estiloBtn('#b45309')}>⬇️ Quitar admin</button>
                                        ) : (
                                          <button onClick={() => cambiarRolUsuario(u.id, 'admin')} style={estiloBtn(colors.aguaText)}>⬆️ Hacer admin</button>
                                        )}
                                        <button onClick={() => restablecerPassword(u)} style={estiloBtn('#6366f1')}>🔑 Contraseña</button>
                                        {!esAdminFila && (
                                          <button onClick={() => { if (window.confirm(`¿Quitar el acceso a ${u.nombre}? Podrá ver que fue rechazado al iniciar sesión.`)) resolverSolicitud(u.id, 'rechazado'); }} style={estiloBtn('#f97316')}>🚫 Quitar acceso</button>
                                        )}
                                        <button onClick={() => eliminarUsuario(u)} style={estiloBtn('#ef4444')}>🗑️ Eliminar</button>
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
              <div style={{ ...cardStyle, flex: '1 1 320px', backgroundColor: '#fff', border: `2px solid #f59e0b` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <h3 style={{ margin: 0, color: '#b45309', fontWeight: 'bold', fontSize: '18px' }}>
                    📥 Solicitudes pendientes{totalesResumen.pendientes > 0 ? ` (${totalesResumen.pendientes})` : ''}
                  </h3>
                  <button
                    onClick={() => {
                      const nuevoEstado = !mostrarPendientes;
                      setMostrarPendientes(nuevoEstado);
                      if (nuevoEstado) cargarPendientes();
                    }}
                    style={{ background: '#f59e0b', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
                  >
                    {mostrarPendientes ? 'Ocultar' : 'Ver'}
                  </button>
                </div>

                {mostrarPendientes && (
                  <div style={{ marginTop: '16px' }}>
                    {cargandoPendientes ? (
                      <p style={{ color: '#6b7280', fontWeight: 'bold' }}>Cargando...</p>
                    ) : usuariosPendientes.length === 0 ? (
                      <p style={{ color: '#6b7280', fontSize: '13px' }}>No hay solicitudes pendientes.</p>
                    ) : (
                      usuariosPendientes.map(u => (
                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 0', borderBottom: '1px solid #e5e7eb' }}>
                          <div>
                            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{u.nombre}</div>
                            <div style={{ fontSize: '12px', color: '#6b7280' }}>{u.correo} — {u.nombre_comercial}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button onClick={() => resolverSolicitud(u.id, 'aprobado')} style={{ background: colors.primary, color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>✔️ Aprobar</button>
                            <button onClick={() => resolverSolicitud(u.id, 'rechazado')} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>✖ Rechazar</button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* CONFIGURACIÓN */}
              <div style={{ ...cardStyle, flex: '1 1 320px', backgroundColor: '#fff', border: `2px solid #6b7280` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <h3 style={{ margin: 0, color: '#374151', fontWeight: 'bold', fontSize: '18px' }}>⚙️ Configuración de la empresa</h3>
                  <button onClick={abrirConfigEmpresa} style={{ background: '#374151', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                    {mostrarConfigEmpresa ? 'Ocultar' : 'Editar'}
                  </button>
                </div>

                {mostrarConfigEmpresa && (
                  <div style={{ marginTop: '16px', textAlign: 'left' }}>
                    <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>Nombre comercial</label>
                    <input type="text" style={{ ...loginInputStyle, marginBottom: '10px', marginTop: '4px' }}
                      value={datosEdicionEmpresa.nombreComercial}
                      onChange={(e) => setDatosEdicionEmpresa({ ...datosEdicionEmpresa, nombreComercial: e.target.value })} />
                    <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280' }}>Ciudad</label>
                    <input type="text" style={{ ...loginInputStyle, marginBottom: '14px', marginTop: '4px' }}
                      value={datosEdicionEmpresa.ciudad}
                      onChange={(e) => setDatosEdicionEmpresa({ ...datosEdicionEmpresa, ciudad: e.target.value })} />

                    <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#6b7280', display: 'block', marginBottom: '6px' }}>¿Qué tipos de consumo captura esta empresa?</label>
                    {[
                      { key: 'luz', label: '⚡ Luz' },
                      { key: 'agua', label: '💧 Agua' },
                      { key: 'organicos', label: '♻️ Residuos orgánicos' },
                      { key: 'inorganicos', label: '🗑️ Residuos inorgánicos' },
                      { key: 'otros', label: '⚠️ Otros residuos' },
                    ].map(c => (
                      <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', marginBottom: '6px', cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!camposEdicion[c.key]}
                          onChange={(e) => setCamposEdicion({ ...camposEdicion, [c.key]: e.target.checked })} />
                        {c.label}
                      </label>
                    ))}

                    <button disabled={guardandoConfig} onClick={guardarConfigEmpresa} style={{ marginTop: '12px', width: '100%', padding: '12px', background: guardandoConfig ? '#9ca3af' : colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
                      {guardandoConfig ? 'Guardando...' : '✔️ Guardar cambios'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* CAPTURA: solo administradores. El usuario normal solo visualiza. */}
        {esAdministrador ? (
          <div style={{ ...cardStyle, marginBottom: '35px', backgroundColor: '#fff', border: '1px solid #e5e7eb' }}>
            <h3 style={{ marginTop: 0, color: '#111827', fontWeight: 'bold', fontSize: '20px', marginBottom: '20px' }}>⚡ Captura de Nuevos Consumos</h3>

            {CAMPOS_FORMULARIO.length === 0 ? (
              <p style={{ color: '#6b7280', fontWeight: 'bold' }}>El administrador desactivó todos los tipos de consumo para esta empresa.</p>
            ) : (
              <div className="data-inputs-row">
                {CAMPOS_FORMULARIO.map((item) => (
                  <div key={item.key}>
                    <label style={{ fontWeight: 'bold', color: item.colorText, fontSize: '14px', marginBottom: '8px', display: 'block' }}>{item.label}</label>
                    <input type="number" value={item.value} onChange={(e) => item.setter(e.target.value)}
                      style={{ ...baseInputStyle, width: '100%', borderColor: item.color, borderSize: '3px', fontSize: '15px', padding: '12px' }}
                      placeholder="0.00" />
                  </div>
                ))}

                <div>
                  <button onClick={async () => {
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
                  }} style={{ width: '100%', padding: '14px 20px', background: colors.primary, color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>GUARDAR DATOS</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ marginBottom: '25px', padding: '14px 18px', borderRadius: '14px', backgroundColor: '#e0f2fe', border: '2px solid #bae6fd', color: colors.aguaText, fontWeight: 'bold', fontSize: '14px' }}>
            👁️ Estás en modo de solo lectura: puedes consultar las gráficas, el historial y descargar reportes. La captura y edición de datos las realiza el administrador de tu empresa.
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '30px', marginBottom: '35px' }}>
          {camposHabilitados.luz && <GraficaLuz datos={registros} />}
          {camposHabilitados.agua && <GraficaAgua datos={registros} />}
          <GraficaResiduos registros={registros} periodo={periodo} camposHabilitados={camposHabilitados} />
        </div>

        <div style={{ ...cardStyle, backgroundColor: '#fff', border: `3px solid ${colors.agua}`, padding: '20px' }}>
          <h3 style={{ marginTop: 0, color: '#111827', fontWeight: 'bold', fontSize: '20px', borderBottom: '3px solid #e5e7eb', paddingBottom: '15px', marginBottom: '20px' }}>📅 Historial de Registros</h3>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '800px', borderCollapse: 'collapse', textAlign: 'center' }}>
              <thead>
                <tr style={{ backgroundColor: '#f3f4f6', color: '#1f2937', fontSize: '14px', borderBottom: '3px solid #d1d5db' }}>
                  <th style={{ padding: '15px', fontWeight: 'bold' }}>Fecha</th>
                  {camposHabilitados.luz && <th style={{ padding: '15px', fontWeight: 'bold', color: colors.luzText }}>Luz (kWh)</th>}
                  {camposHabilitados.agua && <th style={{ padding: '15px', fontWeight: 'bold', color: colors.aguaText }}>Agua (m³)</th>}
                  {camposHabilitados.organicos && <th style={{ padding: '15px', fontWeight: 'bold', color: colors.organicosText }}>Orgánicos (kg)</th>}
                  {camposHabilitados.inorganicos && <th style={{ padding: '15px', fontWeight: 'bold', color: colors.inorganicosText }}>Inorgánicos (kg)</th>}
                  {camposHabilitados.otros && <th style={{ padding: '15px', fontWeight: 'bold', color: colors.otrosText }}>Otros (kg)</th>}
                  {esAdministrador && <th style={{ padding: '15px', fontWeight: 'bold' }}>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {registros.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: '30px', color: '#6b7280', fontSize: '16px', fontWeight: 'bold' }}>No hay registros disponibles en la base de datos.</td></tr>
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
                      <tr key={idRegistro} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: isEditing ? '#f0f9ff' : 'transparent', transition: 'background-color 0.2s' }}>
                        <td style={{ padding: '15px', fontSize: '14px', color: '#4b5563', fontWeight: 'bold' }}>{formatearFecha(row.fecha_registro)}</td>

                        {celdas.map(cell => (
                          <td key={cell.key} style={{ padding: '15px', fontWeight: 'bold', color: cell.color, fontSize: '15px' }}>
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
                          <td style={{ padding: '15px', display: 'flex', gap: '10px', justifyContent: 'center', alignItems: 'center' }}>
                            {isEditing ? (
                              <>
                                <button onClick={async () => {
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
                                }} style={{ background: colors.primary, color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>✔️ Guardar</button>
                                <button onClick={() => setEditingRowId(null)} style={{ background: '#9ca3af', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>❌ Cancelar</button>
                              </>
                            ) : (
                              <>
                                <button onClick={() => {
                                  setEditingRowId(idRegistro);
                                  setEditRowData({ luz: row.luz, agua: row.agua, organicos: row.organicos, inorganicos: row.inorganicos, otros: row.otros });
                                }} style={{ background: colors.agua, color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>✏️ Editar</button>

                                <button onClick={async () => {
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
                                }} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>🗑️ Eliminar</button>
                              </>
                            )}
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

      <footer style={{ textAlign: 'center', padding: '20px', color: '#6b7280', fontSize: '14px', borderTop: '1px solid #e5e7eb', backgroundColor: '#fff' }}>
        © 2026 Plataforma EcoTrack. Todos los derechos reservados.
      </footer>
    </div>
  );
}

export default App;