import { useState } from 'react';
import { Campo, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import { fecha, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { DIAS_SEMANA, diasDelRango, horasMin, rangoPeriodo } from '../constantes';
import { useTareoPrevia } from '../hooks/useAsistencia';
import { JustificarModal, TIPOS_JUS } from './ReglasTab';
import { useAuth } from '../../../context/AuthContext';

/** Color y sigla de cada estado del día (SP_RRHH_ASIS_TAREO_PREVIA). */
const ESTADOS = {
  ASISTIO: { s: 'A', c: 'bg-ok/12 text-ok', t: 'Asistió' },
  TARDANZA: { s: 'T', c: 'bg-aviso/20 text-aviso', t: 'Tardanza' },
  INCOMPLETA: { s: 'I', c: 'bg-aviso/10 text-aviso border border-dashed border-aviso/60', t: 'Marca incompleta' },
  FALTA: { s: 'F', c: 'bg-rojo/12 text-rojo-texto', t: 'Falta' },
  VACACIONES: { s: 'V', c: 'bg-info/12 text-info', t: 'Vacaciones' },
  PERMISO: { s: 'P', c: 'bg-[#6d28d9]/10 text-[#6d28d9]', t: 'Permiso' },
  DESCANSO_MEDICO: { s: 'DM', c: 'bg-[#6d28d9]/10 text-[#6d28d9]', t: 'Descanso médico' },
  DESCANSO: { s: '·', c: 'text-gris', t: 'Descanso' },
  TRABAJO_DESCANSO: { s: 'TD', c: 'bg-ok/25 text-ok', t: 'Trabajó en su descanso (100 %)' },
  FERIADO: { s: 'FE', c: 'bg-tinta/[0.06] text-gris', t: 'Feriado' },
  TRABAJO_FERIADO: { s: 'TF', c: 'bg-ok/25 text-ok', t: 'Trabajó en feriado (100 %)' },
  SIN_HORARIO: { s: '?', c: 'bg-tinta/[0.05] text-gris', t: 'Sin horario asignado' },
  PENDIENTE: { s: '', c: '', t: 'Día aún no transcurrido' },
  CUMPLEANOS: { s: 'C', c: 'bg-[#db2777]/12 text-[#db2777]', t: 'Cumpleaños: medio día (registrado por RR.HH.)' },
  MEDIO_PERMISO: { s: '½P', c: 'bg-[#6d28d9]/10 text-[#6d28d9]', t: 'Permiso de medio día' },
  COMPENSACION: { s: 'CO', c: 'bg-ok/12 text-ok', t: 'Compensación por horas extra (pagado)' },
  COMISION: { s: 'CM', c: 'bg-ok/12 text-ok', t: 'Comisión / trabajo fuera' },
  SUSPENSION: { s: 'S', c: 'bg-rojo/20 text-rojo-texto', t: 'Suspensión (no remunerado)' },
  LICENCIA_SIN_GOCE: { s: 'LS', c: 'bg-rojo/20 text-rojo-texto', t: 'Licencia sin goce (no remunerado)' },
  EXONERADO: { s: 'E', c: 'bg-info/10 text-info', t: 'Exonerado de marcación' },
  NO_LABORA: { s: '', c: 'bg-tinta/[0.03]', t: 'Aún no ingresaba' },
};

const FILTROS = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'FALTAS', texto: 'Con faltas', conteo: 'faltas' },
  { valor: 'TARDANZAS', texto: 'Con tardanzas', conteo: 'tardanzas' },
  { valor: 'INCOMPLETAS', texto: 'Con marcas incompletas', conteo: 'incompletas' },
  { valor: 'SIN_HORARIO', texto: 'Sin horario', conteo: 'sin_horario' },
];

function detalleDia(d) {
  const e = ESTADOS[d.estado] ?? { t: d.estado };
  return [
    `${fecha(d.fecha)} · ${e.t}`,
    d.cod_horario ? `Turno ${d.cod_horario} ${d.prog_entrada}-${d.prog_salida}${d.origen === 'R' ? ' (rol)' : ''}` : (d.origen ? 'Descanso programado' : ''),
    d.entrada ? `Marcó ${d.entrada}${d.salida ? ` - ${d.salida}` : ' (sin salida)'}` : '',
    d.min_tardanza ? `Tardanza ${d.min_tardanza} min` : '',
    d.min_extra ? `Extra ${horasMin(d.min_extra)}` : '',
    d.permiso ? `Permiso: ${d.permiso}${d.permiso_parcial ? ' (por horas)' : ''}` : '',
    d.justificacion ? `${TIPOS_JUS[d.justificacion]?.texto ?? d.justificacion}: ${d.justificacion_motivo ?? ''}` : '',
    d.feriado_des ? `Feriado: ${d.feriado_des}` : '',
    d.min_nocturno ? `Nocturno ${horasMin(d.min_nocturno)}` : '',
    d.lactancia ? 'Hora de lactancia (sin tardanza)' : '',
  ].filter(Boolean).join('\n');
}

export default function TareoPreviaTab({ periodo, onAviso }) {
  const { puede } = useAuth();
  const [justificar, setJustificar] = useState(null);   // { persona, desde }
  const [tolerancia, setTolerancia] = useState('');
  const [umbral, setUmbral] = useState(30);
  const [filtro, setFiltro] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [abierto, setAbierto] = useState(null);
  const { desde, hasta } = rangoPeriodo(periodo);
  const dias = diasDelRango(desde, hasta);
  const lista = useTareoPrevia({
    desde, hasta, tolerancia: tolerancia === '' ? undefined : Number(tolerancia), umbral_he: Number(umbral) || 0,
    filtro: filtro || undefined, q: q || undefined, page, per_page: 25,
  });
  const filas = lista.data?.data ?? [];
  const conteos = lista.data?.meta?.conteos;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border-2 border-dashed border-aviso/50 bg-aviso/5 px-4 py-3 text-[13px]">
        <b className="text-aviso">Vista previa — no se guarda ni se envía a planilla.</b> Así quedaría el tareo de {fecha(desde)} a {fecha(hasta)} con las
        columnas de <code>PLA_TAREO_DECO</code>. La carga a planilla se habilita cuando RR.HH. confirme las reglas (tolerancia, tardanzas y horas extra).
      </div>

      <section className="glass flex flex-wrap items-end gap-3 px-5 py-4" aria-label="Parámetros">
        <Campo etiqueta="Tolerancia (min)" className="w-[150px]" ayuda="Vacío = la de cada turno">
          <input type="number" min="0" max="120" className="field" value={tolerancia} onChange={(e) => { setTolerancia(e.target.value); setPage(1); }} placeholder="Del turno" />
        </Campo>
        <Campo etiqueta="Horas extra desde (min)" className="w-[170px]" ayuda="Tras la hora de salida">
          <input type="number" min="0" max="240" className="field" value={umbral} onChange={(e) => { setUmbral(e.target.value); setPage(1); }} />
        </Campo>
        <form className="flex flex-[2_1_240px] items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <label className="flex flex-1 flex-col gap-1.5"><span className="label">Trabajador</span>
            <input className="field" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, DNI o código" /></label>
          <button type="submit" className="btn">Buscar</button>
        </form>
        <p className="w-full text-xs text-gris">Horas extra: primeras 2 h del día al 25 %, el resto al 35 %; lo trabajado en descanso o feriado al 100 %. <b>Se compensan con descanso (no se pagan)</b>: se muestran como referencia. Refrigerio descontado según el turno. Nocturno: 20:00 a 08:00.</p>
      </section>

      <section className="glass min-w-0 py-2" aria-label="Tareo">
        <div className="overflow-x-auto px-5 pt-3 pb-3">
          <Segmentado etiqueta="Filtro" valor={filtro} onCambio={(v) => { setFiltro(v); setPage(1); }}
            opciones={FILTROS.map((f) => ({ ...f, total: conteos?.[f.conteo] }))} />
        </div>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="tbl min-w-[1100px]">
            <thead>
              <tr>
                <th scope="col" className="pl-5!">Trabajador</th>
                <th scope="col" className="text-right" title="DIAS_TRABAJADOS">Días trab.</th>
                <th scope="col" className="text-right" title="FALTAS">Faltas</th>
                <th scope="col" className="text-right" title="PERMISOS">Permisos</th>
                <th scope="col" className="text-right" title="PERMISO_MEDIO_DIA (cumpleaños)">Medio día</th>
                <th scope="col" className="text-right" title="DIAS_DESCANZO_MEDICO">Desc. méd.</th>
                <th scope="col" className="text-right" title="DIAS_VACACIONES">Vacac.</th>
                <th scope="col" className="text-right" title="Tardanzas (minutos)">Tardanzas</th>
                <th scope="col" className="text-right" title="HE25">HE 25 %</th>
                <th scope="col" className="text-right" title="HE35">HE 35 %</th>
                <th scope="col" className="text-right" title="H100">H 100 %</th>
                <th scope="col" className="text-right" title="NR (suspensiones y licencias sin goce)">NR</th>
                <th scope="col" className="text-right" title="NUM_HORAS">Horas</th>
                <th scope="col" className="text-right" title="20:00 a 08:00 (informativo)">Noct.</th>
                <th scope="col" className="pr-5!">Revisar</th>
              </tr>
            </thead>
            <tbody>
              {lista.isPending && [0, 1, 2].map((i) => <tr key={i}><td colSpan={15} className="px-5!"><span className="skeleton block h-6 w-full" /></td></tr>)}
              {!lista.isPending && filas.map((p) => {
                const k = `${p.empresa}|${p.cod_personal}`;
                const porFecha = Object.fromEntries(p.dias.map((d) => [d.fecha.slice(0, 10), d]));
                return [
                  <tr key={k} className="cursor-pointer" onClick={() => setAbierto(abierto === k ? null : k)}>
                    <td className="pl-5!"><b>{nombrePersona(p.nombre_completo)}</b>{p.exonerado && <span className="badge badge-info ml-1">Exonerado</span>}{p.lactancia && <span className="badge badge-ok ml-1">Lactancia</span>}
                      <div className="text-xs text-gris">{nombreEmpresa(p.empresa_nombre)} · cód. {p.cod_personal}{p.dni ? ` · DNI ${p.dni}` : ''}</div></td>
                    <td className="text-right font-bold tabular-nums">{p.dias_trabajados}</td>
                    <td className={`text-right tabular-nums ${p.faltas ? 'font-bold text-rojo-texto' : 'text-gris'}`}>{p.faltas}</td>
                    <td className="text-right tabular-nums">{p.permisos}{p.permisos_parciales ? <span className="text-xs text-gris"> +{p.permisos_parciales} h</span> : ''}</td>
                    <td className="text-right tabular-nums">{p.permiso_medio_dia || <span className="text-gris">0</span>}</td>
                    <td className="text-right tabular-nums">{p.dias_descanzo_medico}</td>
                    <td className="text-right tabular-nums">{p.dias_vacaciones}</td>
                    <td className={`text-right tabular-nums ${p.tardanzas ? 'font-bold text-aviso' : 'text-gris'}`}>{p.tardanzas}{p.min_tardanza ? <span className="text-xs font-normal"> ({p.min_tardanza} min)</span> : ''}</td>
                    <td className="text-right tabular-nums">{numero(p.he25)}</td>
                    <td className="text-right tabular-nums">{numero(p.he35)}</td>
                    <td className="text-right tabular-nums">{numero(p.h100)}</td>
                    <td className={`text-right tabular-nums ${p.nr ? 'font-bold text-rojo-texto' : 'text-gris'}`}>{p.nr}</td>
                    <td className="text-right tabular-nums">{numero(p.num_horas)}</td>
                    <td className="text-right tabular-nums text-gris">{p.horas_nocturnas ? numero(p.horas_nocturnas) : '·'}</td>
                    <td className="pr-5! text-xs">
                      {p.sin_horario ? <span className="badge badge-neutro mr-1">{p.sin_horario} sin horario</span> : null}
                      {p.incompletas ? <span className="badge badge-aviso">{p.incompletas} incompletas</span> : null}
                    </td>
                  </tr>,
                  abierto === k && (
                    <tr key={`${k}-dias`}>
                      <td colSpan={15} className="px-5! pb-3!">
                        <div className="flex flex-wrap gap-1">
                          {dias.map((d) => {
                            const x = porFecha[d];
                            const e = ESTADOS[x?.estado] ?? { s: '', c: '' };
                            const f = new Date(`${d}T00:00:00`);
                            return (
                              <button type="button" key={d} disabled={!puede('asistencia.gestionar') || !x || x.estado === 'NO_LABORA'}
                                onClick={() => setJustificar({ persona: p, desde: d })}
                                className={`w-[46px] rounded-md px-0.5 py-1 text-center text-[10.5px] leading-tight enabled:hover:ring-2 enabled:hover:ring-rojo/40 ${e.c}`} title={x ? `${detalleDia(x)}\n\nClic: justificar este día` : ''}>
                                <div className="opacity-70">{DIAS_SEMANA[f.getDay()]}{f.getDate()}</div>
                                <div className="text-[12px] font-extrabold">{e.s}</div>
                                {x?.entrada && <div className="tabular-nums">{x.entrada}</div>}
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-2 text-xs text-gris">A asistió · C cumpleaños (medio día) · ½P permiso medio día · CO compensación · CM comisión · S/LS suspensión / licencia sin goce (NR) · E exonerado · T tardanza · I incompleta · F falta · V vacaciones · P permiso · DM descanso médico · · descanso · TD/TF trabajó en descanso/feriado · ? sin horario. Pase el mouse para el detalle; clic en un día para justificarlo con motivo.</p>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </div>
        {!lista.isPending && filas.length === 0 && <Vacio texto="Sin datos: importe marcas y asigne horarios para ver la vista previa." />}
        <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      </section>
      {justificar && <JustificarModal inicial={justificar} onCerrar={() => setJustificar(null)}
        onHecho={(m) => { setJustificar(null); onAviso?.({ tipo: 'ok', texto: m }); }} />}
    </div>
  );
}
