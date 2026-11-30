import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Icon from '../../../components/Icon';
import { Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import { exportarSeguimiento, getSeguimiento } from '../../../api/endpoints/boletas';
import { useAuth } from '../../../context/AuthContext';
import { useEmpresas } from '../../../context/EmpresaContext';
import { fechaHora, nombreEmpresa, nombrePersona } from '../../../lib/format';

/** Estado de la boleta del trabajador en el período (SP_RRHH_BOLETAS_SEGUIMIENTO). */
const ESTADOS = {
  SIN_VER: { texto: 'Sin abrir', badge: 'badge-neutro' },
  VISTA: { texto: 'Falta conformidad', badge: 'badge-info' },
  OBSERVADA: { texto: 'Observada', badge: 'badge-aviso' },
  CONFORME: { texto: 'Conforme', badge: 'badge-ok' },
};

const FILTROS = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'OBSERVADA', texto: 'Observadas', conteo: 'observada' },
  { valor: 'SIN_VER', texto: 'Sin abrir', conteo: 'sin_ver' },
  { valor: 'VISTA', texto: 'Falta conformidad', conteo: 'vista' },
  { valor: 'CONFORME', texto: 'Conformes', conteo: 'conforme' },
];

/** Mes anterior al actual en formato 'AAAA-MM' (la última planilla cerrada). */
function mesAnterior() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const pct = (n, t) => (t ? `${Math.round((n * 100) / t)}% del personal con boleta` : '');

/**
 * Seguimiento de la conformidad de boletas por período: todo el personal con planilla
 * en el mes y en qué quedó su boleta en la intranet (sin abrir, recibida sin
 * conformidad, observada o conforme). Las observaciones las escribe el trabajador.
 */
export default function SeguimientoTab({ onAviso }) {
  const { puede } = useAuth();
  const { seleccionadas } = useEmpresas();
  const [periodo, setPeriodo] = useState(mesAnterior);
  const [estado, setEstado] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [abierta, setAbierta] = useState(null);
  const [exportando, setExportando] = useState(false);

  const filtros = { periodo, ...(estado && { estado }), ...(q && { q }) };
  const lista = useQuery({
    queryKey: ['boletas', 'seguimiento', seleccionadas, filtros, page],
    queryFn: () => getSeguimiento(seleccionadas, { ...filtros, page, per_page: 25 }),
    placeholderData: (previo) => previo,
    enabled: Boolean(periodo),
  });
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};
  const cargando = lista.isPending;

  async function exportar() {
    setExportando(true);
    try {
      await exportarSeguimiento(seleccionadas, filtros);
    } catch (e) {
      onAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo exportar.') });
    } finally {
      setExportando(false);
    }
  }

  const filtrar = (v) => { setEstado(v); setPage(1); };

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-3 px-5 py-4" aria-label="Período">
        <label className="flex flex-col gap-1.5">
          <span className="label">Período de la boleta</span>
          <input className="field" type="month" value={periodo} onChange={(e) => { if (e.target.value) { setPeriodo(e.target.value); setPage(1); } }} />
        </label>
        <form className="flex flex-[2_1_260px] items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <label className="flex flex-1 flex-col gap-1.5"><span className="label">Trabajador</span>
            <input className="field" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, DNI o código" /></label>
          <button type="submit" className="btn">Buscar</button>
        </form>
        {puede('boletas_vis.exportar') && (
          <button type="button" className="btn" onClick={exportar} disabled={exportando}>
            <Icon name="abajo" size={16} /> {exportando ? 'Exportando…' : 'Exportar Excel'}
          </button>
        )}
      </section>

      <section aria-label="Indicadores" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        <Indicador titulo="Con boleta" valor={c.todos ?? 0} detalle="Personal con planilla en el mes" cargando={cargando}
          onClick={() => filtrar('')} activo={estado === ''} />
        <Indicador titulo="Conformes" valor={c.conforme ?? 0} detalle={pct(c.conforme ?? 0, c.todos)} color="text-ok" cargando={cargando}
          onClick={() => filtrar('CONFORME')} activo={estado === 'CONFORME'} />
        <Indicador titulo="Observadas" valor={c.observada ?? 0} detalle="Requieren respuesta de RR.HH." color="text-aviso" cargando={cargando}
          onClick={() => filtrar('OBSERVADA')} activo={estado === 'OBSERVADA'} />
        <Indicador titulo="Falta conformidad" valor={c.vista ?? 0} detalle="La abrieron pero no respondieron" color="text-info" cargando={cargando}
          onClick={() => filtrar('VISTA')} activo={estado === 'VISTA'} />
        <Indicador titulo="Sin abrir" valor={c.sin_ver ?? 0} detalle={pct(c.sin_ver ?? 0, c.todos)} color="text-gris" cargando={cargando}
          onClick={() => filtrar('SIN_VER')} activo={estado === 'SIN_VER'} />
      </section>

      <section className="glass min-w-0 py-2" aria-label="Personal">
        <div className="overflow-x-auto px-5 pt-3 pb-3">
          <Segmentado etiqueta="Estado" valor={estado} onCambio={filtrar} opciones={FILTROS.map((f) => ({ ...f, total: c[f.conteo] }))} />
        </div>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="tbl min-w-[820px]">
            <thead>
              <tr>
                <th scope="col" className="pl-5!">Trabajador</th><th scope="col">Empresa</th><th scope="col">Estado</th>
                <th scope="col">Recibida</th><th scope="col" className="pr-5!">Conformidad / observación</th>
              </tr>
            </thead>
            <tbody>
              {cargando && [0, 1, 2].map((i) => <tr key={i}><td colSpan={5} className="px-5!"><span className="skeleton block h-6 w-full" /></td></tr>)}
              {!cargando && filas.map((v) => {
                const k = `${v.empresa}|${v.cod_personal}`;
                const e = ESTADOS[v.estado] ?? { texto: v.estado, badge: 'badge-neutro' };
                return (
                  <tr key={k}>
                    <td className="pl-5!">
                      <div className="font-bold">{nombrePersona(v.nombre_completo)}</div>
                      <div className="text-xs text-gris">{v.dni ? `DNI ${v.dni} · ` : ''}cód. {v.cod_personal}{v.des_tipo_planilla ? ` · ${nombrePersona(v.des_tipo_planilla)}` : ''}</div>
                    </td>
                    <td><span className="count whitespace-nowrap">{nombreEmpresa(v.empresa_nombre)}</span></td>
                    <td><span className={`badge ${e.badge}`}>{e.texto}</span></td>
                    <td className="text-[13px] tabular-nums">{v.fec_visualizacion ? fechaHora(v.fec_visualizacion) : <span className="text-gris">—</span>}</td>
                    <td className="pr-5! text-[13px]">
                      {v.fec_firma_conforme && <div className="tabular-nums">Conforme el {fechaHora(v.fec_firma_conforme)}</div>}
                      {v.obs_trabajador && (
                        <button type="button" className="block max-w-[340px] text-left" onClick={() => setAbierta(abierta === k ? null : k)}
                          title="Ver observación completa">
                          <span className="text-xs text-gris">Observó el {fechaHora(v.fec_observacion)}</span>
                          <span className={`block ${abierta === k ? 'whitespace-pre-line' : 'truncate'}`}>&ldquo;{v.obs_trabajador}&rdquo;</span>
                        </button>
                      )}
                      {!v.fec_firma_conforme && !v.obs_trabajador && <span className="text-gris">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!cargando && filas.length === 0 && <Vacio texto="No hay personal con boleta en este período con estos filtros." />}
        <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      </section>
    </>
  );
}
