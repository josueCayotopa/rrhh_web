import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/asistencia';
import { useAuth } from '../../../context/AuthContext';
import { useEmpresas } from '../../../context/EmpresaContext';
import { fecha, fechaHora, hoyIso, nombreEmpresa, nombrePersona } from '../../../lib/format';
import { rangoPeriodo } from '../constantes';
import { useAccionAsistencia, useCondiciones, useFeriados, useJustificaciones, useRelojes } from '../hooks/useAsistencia';

/** Tipos de justificación (PLA_ASIS_JUSTIFICACION) y cómo cuentan en el tareo. */
export const TIPOS_JUS = {
  CUMPLEANOS: { texto: 'Cumpleaños', ayuda: 'Medio día. Dentro de las 2 semanas antes o después; si cae en descanso o feriado, elija otro día.', badge: 'badge-info' },
  DESCANSO_MEDICO: { texto: 'Descanso médico', ayuda: 'Va a la columna de descanso médico.', badge: 'badge-info' },
  PERMISO: { texto: 'Permiso', ayuda: 'Día de permiso; marque medio día si trabajó la otra mitad.', badge: 'badge-info' },
  COMPENSACION: { texto: 'Compensación', ayuda: 'Descanso a cambio de horas extra: es pagado, cuenta como trabajado.', badge: 'badge-ok' },
  COMISION: { texto: 'Comisión / trabajo fuera', ayuda: 'Capacitación o trabajo fuera de la sede: cuenta como trabajado.', badge: 'badge-ok' },
  SUSPENSION: { texto: 'Suspensión', ayuda: 'No remunerado (columna NR).', badge: 'badge-error' },
  LICENCIA_SIN_GOCE: { texto: 'Licencia sin goce', ayuda: 'No remunerado (columna NR).', badge: 'badge-error' },
};

const SECCIONES = [
  { valor: 'justificaciones', texto: 'Justificaciones' },
  { valor: 'condiciones', texto: 'Exonerados y lactancia' },
  { valor: 'feriados', texto: 'Feriados' },
];

/** Busca un trabajador activo (de las empresas elegidas) para justificar o asignar condición. */
function BuscarTrabajador({ onElegir }) {
  const { seleccionadas } = useEmpresas();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const res = useQuery({
    queryKey: ['asistencia', 'buscar-trabajador', seleccionadas, q],
    queryFn: () => api.getHorarioPersonal(seleccionadas, { q, per_page: 8 }),
    enabled: q.length >= 2,
  });
  const filas = res.data?.data ?? [];
  return (
    <div className="flex flex-col gap-2">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); }}>
        <input className="field flex-1" type="search" placeholder="Nombre, DNI o código" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
        <button type="submit" className="btn">Buscar</button>
      </form>
      {res.isFetching && <span className="skeleton h-8 w-full" />}
      {q.length >= 2 && !res.isFetching && !filas.length && <p className="text-sm text-gris">Sin resultados.</p>}
      <div className="flex flex-col gap-1">
        {filas.map((p) => (
          <button key={`${p.empresa}|${p.cod_personal}`} type="button" className="btn btn-sm justify-start text-left" onClick={() => onElegir(p)}>
            <b>{nombrePersona(p.nombre_completo)}</b>
            <span className="text-xs text-gris">{nombreEmpresa(p.empresa_nombre)} · cód. {p.cod_personal}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Registrar una justificación con motivo obligatorio. Se usa también desde el tareo (día preseleccionado). */
export function JustificarModal({ inicial, onCerrar, onHecho }) {
  const [persona, setPersona] = useState(inicial?.persona ?? null);
  const [tipo, setTipo] = useState(inicial?.tipo ?? 'PERMISO');
  const [desde, setDesde] = useState(inicial?.desde ?? hoyIso());
  const [hasta, setHasta] = useState(inicial?.desde ?? hoyIso());
  const [medio, setMedio] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia((c) => api.guardarJustificacion(c));
  const unDia = tipo === 'CUMPLEANOS' || medio;

  function guardar() {
    setErr('');
    mut.mutate({
      empresa: persona.empresa, cod_personal: persona.cod_personal, tipo, desde,
      hasta: unDia ? desde : hasta, medio_dia: tipo === 'PERMISO' && medio, motivo: motivo.trim(),
    }, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) });
  }

  return (
    <Modal titulo="Justificar días" descripcion={persona ? `${nombrePersona(persona.nombre_completo)} · ${nombreEmpresa(persona.empresa_nombre ?? persona.empresa)}` : 'Elija al trabajador'}
      onCerrar={onCerrar} ancho="max-w-2xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!persona || motivo.trim().length < 3 || mut.isPending} onClick={guardar}>
          {mut.isPending ? 'Guardando…' : 'Registrar'}
        </button>
      </>}>
      <div className="flex flex-col gap-4">
        {!persona ? <BuscarTrabajador onElegir={setPersona} /> : (
          <>
            <Campo etiqueta="Tipo" ayuda={TIPOS_JUS[tipo].ayuda}>
              <select className="field" value={tipo} onChange={(e) => { setTipo(e.target.value); setMedio(false); }}>
                {Object.entries(TIPOS_JUS).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
              </select>
            </Campo>
            <div className="flex flex-wrap items-end gap-3">
              <Campo etiqueta={unDia ? 'Fecha' : 'Desde'} className="w-[170px]">
                <input type="date" className="field" value={desde} onChange={(e) => { setDesde(e.target.value); if (hasta < e.target.value) setHasta(e.target.value); }} />
              </Campo>
              {!unDia && (
                <Campo etiqueta="Hasta" className="w-[170px]">
                  <input type="date" className="field" min={desde} value={hasta} onChange={(e) => setHasta(e.target.value)} />
                </Campo>
              )}
              {tipo === 'PERMISO' && (
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input type="checkbox" checked={medio} onChange={(e) => setMedio(e.target.checked)} /> Medio día
                </label>
              )}
            </div>
            <Campo etiqueta="Motivo (obligatorio)">
              <textarea className="field min-h-[80px]" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej.: Certificado médico del 03/11 · Compensa horas extra de octubre · Día por cumpleaños (04/02 cayó domingo)" />
            </Campo>
            {!inicial?.persona && <button type="button" className="btn btn-sm self-start" onClick={() => setPersona(null)}>Cambiar trabajador</button>}
          </>
        )}
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}

function AnularModal({ fila, onCerrar, onHecho }) {
  const [motivo, setMotivo] = useState('');
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia(() => api.anularJustificacion(fila.empresa, fila.id, motivo.trim()));
  return (
    <Modal titulo="Anular justificación" descripcion={`${nombrePersona(fila.nombre_completo)} · ${TIPOS_JUS[fila.tipo]?.texto ?? fila.tipo} · ${fecha(fila.fec_desde)}`} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-peligro" disabled={motivo.trim().length < 3 || mut.isPending}
          onClick={() => { setErr(''); mut.mutate(undefined, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Anulando…' : 'Anular'}
        </button>
      </>}>
      <Campo etiqueta="Motivo de la anulación">
        <input className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} autoFocus />
      </Campo>
      <ErrorForm texto={err} />
    </Modal>
  );
}

function Justificaciones({ periodo, onAviso }) {
  const { puede } = useAuth();
  const { desde, hasta } = rangoPeriodo(periodo);
  const [tipo, setTipo] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [anuladas, setAnuladas] = useState(false);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);   // 'nueva' | { anular: fila }
  const lista = useJustificaciones({ desde, hasta, tipo: tipo || undefined, q: q || undefined, anuladas: anuladas ? 1 : undefined, page, per_page: 25 });
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};
  const hecho = (m) => { setModal(null); onAviso({ tipo: 'ok', texto: m }); };

  return (
    <section className="glass min-w-0 py-2" aria-label="Justificaciones">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-3 pb-3">
        <div className="flex-[1_1_240px]">
          <h2 className="text-[16px] font-extrabold">Justificaciones del período</h2>
          <p className="text-xs text-gris">{fecha(desde)} al {fecha(hasta)} · llenado manual con motivo obligatorio. Se aplican en la vista previa del tareo.</p>
        </div>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <input className="field min-w-[200px]" type="search" placeholder="Nombre, DNI o código" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="btn">Buscar</button>
        </form>
        {puede('asistencia.gestionar') && <button type="button" className="btn btn-primary" onClick={() => setModal('nueva')}>Justificar días</button>}
      </div>
      <div className="flex flex-wrap items-center gap-3 overflow-x-auto px-5 pb-3">
        <Segmentado etiqueta="Tipo" valor={tipo} onCambio={(v) => { setTipo(v); setPage(1); }}
          opciones={[{ valor: '', texto: 'Todas', total: c.todos }, ...Object.entries(TIPOS_JUS).map(([k, v]) => ({ valor: k, texto: v.texto, total: c[k.toLowerCase()] }))]} />
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={anuladas} onChange={(e) => { setAnuladas(e.target.checked); setPage(1); }} /> Incluir anuladas</label>
      </div>
      {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
      <div className="overflow-x-auto">
        <table className="tbl min-w-[860px]">
          <thead><tr>
            <th scope="col" className="pl-5!">Trabajador</th><th scope="col">Tipo</th><th scope="col">Fechas</th>
            <th scope="col">Motivo</th><th scope="col">Registró</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th>
          </tr></thead>
          <tbody>
            {lista.isPending && <tr><td colSpan={6} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
            {filas.map((j) => (
              <tr key={`${j.empresa}|${j.id}`} className={j.ind_anulada === 'S' ? 'opacity-55' : ''}>
                <td className="pl-5! text-[13px]"><b>{nombrePersona(j.nombre_completo)}</b><div className="text-xs text-gris">{nombreEmpresa(j.empresa_nombre)} · cód. {j.cod_personal}</div></td>
                <td><span className={`badge ${TIPOS_JUS[j.tipo]?.badge ?? 'badge-neutro'}`}>{TIPOS_JUS[j.tipo]?.texto ?? j.tipo}</span>
                  {j.ind_medio_dia === 'S' && <div className="text-xs text-gris">Medio día</div>}</td>
                <td className="text-[13px] tabular-nums">{fecha(j.fec_desde)}{j.dias > 1 ? ` al ${fecha(j.fec_hasta)}` : ''}<div className="text-xs text-gris">{j.dias} día(s)</div></td>
                <td className="max-w-[320px] text-[13px]">{j.motivo}
                  {j.ind_anulada === 'S' && <div className="text-xs text-rojo-texto">Anulada por {j.cod_usuario_anula}: {j.motivo_anula}</div>}</td>
                <td className="text-xs text-gris">{j.cod_usuario}<div>{fechaHora(j.fec_registro)}</div></td>
                <td className="pr-5!">{puede('asistencia.gestionar') && j.ind_anulada !== 'S' &&
                  <button type="button" className="btn btn-sm btn-peligro" onClick={() => setModal({ anular: j })}>Anular</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !filas.length && <Vacio texto="No hay justificaciones en este período." />}
      <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      {modal === 'nueva' && <JustificarModal onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.anular && <AnularModal fila={modal.anular} onCerrar={() => setModal(null)} onHecho={hecho} />}
    </section>
  );
}

const CONDICIONES = {
  EXONERADO: { texto: 'Exonerado de marcación', ayuda: 'Personal de confianza: no marca; sin faltas, tardanzas ni horas extra. Sin horario, cuenta lunes a sábado.' },
  LACTANCIA: { texto: 'Hora de lactancia', ayuda: '1 hora diaria hasta que el hijo cumpla 1 año: tiempo efectivo, sin tardanza ni descuento.' },
};

function CondicionModal({ inicial, onCerrar, onHecho }) {
  const [persona, setPersona] = useState(inicial?.persona ?? null);
  const [tipo, setTipo] = useState(inicial?.tipo ?? 'EXONERADO');
  const [desde, setDesde] = useState(inicial?.desde ?? hoyIso());
  const [hasta, setHasta] = useState(inicial?.hasta ?? '');
  const [obs, setObs] = useState(inicial?.obs ?? '');
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia((c) => api.guardarCondicion(c));
  const falta = !persona || (tipo === 'LACTANCIA' && !hasta);

  return (
    <Modal titulo={inicial?.id ? 'Editar condición' : 'Nueva condición'} descripcion={persona ? nombrePersona(persona.nombre_completo) : 'Elija al trabajador'} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={falta || mut.isPending}
          onClick={() => { setErr(''); mut.mutate({ empresa: persona.empresa, cod_personal: persona.cod_personal, id: inicial?.id, tipo, desde, hasta: hasta || null, obs: obs || null },
            { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </>}>
      <div className="flex flex-col gap-4">
        {!persona ? <BuscarTrabajador onElegir={setPersona} /> : (
          <>
            <Campo etiqueta="Condición" ayuda={CONDICIONES[tipo].ayuda}>
              <select className="field" value={tipo} onChange={(e) => setTipo(e.target.value)} disabled={Boolean(inicial?.id)}>
                {Object.entries(CONDICIONES).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
              </select>
            </Campo>
            <div className="flex flex-wrap gap-3">
              <Campo etiqueta="Desde" className="w-[170px]"><input type="date" className="field" value={desde} onChange={(e) => setDesde(e.target.value)} /></Campo>
              <Campo etiqueta={tipo === 'LACTANCIA' ? 'Hasta (el hijo cumple 1 año)' : 'Hasta (opcional)'} className="w-[210px]">
                <input type="date" className="field" min={desde} value={hasta} onChange={(e) => setHasta(e.target.value)} />
              </Campo>
            </div>
            <Campo etiqueta="Observación"><input className="field" maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej.: Gerente de sede · Hijo nacido el 02/03/2026" /></Campo>
          </>
        )}
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}

function Condiciones({ onAviso }) {
  const { puede } = useAuth();
  const [tipo, setTipo] = useState('');
  const [vigentes, setVigentes] = useState(true);
  const [modal, setModal] = useState(null);
  const lista = useCondiciones({ tipo: tipo || undefined, vigentes: vigentes ? 1 : 0, per_page: 100 });
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};
  const quitar = useAccionAsistencia((f) => api.quitarCondicion(f.empresa, f.id));
  const hecho = (m) => { setModal(null); onAviso({ tipo: 'ok', texto: m }); };

  return (
    <section className="glass min-w-0 py-2" aria-label="Exonerados y lactancia">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-3 pb-3">
        <div className="flex-[1_1_240px]">
          <h2 className="text-[16px] font-extrabold">Exonerados de marcación y hora de lactancia</h2>
          <p className="text-xs text-gris">Condiciones por trabajador con vigencia; el tareo las aplica día por día.</p>
        </div>
        <Segmentado etiqueta="Condición" valor={tipo} onCambio={setTipo}
          opciones={[{ valor: '', texto: 'Todas', total: c.todos }, { valor: 'EXONERADO', texto: 'Exonerados', total: c.exonerado }, { valor: 'LACTANCIA', texto: 'Lactancia', total: c.lactancia }]} />
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={vigentes} onChange={(e) => setVigentes(e.target.checked)} /> Solo vigentes</label>
        {puede('asistencia.gestionar') && <button type="button" className="btn btn-primary" onClick={() => setModal({})}>Agregar</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="tbl min-w-[780px]">
          <thead><tr><th scope="col" className="pl-5!">Trabajador</th><th scope="col">Condición</th><th scope="col">Vigencia</th><th scope="col">Observación</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {lista.isPending && <tr><td colSpan={5} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
            {filas.map((f) => (
              <tr key={`${f.empresa}|${f.id}`} className={f.ind_activo === 'S' ? '' : 'opacity-55'}>
                <td className="pl-5! text-[13px]"><b>{nombrePersona(f.nombre_completo)}</b><div className="text-xs text-gris">{nombreEmpresa(f.empresa_nombre)} · {nombrePersona(f.cargo ?? '')}</div></td>
                <td><span className={`badge ${f.tipo === 'EXONERADO' ? 'badge-info' : 'badge-ok'}`}>{CONDICIONES[f.tipo]?.texto ?? f.tipo}</span></td>
                <td className="text-[13px] tabular-nums">{fecha(f.fec_desde)} – {f.fec_hasta ? fecha(f.fec_hasta) : 'sin fin'}</td>
                <td className="text-[13px]">{f.obs}</td>
                <td className="pr-5! whitespace-nowrap">{puede('asistencia.gestionar') && f.ind_activo === 'S' && <>
                  <button type="button" className="btn btn-sm" onClick={() => setModal({ id: f.id, persona: f, tipo: f.tipo, desde: String(f.fec_desde).slice(0, 10), hasta: f.fec_hasta ? String(f.fec_hasta).slice(0, 10) : '', obs: f.obs ?? '' })}>Editar</button>
                  <button type="button" className="btn btn-sm btn-peligro ml-1" disabled={quitar.isPending}
                    onClick={() => quitar.mutate(f, { onSuccess: (r) => onAviso({ tipo: 'ok', texto: r.message }), onError: (x) => onAviso({ tipo: 'error', texto: mensajeError(x) }) })}>Quitar</button>
                </>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !filas.length && <Vacio texto="No hay trabajadores con estas condiciones." />}
      {modal && <CondicionModal inicial={modal.persona ? modal : undefined} onCerrar={() => setModal(null)} onHecho={hecho} />}
    </section>
  );
}

const ALCANCES = { NACIONAL: 'Nacional', EMPRESA: 'Empresa', SEDE: 'Sede' };

function Feriados({ onAviso }) {
  const { puede } = useAuth();
  const { empresas } = useEmpresas();
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [form, setForm] = useState({ fecha: '', descripcion: '', alcance: 'NACIONAL', empresa: '', cod_reloj: '' });
  const [err, setErr] = useState('');
  const lista = useFeriados(anio);
  const relojes = useRelojes();
  const guardar = useAccionAsistencia((c) => api.guardarFeriado(c));
  const filas = lista.data ?? [];

  function enviar(cuerpo, limpiar) {
    setErr('');
    guardar.mutate(cuerpo, {
      onSuccess: (r) => { onAviso({ tipo: 'ok', texto: r.message }); if (limpiar) setForm({ ...form, fecha: '', descripcion: '' }); },
      onError: (x) => setErr(mensajeError(x)),
    });
  }

  return (
    <section className="glass min-w-0 py-2" aria-label="Feriados">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-3 pb-3">
        <div className="flex-[1_1_240px]">
          <h2 className="text-[16px] font-extrabold">Calendario de feriados</h2>
          <p className="text-xs text-gris">Nacionales para todas las empresas; regionales o no laborables por empresa o por sede (personal enlazado a ese reloj).</p>
        </div>
        <Campo etiqueta="Año" className="w-[110px]">
          <select className="field" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {[anio - 1, anio, anio + 1].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </Campo>
      </div>
      {puede('asistencia.gestionar') && (
        <form className="flex flex-wrap items-end gap-3 border-y border-linea px-5 py-3" onSubmit={(e) => { e.preventDefault(); enviar(form, true); }}>
          <Campo etiqueta="Fecha" className="w-[160px]"><input type="date" className="field" required value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></Campo>
          <Campo etiqueta="Nombre" className="flex-[1_1_200px]"><input className="field" required maxLength={150} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Ej.: Aniversario de Jaén" /></Campo>
          <Campo etiqueta="Alcance" className="w-[140px]">
            <select className="field" value={form.alcance} onChange={(e) => setForm({ ...form, alcance: e.target.value })}>
              {Object.entries(ALCANCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Campo>
          {form.alcance === 'EMPRESA' && (
            <Campo etiqueta="Empresa" className="w-[220px]">
              <select className="field" required value={form.empresa} onChange={(e) => setForm({ ...form, empresa: e.target.value })}>
                <option value="">Elija…</option>
                {empresas.map((e) => <option key={e.empresa} value={e.empresa}>{nombreEmpresa(e.empresa_nombre ?? e.empresa)}</option>)}
              </select>
            </Campo>
          )}
          {form.alcance === 'SEDE' && (
            <Campo etiqueta="Sede (reloj)" className="w-[220px]">
              <select className="field" required value={form.cod_reloj} onChange={(e) => setForm({ ...form, cod_reloj: e.target.value })}>
                <option value="">Elija…</option>
                {(relojes.data ?? []).map((r) => <option key={r.cod_reloj} value={r.cod_reloj}>{r.des_reloj}</option>)}
              </select>
            </Campo>
          )}
          <button type="submit" className="btn btn-primary" disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Agregar feriado'}</button>
          <ErrorForm texto={err} />
        </form>
      )}
      <div className="overflow-x-auto">
        <table className="tbl min-w-[640px]">
          <thead><tr><th scope="col" className="pl-5!">Fecha</th><th scope="col">Feriado</th><th scope="col">Alcance</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {lista.isPending && <tr><td colSpan={4} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
            {filas.map((f) => (
              <tr key={`${f.fecha}|${f.alcance}|${f.cod_reloj ?? ''}|${f.empresa ?? ''}`}>
                <td className="pl-5! tabular-nums">{fecha(f.fecha)}</td>
                <td className="font-semibold">{f.descripcion}</td>
                <td className="text-[13px]">{ALCANCES[f.alcance]}{f.alcance === 'EMPRESA' ? ` · ${nombreEmpresa(f.empresa_nombre)}` : ''}{f.alcance === 'SEDE' ? ` · ${f.des_reloj ?? f.cod_reloj}` : ''}</td>
                <td className="pr-5!">{puede('asistencia.gestionar') &&
                  <button type="button" className="btn btn-sm btn-peligro" disabled={guardar.isPending}
                    onClick={() => enviar({ fecha: String(f.fecha).slice(0, 10), alcance: f.alcance, empresa: f.empresa, cod_reloj: f.cod_reloj, quitar: true }, false)}>Quitar</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !filas.length && <Vacio texto={`No hay feriados registrados para ${anio}.`} />}
    </section>
  );
}

/** Reglas de RR.HH. aplicadas al tareo: justificaciones manuales, exonerados / lactancia y feriados. */
export default function ReglasTab({ periodo, onAviso }) {
  const [seccion, setSeccion] = useState('justificaciones');
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto"><Segmentado etiqueta="Reglas" valor={seccion} onCambio={setSeccion} opciones={SECCIONES} /></div>
      {seccion === 'justificaciones' && <Justificaciones periodo={periodo} onAviso={onAviso} />}
      {seccion === 'condiciones' && <Condiciones onAviso={onAviso} />}
      {seccion === 'feriados' && <Feriados onAviso={onAviso} />}
    </div>
  );
}
