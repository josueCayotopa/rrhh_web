import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/Icon';
import { Aviso, Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { fecha, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import RequerimientoModal from '../components/RequerimientoModal';
import { ESTADOS_REQ, TIPOS } from '../constantes';
import { useRequerimientos } from '../hooks/useReclutamiento';

const FILTROS = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'PEND_RRHH', texto: 'Por aprobar RR.HH.', conteo: 'pend_rrhh' },
  { valor: 'PENDIENTES', texto: 'En aprobación', conteo: 'pendientes' },
  { valor: 'ACTIVOS', texto: 'En selección', conteo: 'activos' },
  { valor: 'CUBIERTO', texto: 'Cubiertos', conteo: 'cubierto' },
  { valor: 'RECHAZADO', texto: 'Rechazados / anulados', conteo: 'rechazado' },
];

/** Paso de aprobación compacto: J · R · G con color por estado. */
function Pasos({ r }) {
  const color = (e) => ({ A: 'bg-ok text-white', R: 'bg-rojo text-white', O: 'bg-tinta/10 text-gris line-through', P: 'border border-aviso text-aviso' }[e] ?? 'border border-linea text-gris');
  return (
    <span className="flex gap-1" aria-label="Aprobaciones">
      {[['J', r.est_jefe, 'Jefe'], ['R', r.est_rrhh, 'RR.HH.'], ['G', r.est_ger, 'Gerencia']].map(([s, e, t]) => (
        <span key={s} title={t} className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${color(e)}`}>{s}</span>
      ))}
    </span>
  );
}

/** Requerimientos de personal de todas las empresas elegidas. */
export default function ReclutamientoPage() {
  const { puede } = useAuth();
  const [estado, setEstado] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [nuevo, setNuevo] = useState(false);
  const [aviso, setAviso] = useState(null);
  const lista = useRequerimientos({ estado: estado || undefined, q: q || undefined, page, per_page: 25 });
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};

  useEffect(() => {
    if (!aviso || aviso.tipo === 'error') return undefined;
    const id = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(id);
  }, [aviso]);

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-4 px-6 py-5">
        <div className="flex-[1_1_320px]">
          <nav aria-label="Ruta" className="text-[13px] font-medium text-gris">Contratación › <span className="font-semibold text-tinta">Reclutamiento</span></nav>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight">Requerimientos de personal</h1>
          <p className="mt-1 text-sm text-gris">Desde una plaza: proyecto, plaza nueva o reemplazo. Aprueban el jefe, RR.HH. y la Gerencia; luego postulantes, entrevistas y oferta.</p>
        </div>
        {puede('reclutamiento.gestionar') && (
          <button type="button" className="btn btn-primary" onClick={() => setNuevo(true)}><Icon name="mas" size={16} /> Nuevo requerimiento</button>
        )}
      </section>

      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />

      <section aria-label="Indicadores" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        <Indicador titulo="Por aprobar RR.HH." valor={c.pend_rrhh ?? 0} color="text-aviso" detalle="Esperan su aprobación" cargando={lista.isPending}
          onClick={() => { setEstado('PEND_RRHH'); setPage(1); }} activo={estado === 'PEND_RRHH'} />
        <Indicador titulo="En aprobación" valor={c.pendientes ?? 0} detalle="Jefe, RR.HH. o Gerencia" cargando={lista.isPending}
          onClick={() => { setEstado('PENDIENTES'); setPage(1); }} activo={estado === 'PENDIENTES'} />
        <Indicador titulo="En selección" valor={c.activos ?? 0} color="text-info" detalle="Aprobados, buscando postulantes" cargando={lista.isPending}
          onClick={() => { setEstado('ACTIVOS'); setPage(1); }} activo={estado === 'ACTIVOS'} />
        <Indicador titulo="Cubiertos" valor={c.cubierto ?? 0} color="text-ok" detalle="Oferta aceptada, plaza reservada" cargando={lista.isPending} />
      </section>

      <section className="glass min-w-0 py-2" aria-label="Requerimientos">
        <div className="flex flex-wrap items-center gap-3 overflow-x-auto px-5 pt-3 pb-3">
          <Segmentado etiqueta="Estado" valor={estado} onCambio={(v) => { setEstado(v); setPage(1); }} opciones={FILTROS.map((x) => ({ ...x, total: c[x.conteo] }))} />
          <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
            <input className="field min-h-[38px]! w-[220px]!" type="search" placeholder="Código, puesto, área o solicitante" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar" />
            <button type="submit" className="btn btn-sm">Buscar</button>
          </form>
        </div>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="tbl min-w-[960px]">
            <thead><tr>
              <th scope="col" className="pl-5!">Requerimiento</th><th scope="col">Puesto y ubicación</th><th scope="col">Solicitó</th>
              <th scope="col">Aprobación</th><th scope="col">Estado</th><th scope="col" className="text-right">Postulantes</th>
              <th scope="col" className="pr-5!"><span className="sr-only">Abrir</span></th>
            </tr></thead>
            <tbody>
              {lista.isPending && <tr><td colSpan={7} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
              {filas.map((r) => {
                const est = ESTADOS_REQ[r.estado] ?? { texto: r.estado, badge: 'badge-neutro' };
                return (
                  <tr key={`${r.empresa}|${r.id}`}>
                    <td className="pl-5! text-[13px]"><b className="font-mono">{r.cod_req}</b> <span className="badge badge-neutro ml-1">{TIPOS[r.tipo]?.texto ?? r.tipo}</span>
                      <div className="text-xs text-gris">{nombreEmpresa(r.empresa_nombre)} · {fecha(r.fec_registro)}{r.cantidad > 1 ? ` · ${r.cantidad} plazas` : ''}</div></td>
                    <td className="text-[13px]">{nombrePersona(r.cargo ?? '')}
                      <div className="text-xs text-gris">{nombrePersona(r.area ?? '')} · {r.sucursal}{r.cod_plaza ? ` · plaza ${r.cod_plaza}` : ''}</div>
                      {r.proyecto && <div className="text-xs text-info">Proyecto: {r.proyecto}</div>}</td>
                    <td className="text-xs">{r.solicitante ? nombrePersona(r.solicitante) : r.cod_usuario_sol}<div className="text-gris">{r.origen === 'INTRANET' ? 'Intranet' : 'RR.HH.'}</div></td>
                    <td><Pasos r={r} /></td>
                    <td><span className={`badge ${est.badge}`}>{est.texto}</span></td>
                    <td className="text-right tabular-nums">{numero(r.postulantes)}{r.contratados ? <span className="text-xs text-ok"> · {r.contratados} sel.</span> : ''}</td>
                    <td className="pr-5!"><Link className="btn btn-sm" to={`/reclutamiento/${encodeURIComponent(r.empresa)}/${r.id}`}>Abrir</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!lista.isPending && !filas.length && <Vacio texto="No hay requerimientos con este filtro." />}
        <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      </section>

      {nuevo && <RequerimientoModal onCerrar={() => setNuevo(false)} onHecho={(m) => { setNuevo(false); setAviso({ tipo: 'ok', texto: m }); }} />}
    </>
  );
}
