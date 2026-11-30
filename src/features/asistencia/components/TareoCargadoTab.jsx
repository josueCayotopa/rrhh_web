import { useState } from 'react';
import { Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import { fecha, nombreEmpresa, nombrePersona, numero, periodoTexto } from '../../../lib/format';
import { useTareoCargado } from '../hooks/useAsistencia';

const FILTROS = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'FALTAS', texto: 'Con faltas', conteo: 'faltas' },
  { valor: 'TARDANZAS', texto: 'Con tardanzas', conteo: 'tardanzas' },
  { valor: 'HORAS_EXTRA', texto: 'Con horas extra', conteo: 'horas_extra' },
  { valor: 'DESCANSO_MEDICO', texto: 'Descanso médico', conteo: 'descanso_medico' },
  { valor: 'VACACIONES', texto: 'Vacaciones', conteo: 'vacaciones' },
  { valor: 'PERMISOS', texto: 'Permisos', conteo: 'permisos' },
  { valor: 'NO_REMUNERADOS', texto: 'No remunerados', conteo: 'no_remunerados' },
];

/** 202610 → '2026-10' */
const aMes = (p) => `${Math.floor(p / 100)}-${String(p % 100).padStart(2, '0')}`;

/** Celda numérica: vacío/0 en gris. */
function N({ v, clase = '' }) {
  if (v === null || v === undefined || Number(v) === 0) return <td className="text-right text-gris tabular-nums">·</td>;
  return <td className={`text-right tabular-nums ${clase}`}>{numero(v)}</td>;
}

/**
 * Tareo YA cargado a planilla (PLA_TAREO_DECO de cada empresa), tal como lo subió
 * RR.HH. Solo lectura: sirve para consultar meses anteriores y comparar con la
 * vista previa calculada desde los relojes.
 */
export default function TareoCargadoTab() {
  const [periodo, setPeriodo] = useState('');   // '' = último cargado
  const [filtro, setFiltro] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const lista = useTareoCargado({
    ...(periodo && { periodo }), ...(filtro && { filtro }), ...(q && { q }), page, per_page: 25,
  });
  const filas = lista.data?.data ?? [];
  const meta = lista.data?.meta;
  const t = meta?.totales;
  const periodos = meta?.periodos ?? [];
  const actual = meta?.periodo ? aMes(meta.periodo) : periodo;
  const cargando = lista.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-info/30 bg-info/5 px-4 py-3 text-[13px]">
        <b className="text-info">Tareo cargado a planilla.</b> Es lo que hoy está en <code>PLA_TAREO_DECO</code> (lo sube RR.HH. desde su Excel).
        Solo consulta: desde aquí no se modifica nada.
      </div>

      <section className="glass flex flex-wrap items-end gap-3 px-5 py-4" aria-label="Parámetros">
        <label className="flex flex-col gap-1.5">
          <span className="label">Período de planilla</span>
          <select className="field" value={actual} onChange={(e) => { setPeriodo(e.target.value); setPage(1); }}>
            {periodos.length === 0 && <option value="">—</option>}
            {periodos.map((p) => <option key={p} value={aMes(p)}>{periodoTexto(p)}</option>)}
          </select>
        </label>
        <form className="flex flex-[2_1_240px] items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <label className="flex flex-1 flex-col gap-1.5"><span className="label">Trabajador</span>
            <input className="field" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, DNI o código" /></label>
          <button type="submit" className="btn">Buscar</button>
        </form>
      </section>

      <section aria-label="Totales del período" className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
        <Indicador titulo="Trabajadores" valor={t?.trabajadores ?? 0} detalle={meta?.periodo ? periodoTexto(meta.periodo) : ''} cargando={cargando} />
        <Indicador titulo="Faltas" valor={t?.faltas ?? 0} detalle={`${numero(meta?.conteos?.faltas ?? 0)} trabajadores`} color="text-rojo-texto" cargando={cargando}
          onClick={() => { setFiltro(filtro === 'FALTAS' ? '' : 'FALTAS'); setPage(1); }} activo={filtro === 'FALTAS'} />
        <Indicador titulo="Desc. médico (días)" valor={t?.dias_descanzo_medico ?? 0} detalle={`${numero(meta?.conteos?.descanso_medico ?? 0)} trabajadores`} cargando={cargando} />
        <Indicador titulo="Vacaciones (días)" valor={t?.dias_vacaciones ?? 0} detalle={`${numero(meta?.conteos?.vacaciones ?? 0)} trabajadores`} color="text-info" cargando={cargando} />
        <Indicador titulo="Horas extra" valor={(t?.he25 ?? 0) + (t?.he35 ?? 0) + (t?.h100 ?? 0)}
          detalle={`25 %: ${numero(t?.he25 ?? 0)} · 35 %: ${numero(t?.he35 ?? 0)} · 100 %: ${numero(t?.h100 ?? 0)}`} color="text-ok" cargando={cargando} />
      </section>

      <section className="glass min-w-0 py-2" aria-label="Tareo cargado">
        <div className="overflow-x-auto px-5 pt-3 pb-3">
          <Segmentado etiqueta="Filtro" valor={filtro} onCambio={(v) => { setFiltro(v); setPage(1); }}
            opciones={FILTROS.map((f) => ({ ...f, total: meta?.conteos?.[f.conteo] }))} />
        </div>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="tbl min-w-[1150px]">
            <thead>
              <tr>
                <th scope="col" className="pl-5!">Trabajador</th>
                <th scope="col" className="text-right" title="DIAS_TRABAJADOS">Días trab.</th>
                <th scope="col" className="text-right" title="FALTAS">Faltas</th>
                <th scope="col" className="text-right" title="PERMISOS">Permisos</th>
                <th scope="col" className="text-right" title="PERMISO_MEDIO_DIA">Medio día</th>
                <th scope="col" className="text-right" title="TARDANZA_30_MINT">Tard. 30'</th>
                <th scope="col" className="text-right" title="DIAS_DESCANZO_MEDICO">Desc. méd.</th>
                <th scope="col" className="text-right" title="DIAS_VACACIONES">Vacac.</th>
                <th scope="col" className="text-right" title="HE25">HE 25 %</th>
                <th scope="col" className="text-right" title="HE35">HE 35 %</th>
                <th scope="col" className="text-right" title="H100">H 100 %</th>
                <th scope="col" className="text-right" title="NR (no remunerados)">NR</th>
                <th scope="col" className="pr-5! text-right" title="NUM_HORAS">Horas</th>
              </tr>
            </thead>
            <tbody>
              {cargando && [0, 1, 2].map((i) => <tr key={i}><td colSpan={13} className="px-5!"><span className="skeleton block h-6 w-full" /></td></tr>)}
              {!cargando && filas.map((p) => (
                <tr key={`${p.empresa}|${p.dni}`}>
                  <td className="pl-5!">
                    <b>{nombrePersona(p.nombre_completo)}</b>
                    <div className="text-xs text-gris">
                      {nombreEmpresa(p.empresa_nombre)} · DNI {p.dni}{p.cod_personal ? ` · cód. ${p.cod_personal}` : ' · sin ficha'}
                      {p.fec_inicio_vac ? ` · vac. ${fecha(p.fec_inicio_vac)}–${fecha(p.fec_fin_vac)}` : ''}
                    </div>
                  </td>
                  <N v={p.dias_trabajados} clase="font-bold" />
                  <N v={p.faltas} clase="font-bold text-rojo-texto" />
                  <N v={p.permisos} />
                  <N v={p.permiso_medio_dia} />
                  <N v={p.tardanza_30_mint} clase="text-aviso" />
                  <N v={p.dias_descanzo_medico} />
                  <N v={p.dias_vacaciones} clase="text-info" />
                  <N v={p.he25} />
                  <N v={p.he35} />
                  <N v={p.h100} />
                  <N v={p.nr} />
                  <td className="pr-5! text-right tabular-nums">{numero(p.num_horas ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!cargando && filas.length === 0 && <Vacio texto="No hay tareo cargado para este período con estos filtros." />}
        <Paginacion meta={meta} onPagina={setPage} />
      </section>
    </div>
  );
}
