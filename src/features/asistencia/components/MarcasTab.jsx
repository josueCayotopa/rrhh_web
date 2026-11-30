import { useState } from 'react';
import { Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import { nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { DIAS_SEMANA, diasDelRango, horasMin, rangoPeriodo } from '../constantes';
import { useMarcas, useRelojes } from '../hooks/useAsistencia';
import DiaModal from './DiaModal';

const FILTROS = [{ valor: '', texto: 'Todos' }, { valor: 'INCOMPLETAS', texto: 'Con días incompletos' }];

/** Vacaciones o permiso que cubre la fecha (el primero que encuentre). */
const ausenciaDel = (ausencias, fecha) => ausencias.find((a) => a.desde.slice(0, 10) <= fecha && a.hasta.slice(0, 10) >= fecha);

const textoAusencia = (a) => `${a.tipo === 'VACACIONES' ? a.detalle : `Permiso: ${a.detalle}`}`
  + `${a.hora_inicio ? ` (${a.hora_inicio}-${a.hora_fin})` : ''} · ${a.desde.slice(0, 10).split('-').reverse().join('/')}`
  + ` al ${a.hasta.slice(0, 10).split('-').reverse().join('/')}${a.estado === 'PENDIENTE' ? ' · en trámite' : ''}`;

/**
 * Celda de un día: primera y última marca (ámbar = una sola marca). Sin marcas,
 * muestra las vacaciones (VAC) o el permiso (PER) registrados para ese día.
 */
function Celda({ d, ausencia, onClick, domingo }) {
  if (!d) {
    if (ausencia) {
      const vac = ausencia.tipo === 'VACACIONES';
      return (
        <td className="border-l border-linea/60 p-0.5">
          <button type="button" onClick={onClick} title={textoAusencia(ausencia)}
            className={`w-full rounded-md px-0.5 py-1 text-center text-[10.5px] leading-tight font-extrabold
              ${vac ? 'bg-info/12 text-info' : 'bg-[#6d28d9]/10 text-[#6d28d9]'} ${ausencia.estado === 'PENDIENTE' ? 'border border-dashed border-current' : ''}`}>
            {vac ? 'VAC' : 'PER'}<br /><span className="font-semibold opacity-70">{vac ? 'goce' : ausencia.estado === 'PENDIENTE' ? 'trámite' : 'aprob.'}</span>
          </button>
        </td>
      );
    }
    return <td className={`border-l border-linea/60 p-0 ${domingo ? 'bg-tinta/[0.03]' : ''}`} />;
  }
  const incompleto = d.num_marcas === 1;
  return (
    <td className="border-l border-linea/60 p-0.5">
      <button type="button" onClick={onClick}
        title={`${d.marcas}${d.manuales ? ' · con marcas manuales' : ''}${ausencia ? ` · ${textoAusencia(ausencia)}` : ''}`}
        className={`relative w-full rounded-md px-0.5 py-1 text-center text-[10.5px] leading-tight font-semibold tabular-nums transition hover:ring-2 hover:ring-rojo/40
          ${incompleto ? 'bg-aviso/15 text-aviso' : 'bg-ok/10 text-ok'} ${d.manuales ? 'ring-1 ring-aviso/60' : ''}`}>
        {d.primera.slice(11, 16)}
        <br />
        {incompleto ? '—' : d.ultima.slice(11, 16)}
        {ausencia && <span className={`absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full ${ausencia.tipo === 'VACACIONES' ? 'bg-info' : 'bg-[#6d28d9]'}`} aria-hidden="true" />}
      </button>
    </td>
  );
}
export default function MarcasTab({ periodo, onAviso }) {
  const [codReloj, setCodReloj] = useState('');
  const [filtro, setFiltro] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [dia, setDia] = useState(null);
  const relojes = useRelojes();
  const { desde, hasta } = rangoPeriodo(periodo);
  const dias = diasDelRango(desde, hasta);
  const lista = useMarcas({ desde, hasta, cod_reloj: codReloj || undefined, filtro: filtro || undefined, q: q || undefined, page, per_page: 20 });
  const filas = lista.data?.data ?? [];
  const t = lista.data?.meta?.totales;

  return (
    <>
      <section aria-label="Indicadores" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        <Indicador titulo="Trabajadores con marcas" valor={t?.personas} detalle={`${desde.split('-').reverse().join('/')} → ${hasta.split('-').reverse().join('/')}`} cargando={lista.isPending} />
        <Indicador titulo="Días marcados" valor={t?.dias} detalle={`${numero(t?.marcas)} marcas`} cargando={lista.isPending} />
        <Indicador titulo="Días incompletos" valor={t?.incompletos} detalle="Una sola marca en el día" color="text-aviso" cargando={lista.isPending}
          onClick={() => { setFiltro(filtro ? '' : 'INCOMPLETAS'); setPage(1); }} activo={filtro === 'INCOMPLETAS'} />
      </section>

      <section className="glass flex flex-wrap items-end gap-3 px-5 py-4" aria-label="Filtros">
        <form className="flex flex-[2_1_260px] items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="label">Trabajador</span>
            <input className="field" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, DNI o código" />
          </label>
          <button type="submit" className="btn">Buscar</button>
        </form>
        <label className="flex flex-[1_1_200px] flex-col gap-1.5">
          <span className="label">Reloj (sede)</span>
          <select className="field" value={codReloj} onChange={(e) => { setCodReloj(e.target.value); setPage(1); }}>
            <option value="">Todos</option>
            {(relojes.data ?? []).map((r) => <option key={r.cod_reloj} value={r.cod_reloj}>{r.des_reloj}</option>)}
          </select>
        </label>
        <Segmentado etiqueta="Filtro" valor={filtro} onCambio={(v) => { setFiltro(v); setPage(1); }} opciones={FILTROS} />
      </section>

      <section className="glass min-w-0 py-2" aria-label="Marcas por día">
        <p className="px-5 pt-2 pb-3 text-xs text-gris">
          Verde: entrada y salida · ámbar: una sola marca · borde ámbar: tiene marcas manuales · <b className="text-info">VAC</b>: vacaciones registradas ·
          <b className="text-[#6d28d9]">PER</b>: permiso (punteado = en trámite) · punto: permiso o vacaciones en un día con marcas. Haga clic en un día para ver y corregir sus marcas.
          Aún no se compara contra horarios ni se calcula el tareo: nada de esto se ha enviado a planilla.
        </p>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-collapse text-[13px]">
            <thead>
              <tr className="text-[11px] text-gris">
                <th scope="col" className="sticky left-0 z-10 min-w-[230px] bg-white/95 px-4 py-2 text-left font-bold">Trabajador</th>
                {dias.map((d) => {
                  const f = new Date(`${d}T00:00:00`);
                  return (
                    <th key={d} scope="col" className={`w-[46px] min-w-[46px] border-l border-linea/60 px-0.5 py-1 text-center font-bold ${f.getDay() === 0 ? 'text-rojo-texto' : ''}`}>
                      {DIAS_SEMANA[f.getDay()]}<br /><span className="text-tinta">{f.getDate()}</span>
                    </th>
                  );
                })}
                <th scope="col" className="border-l border-linea/60 px-3 text-right font-bold">Días</th>
                <th scope="col" className="px-3 text-right font-bold">Incomp.</th>
                <th scope="col" className="px-4 text-right font-bold">Horas</th>
              </tr>
            </thead>
            <tbody>
              {lista.isPending && [0, 1, 2].map((i) => <tr key={i}><td colSpan={dias.length + 4} className="px-4 py-2"><span className="skeleton block h-8 w-full" /></td></tr>)}
              {!lista.isPending && filas.map((p) => {
                const porFecha = Object.fromEntries(p.dias.map((d) => [d.fecha.slice(0, 10), d]));
                return (
                  <tr key={`${p.empresa}|${p.cod_personal}`} className="border-t border-linea/60">
                    <th scope="row" className="sticky left-0 z-10 bg-white/95 px-4 py-1.5 text-left font-normal">
                      <div className="font-bold leading-tight">{nombrePersona(p.nombre_completo ?? p.cod_personal)}</div>
                      <div className="text-[11px] text-gris">{nombreEmpresa(p.empresa_nombre)} · cód. {p.cod_personal}{p.cargo ? ` · ${nombrePersona(p.cargo)}` : ''}</div>
                    </th>
                    {dias.map((d) => (
                      <Celda key={d} d={porFecha[d]} ausencia={ausenciaDel(p.ausencias ?? [], d)} domingo={new Date(`${d}T00:00:00`).getDay() === 0}
                        onClick={() => setDia({ persona: p, fecha: d })} />
                    ))}
                    <td className="border-l border-linea/60 px-3 text-right font-bold tabular-nums">{p.dias_con_marca}</td>
                    <td className={`px-3 text-right tabular-nums ${p.dias_incompletos ? 'font-bold text-aviso' : 'text-gris'}`}>{p.dias_incompletos}</td>
                    <td className="px-4 text-right tabular-nums">{horasMin(p.min_trabajados)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!lista.isPending && filas.length === 0 && <Vacio texto="No hay marcas en este período. Importe el Excel del reloj en la pestaña «Importar marcas»." />}
        <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      </section>

      {dia && <DiaModal persona={dia.persona} fecha={dia.fecha} onCerrar={() => setDia(null)} onAviso={onAviso} />}
    </>
  );
}
