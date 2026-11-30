import { useMemo, useState } from 'react';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/asistencia';
import { useAuth } from '../../../context/AuthContext';
import { fecha, hoyIso, nombreEmpresa, nombrePersona } from '../../../lib/format';
import { DIAS_SEMANA, diasDelRango, rangoPeriodo } from '../constantes';
import { useAccionAsistencia, useHorarioPersonal, useHorarios, useRol } from '../hooks/useAsistencia';

const DIAS = [['lun', 'Lun'], ['mar', 'Mar'], ['mie', 'Mié'], ['jue', 'Jue'], ['vie', 'Vie'], ['sab', 'Sáb'], ['dom', 'Dom']];
const DOW_CLAVE = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']; // getDay() → columna del horario fijo

function Chip({ h, cod, chico }) {
  if (!cod) return <span className={`text-gris ${chico ? 'text-[10.5px]' : 'text-xs'}`}>Desc.</span>;
  return (
    <span className={`inline-block rounded-md px-1.5 py-0.5 font-bold ${chico ? 'text-[10.5px]' : 'text-xs'}`}
      style={{ background: `${h?.color ?? '#64748b'}22`, color: h?.color ?? '#334155' }} title={h ? `${h.des_horario} (${h.hora_entrada}-${h.hora_salida})` : cod}>
      {cod}
    </span>
  );
}

// ── Catálogo de turnos ──────────────────────────────────────────────────────
function Turnos({ onAviso }) {
  const { puede } = useAuth();
  const { data, isPending } = useHorarios();
  const vacio = { cod: '', des_horario: '', hora_entrada: '08:00', hora_salida: '17:00', cruza_dia: false, min_refrigerio: 60, min_tolerancia: 0, color: '#0ea5e9', activo: true };
  const [f, setF] = useState(vacio);
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia(({ cod, ...c }) => api.guardarHorario(cod, c));

  return (
    <section className="glass flex flex-col gap-4 p-5" aria-label="Turnos">
      <h2 className="text-[16px] font-extrabold">Turnos</h2>
      {isPending && <span className="skeleton h-16 w-full" />}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
        {(data ?? []).map((h) => (
          <button key={h.cod_horario} type="button" className={`glass-soft px-3 py-2.5 text-left ${h.ind_activo !== 'S' ? 'opacity-50' : ''}`}
            onClick={() => setF({ cod: h.cod_horario, des_horario: h.des_horario, hora_entrada: h.hora_entrada, hora_salida: h.hora_salida,
              cruza_dia: h.ind_cruza_dia === 'S', min_refrigerio: h.min_refrigerio, min_tolerancia: h.min_tolerancia, color: h.color ?? '#64748b', activo: h.ind_activo === 'S' })}>
            <div className="flex items-center gap-2"><Chip h={h} cod={h.cod_horario} /><span className="text-[13px] font-semibold">{h.des_horario}</span></div>
            <div className="mt-1 text-xs text-gris tabular-nums">
              {h.hora_entrada} – {h.hora_salida}{h.ind_cruza_dia === 'S' ? ' (+1 día)' : ''} · refrigerio {h.min_refrigerio} min · tolerancia {h.min_tolerancia} min
            </div>
            <div className="text-xs text-gris">{h.personas} con horario fijo{h.ind_activo !== 'S' ? ' · inactivo' : ''}</div>
          </button>
        ))}
      </div>
      {!isPending && !data?.length && <p className="text-sm text-gris">Aún no hay turnos. Cree el primero abajo.</p>}

      {puede('asistencia.gestionar') && (
        <form className="flex flex-wrap items-end gap-3 border-t border-linea pt-4" onSubmit={(e) => {
          e.preventDefault();
          setErr('');
          mut.mutate(f, { onSuccess: (r) => { onAviso({ tipo: 'ok', texto: r.message }); setF(vacio); }, onError: (x) => setErr(mensajeError(x)) });
        }}>
          <Campo etiqueta="Código" className="w-[100px]"><input className="field" required maxLength={10} value={f.cod} onChange={(e) => setF({ ...f, cod: e.target.value.toUpperCase() })} placeholder="M1" /></Campo>
          <Campo etiqueta="Descripción" className="flex-[2_1_200px]"><input className="field" required maxLength={100} value={f.des_horario} onChange={(e) => setF({ ...f, des_horario: e.target.value })} placeholder="Mañana 08:00-17:00" /></Campo>
          <Campo etiqueta="Entrada" className="w-[120px]"><input type="time" className="field" required value={f.hora_entrada} onChange={(e) => setF({ ...f, hora_entrada: e.target.value })} /></Campo>
          <Campo etiqueta="Salida" className="w-[120px]"><input type="time" className="field" required value={f.hora_salida} onChange={(e) => setF({ ...f, hora_salida: e.target.value })} /></Campo>
          <Campo etiqueta="Refrigerio (min)" className="w-[120px]" ayuda="No se marca: se descuenta"><input type="number" min="0" max="240" className="field" value={f.min_refrigerio} onChange={(e) => setF({ ...f, min_refrigerio: Number(e.target.value) })} /></Campo>
          <Campo etiqueta="Tolerancia (min)" className="w-[120px]" ayuda="Por confirmar con RR.HH."><input type="number" min="0" max="120" className="field" value={f.min_tolerancia} onChange={(e) => setF({ ...f, min_tolerancia: Number(e.target.value) })} /></Campo>
          <Campo etiqueta="Color" className="w-[80px]"><input type="color" className="field h-[42px]! p-1!" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></Campo>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={f.cruza_dia} onChange={(e) => setF({ ...f, cruza_dia: e.target.checked })} /> Turno noche</label>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label>
          <button type="submit" className="btn btn-primary" disabled={mut.isPending}>Guardar turno</button>
          <div className="w-full"><ErrorForm texto={err} /></div>
        </form>
      )}
    </section>
  );
}

// ── Horario fijo semanal ────────────────────────────────────────────────────
/**
 * Asignar (masivo), editar (un trabajador: se precarga su horario y su fecha de inicio;
 * guardar con la misma fecha lo reemplaza) o quitar el horario fijo desde una fecha.
 */
function AsignarModal({ elegidos, turnos, inicial, quitar = false, onCerrar, onHecho }) {
  const [desde, setDesde] = useState(inicial?.desde ?? hoyIso());
  const [dias, setDias] = useState(inicial?.dias ?? { lun: '', mar: '', mie: '', jue: '', vie: '', sab: '', dom: '' });
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia((c) => api.asignarHorario(c));
  const activos = turnos.filter((h) => h.ind_activo === 'S');

  return (
    <Modal titulo={quitar ? 'Quitar horario fijo' : inicial ? 'Editar horario fijo' : 'Asignar horario fijo'}
      descripcion={elegidos.length === 1 ? nombrePersona(elegidos[0].nombre_completo) : `${elegidos.length} trabajador(es)`} onCerrar={onCerrar} ancho="max-w-2xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={mut.isPending}
          onClick={() => { setErr(''); mut.mutate({ personal: elegidos.map((p) => ({ empresa: p.empresa, cod: p.cod_personal })), desde, ...(quitar ? { quitar: true } : { dias }) },
            { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : quitar ? 'Quitar horario' : 'Guardar'}
        </button>
      </>}>
      <div className="flex flex-col gap-4">
        {quitar && <p className="text-sm">El horario deja de regir desde la fecha indicada (el actual se cierra el día anterior). Los días siguientes quedan <b>sin horario</b>.</p>}
        <Campo etiqueta={quitar ? 'Sin horario desde' : 'Rige desde'} className="w-[180px]" ayuda={quitar ? undefined : inicial ? 'Con la misma fecha se reemplaza; con otra, el anterior se cierra el día previo' : 'El horario anterior se cierra el día previo'}>
          <input type="date" className="field" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </Campo>
        {!quitar && <>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
          {DIAS.map(([k, t]) => (
            <Campo key={k} etiqueta={t}>
              <select className="field" value={dias[k]} onChange={(e) => setDias({ ...dias, [k]: e.target.value })}>
                <option value="">Descanso</option>
                {activos.map((h) => <option key={h.cod_horario} value={h.cod_horario}>{h.cod_horario} · {h.hora_entrada}-{h.hora_salida}</option>)}
              </select>
            </Campo>
          ))}
        </div>
        <button type="button" className="btn btn-sm self-start" onClick={() => setDias((d) => ({ ...d, mar: d.lun, mie: d.lun, jue: d.lun, vie: d.lun }))}>Copiar lunes a martes–viernes</button>
        </>}
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}

function HorarioFijo({ turnos, onAviso }) {
  const { puede } = useAuth();
  const [filtro, setFiltro] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [elegidos, setElegidos] = useState({});
  const [modal, setModal] = useState(null);   // { elegidos, inicial?, quitar? }
  const lista = useHorarioPersonal({ filtro: filtro || undefined, q: q || undefined, page, per_page: 50 });
  const filas = lista.data?.data ?? [];
  const porCod = Object.fromEntries(turnos.map((h) => [h.cod_horario, h]));
  const clave = (p) => `${p.empresa}|${p.cod_personal}`;
  const todos = filas.length > 0 && filas.every((p) => elegidos[clave(p)]);

  return (
    <section className="glass min-w-0 py-2" aria-label="Horario fijo">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-3 pb-3">
        <h2 className="flex-[1_1_200px] text-[16px] font-extrabold">Horario fijo semanal</h2>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <input className="field min-w-[220px]" type="search" placeholder="Nombre, DNI, área o cargo" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="btn">Buscar</button>
        </form>
        <Segmentado etiqueta="Filtro" valor={filtro} onCambio={(v) => { setFiltro(v); setPage(1); }}
          opciones={[{ valor: '', texto: 'Todos', total: lista.data?.meta?.conteos?.todos }, { valor: 'SIN_HORARIO', texto: 'Sin horario', total: lista.data?.meta?.conteos?.sin_horario },
            { valor: 'CON_HORARIO', texto: 'Con horario', total: lista.data?.meta?.conteos?.con_horario }]} />
        {puede('asistencia.gestionar') && (
          <button type="button" className="btn btn-primary" disabled={!Object.keys(elegidos).length || !turnos.length} onClick={() => setModal({ elegidos: Object.values(elegidos) })}>
            Asignar horario ({Object.keys(elegidos).length})
          </button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="tbl min-w-[900px]">
          <thead>
            <tr>
              <th scope="col" className="pl-5! w-8"><input type="checkbox" aria-label="Elegir todos" checked={todos}
                onChange={(e) => setElegidos((s) => { const n = { ...s }; filas.forEach((p) => { if (e.target.checked) n[clave(p)] = p; else delete n[clave(p)]; }); return n; })} /></th>
              <th scope="col">Trabajador</th><th scope="col">Área / cargo</th>
              {DIAS.map(([k, t]) => <th key={k} scope="col" className="text-center">{t}</th>)}
              <th scope="col">Desde</th>
              <th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {lista.isPending && <tr><td colSpan={12} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
            {filas.map((p) => (
              <tr key={clave(p)}>
                <td className="pl-5!"><input type="checkbox" aria-label={`Elegir ${p.nombre_completo}`} checked={Boolean(elegidos[clave(p)])}
                  onChange={(e) => setElegidos((s) => { const n = { ...s }; if (e.target.checked) n[clave(p)] = p; else delete n[clave(p)]; return n; })} /></td>
                <td className="text-[13px]"><b>{nombrePersona(p.nombre_completo)}</b><div className="text-xs text-gris">{nombreEmpresa(p.empresa_nombre)} · cód. {p.cod_personal}</div></td>
                <td className="text-xs">{nombrePersona(p.area ?? '')}<div className="text-gris">{nombrePersona(p.cargo ?? '')}</div></td>
                {DIAS.map(([k]) => <td key={k} className="text-center">{p.asignacion_id ? <Chip h={porCod[p[k]]} cod={p[k]} /> : <span className="text-xs text-gris">—</span>}</td>)}
                <td className="text-xs">{p.asignacion_id ? fecha(p.fec_desde) : <span className="font-semibold text-aviso">Sin horario</span>}</td>
                <td className="pr-5! whitespace-nowrap">
                  {puede('asistencia.gestionar') && (
                    <>
                      <button type="button" className="btn btn-sm" disabled={!turnos.length}
                        onClick={() => setModal({ elegidos: [p], inicial: p.asignacion_id
                          ? { desde: String(p.fec_desde).slice(0, 10), dias: Object.fromEntries(DIAS.map(([k]) => [k, p[k] ?? ''])) } : undefined })}>
                        {p.asignacion_id ? 'Editar' : 'Asignar'}
                      </button>
                      {p.asignacion_id && <button type="button" className="btn btn-sm btn-peligro ml-1" onClick={() => setModal({ elegidos: [p], quitar: true })}>Quitar</button>}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !filas.length && <Vacio texto="No hay personal con estos filtros." />}
      <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      {modal && <AsignarModal elegidos={modal.elegidos} inicial={modal.inicial} quitar={modal.quitar} turnos={turnos} onCerrar={() => setModal(null)}
        onHecho={(m) => { setModal(null); setElegidos({}); onAviso({ tipo: 'ok', texto: m }); }} />}
    </section>
  );
}

// ── Rol mensual ─────────────────────────────────────────────────────────────
function RolMensual({ turnos, periodo, onAviso }) {
  const { puede } = useAuth();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [cambios, setCambios] = useState({});        // "emp|cod|fecha" → { tipo, horario }
  const [pincel, setPincel] = useState('D');         // código de turno, D (descanso) o X (horario fijo)
  const [err, setErr] = useState('');
  const { desde, hasta } = rangoPeriodo(periodo);
  const dias = diasDelRango(desde, hasta);
  const lista = useHorarioPersonal({ filtro: 'CON_HORARIO', q: q || undefined, page, per_page: 15, fecha: desde });
  const personas = lista.data?.data ?? [];
  const ids = useMemo(() => personas.map((p) => ({ empresa: p.empresa, cod: p.cod_personal })), [personas]);
  const rol = useRol(ids, desde, hasta);
  const porCod = Object.fromEntries(turnos.map((h) => [h.cod_horario, h]));
  const rolMap = Object.fromEntries((rol.data ?? []).map((r) => [`${r.empresa}|${r.cod_personal}|${r.fecha.slice(0, 10)}`, r]));
  const guardar = useAccionAsistencia((celdas) => api.guardarRol(celdas));
  const gestiona = puede('asistencia.gestionar');

  function pintar(p, d) {
    if (!gestiona) return;
    const k = `${p.empresa}|${p.cod_personal}|${d}`;
    setCambios((c) => ({ ...c, [k]: pincel === 'D' ? { tipo: 'D' } : pincel === 'X' ? { tipo: 'X' } : { tipo: 'T', horario: pincel } }));
  }

  return (
    <section className="glass min-w-0 py-2" aria-label="Rol mensual">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-3 pb-2">
        <h2 className="flex-[1_1_200px] text-[16px] font-extrabold">Rol mensual <span className="text-sm font-normal text-gris">({fecha(desde)} – {fecha(hasta)})</span></h2>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <input className="field min-w-[200px]" type="search" placeholder="Nombre, área o cargo" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="btn">Buscar</button>
        </form>
      </div>
      {gestiona && (
        <div className="flex flex-wrap items-center gap-2 px-5 pb-3 text-[13px]">
          <span className="label">Pincel:</span>
          {turnos.filter((h) => h.ind_activo === 'S').map((h) => (
            <button key={h.cod_horario} type="button" aria-pressed={pincel === h.cod_horario} onClick={() => setPincel(h.cod_horario)}
              className={`rounded-lg border px-2 py-1 ${pincel === h.cod_horario ? 'border-rojo' : 'border-linea'}`}><Chip h={h} cod={h.cod_horario} /></button>
          ))}
          <button type="button" aria-pressed={pincel === 'D'} onClick={() => setPincel('D')} className={`rounded-lg border px-2 py-1 text-xs font-bold ${pincel === 'D' ? 'border-rojo' : 'border-linea'}`}>Descanso</button>
          <button type="button" aria-pressed={pincel === 'X'} onClick={() => setPincel('X')} className={`rounded-lg border px-2 py-1 text-xs font-bold ${pincel === 'X' ? 'border-rojo' : 'border-linea'}`}>Usar horario fijo</button>
          <span className="flex-1 text-xs text-gris">Elija un pincel y haga clic en los días. Solo se muestra personal con horario fijo.</span>
          <button type="button" className="btn btn-sm" disabled={!Object.keys(cambios).length} onClick={() => setCambios({})}>Descartar</button>
          <button type="button" className="btn btn-sm btn-primary" disabled={!Object.keys(cambios).length || guardar.isPending}
            onClick={() => {
              setErr('');
              const celdas = Object.entries(cambios).map(([k, v]) => { const [empresa, cod, f] = k.split('|'); return { empresa, cod, fecha: f, ...v }; });
              guardar.mutate(celdas, { onSuccess: (r) => { setCambios({}); onAviso({ tipo: 'ok', texto: r.message }); }, onError: (x) => setErr(mensajeError(x)) });
            }}>
            {guardar.isPending ? 'Guardando…' : `Guardar rol (${Object.keys(cambios).length})`}
          </button>
        </div>
      )}
      <div className="px-5"><ErrorForm texto={err} /></div>
      <div className="overflow-x-auto">
        <table className="w-max min-w-full border-collapse text-[12px]">
          <thead>
            <tr className="text-[11px] text-gris">
              <th scope="col" className="sticky left-0 z-10 min-w-[210px] bg-white/95 px-4 py-2 text-left">Trabajador</th>
              {dias.map((d) => { const f = new Date(`${d}T00:00:00`); return (
                <th key={d} scope="col" className={`w-[42px] min-w-[42px] border-l border-linea/60 text-center ${f.getDay() === 0 ? 'text-rojo-texto' : ''}`}>{DIAS_SEMANA[f.getDay()]}<br /><span className="text-tinta">{f.getDate()}</span></th>
              ); })}
            </tr>
          </thead>
          <tbody>
            {personas.map((p) => (
              <tr key={`${p.empresa}|${p.cod_personal}`} className="border-t border-linea/60">
                <th scope="row" className="sticky left-0 z-10 bg-white/95 px-4 py-1 text-left font-normal">
                  <div className="font-bold leading-tight">{nombrePersona(p.nombre_completo)}</div>
                  <div className="text-[11px] text-gris">{nombrePersona(p.area ?? '')}</div>
                </th>
                {dias.map((d) => {
                  const k = `${p.empresa}|${p.cod_personal}|${d}`;
                  const c = cambios[k];
                  const r = rolMap[k];
                  const fijo = p[DOW_CLAVE[new Date(`${d}T00:00:00`).getDay()]];
                  // Efectivo: cambio pendiente → rol guardado → horario fijo
                  const ef = c ? (c.tipo === 'X' ? { cod: fijo, rol: false } : { cod: c.tipo === 'D' ? null : c.horario, rol: true })
                    : r ? { cod: r.tip_dia === 'D' ? null : r.cod_horario, rol: true } : { cod: fijo, rol: false };
                  return (
                    <td key={d} className="border-l border-linea/60 p-0.5 text-center">
                      <button type="button" onClick={() => pintar(p, d)} disabled={!gestiona}
                        className={`w-full rounded-md py-1 ${ef.rol ? 'ring-1 ring-rojo/40' : ''} ${c ? 'bg-aviso/10' : ''}`}
                        title={ef.rol ? 'Rol del día (reemplaza al fijo)' : 'Horario fijo'}>
                        <Chip h={porCod[ef.cod]} cod={ef.cod} chico />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !personas.length && <Vacio texto="Primero asigne el horario fijo; el rol ajusta días puntuales." />}
      <Paginacion meta={lista.data?.meta} onPagina={setPage} />
    </section>
  );
}

export default function HorariosTab({ periodo, onAviso }) {
  const [vista, setVista] = useState('fijo');
  const turnos = useHorarios().data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <p className="glass-soft px-4 py-2.5 text-[13px]">
        Los horarios y turnos se guardan solo en las tablas del módulo de asistencia. <b>No se escribe nada en planilla</b> hasta que RR.HH. verifique el tareo.
      </p>
      <Segmentado etiqueta="Horarios" valor={vista} onCambio={setVista}
        opciones={[{ valor: 'turnos', texto: 'Turnos' }, { valor: 'fijo', texto: 'Horario fijo' }, { valor: 'rol', texto: 'Rol mensual' }]} />
      {vista === 'turnos' && <Turnos onAviso={onAviso} />}
      {vista === 'fijo' && <HorarioFijo turnos={turnos} onAviso={onAviso} />}
      {vista === 'rol' && <RolMensual key={periodo} turnos={turnos} periodo={periodo} onAviso={onAviso} />}
    </div>
  );
}
