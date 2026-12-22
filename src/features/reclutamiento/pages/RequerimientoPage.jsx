import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { Aviso, Campo, Dato, ErrorForm, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/reclutamiento';
import { useAuth } from '../../../context/AuthContext';
import { fecha, fechaHora, moneda, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import {
  CONTRATOS, ESTADO_APR, ESTADOS_REQ, ETAPAS_APR, ETAPAS_POS, FUENTES, MOTIVOS_REEMPLAZO, RESULTADOS, TIPOS, TIPOS_ENTREVISTA,
} from '../constantes';
import { useAccionRec, useRequerimiento } from '../hooks/useReclutamiento';

/** Pide un texto (motivo/comentario) y ejecuta la acción. */
function TextoModal({ titulo, etiqueta, boton, peligro, opcional, accion, onCerrar, onHecho }) {
  const [t, setT] = useState('');
  const [err, setErr] = useState('');
  const mut = useAccionRec(() => accion(t.trim()));
  return (
    <Modal titulo={titulo} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className={`btn ${peligro ? 'btn-peligro' : 'btn-primary'}`} disabled={(!opcional && t.trim().length < 3) || mut.isPending}
          onClick={() => { setErr(''); mut.mutate(undefined, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : boton}
        </button>
      </>}>
      <Campo etiqueta={etiqueta}><textarea className="field" rows={3} maxLength={500} value={t} onChange={(e) => setT(e.target.value)} autoFocus /></Campo>
      <ErrorForm texto={err} />
    </Modal>
  );
}

function PostulanteModal({ empresa, idReq, inicial, onCerrar, onHecho }) {
  const [f, setF] = useState({
    dni: inicial?.dni ?? '', nombres: inicial?.nombres ?? '', apellidos: inicial?.apellidos ?? '', telefono: inicial?.telefono ?? '',
    email: inicial?.email ?? '', fuente: inicial?.fuente ?? 'BOLSA', pretension: inicial?.pretension ?? '', obs: inicial?.obs ?? '',
  });
  const [cv, setCv] = useState(null);
  const [err, setErr] = useState('');
  const mut = useAccionRec((fd) => api.guardarPostulante(empresa, idReq, inicial?.id, fd));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function guardar() {
    setErr('');
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) fd.append(k, v); });
    if (cv) fd.append('cv', cv);
    mut.mutate(fd, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) });
  }

  return (
    <Modal titulo={inicial ? 'Editar postulante' : 'Nuevo postulante'} onCerrar={onCerrar} ancho="max-w-2xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!f.dni.trim() || !f.nombres.trim() || !f.apellidos.trim() || mut.isPending} onClick={guardar}>
          {mut.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo etiqueta="DNI"><input className="field" maxLength={15} value={f.dni} onChange={set('dni')} /></Campo>
        <Campo etiqueta="Fuente">
          <select className="field" value={f.fuente} onChange={set('fuente')}>{Object.entries(FUENTES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Campo>
        <Campo etiqueta="Nombres"><input className="field" maxLength={100} value={f.nombres} onChange={set('nombres')} /></Campo>
        <Campo etiqueta="Apellidos"><input className="field" maxLength={150} value={f.apellidos} onChange={set('apellidos')} /></Campo>
        <Campo etiqueta="Teléfono"><input className="field" maxLength={30} value={f.telefono} onChange={set('telefono')} /></Campo>
        <Campo etiqueta="Correo"><input type="email" className="field" maxLength={150} value={f.email} onChange={set('email')} /></Campo>
        <Campo etiqueta="Pretensión salarial (S/)"><input type="number" min="0" step="0.01" className="field" value={f.pretension} onChange={set('pretension')} /></Campo>
        <Campo etiqueta={inicial?.tiene_cv ? 'Reemplazar CV (opcional)' : 'CV (PDF, Word o imagen, máx. 10 MB)'}>
          <input type="file" className="field" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(e) => setCv(e.target.files?.[0] ?? null)} />
        </Campo>
        <Campo etiqueta="Observación" className="sm:col-span-2"><textarea className="field" rows={2} maxLength={500} value={f.obs} onChange={set('obs')} /></Campo>
        <div className="sm:col-span-2"><ErrorForm texto={err} /></div>
      </div>
    </Modal>
  );
}

function EntrevistaModal({ empresa, postulante, inicial, onCerrar, onHecho }) {
  const ahora = new Date();
  const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [f, setF] = useState({
    fecha_hora: inicial?.fecha_hora ? String(inicial.fecha_hora).replace(' ', 'T').slice(0, 16) : local(ahora),
    tipo: inicial?.tipo ?? 'RRHH', modalidad: inicial?.modalidad ?? 'PRESENCIAL', entrevistador: inicial?.entrevistador ?? '',
    resultado: inicial?.resultado ?? 'PENDIENTE', puntaje: inicial?.puntaje ?? '', comentarios: inicial?.comentarios ?? '',
  });
  const [err, setErr] = useState('');
  const mut = useAccionRec((c) => api.guardarEntrevista(empresa, postulante.id, inicial?.id, c));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo={inicial ? 'Editar entrevista' : 'Programar / registrar entrevista'} descripcion={`${postulante.apellidos}, ${postulante.nombres}`} onCerrar={onCerrar} ancho="max-w-2xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!f.fecha_hora || mut.isPending}
          onClick={() => { setErr(''); mut.mutate({ ...f, fecha_hora: f.fecha_hora.replace('T', ' '), puntaje: f.puntaje === '' ? null : Number(f.puntaje) },
            { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo etiqueta="Fecha y hora"><input type="datetime-local" className="field" value={f.fecha_hora} onChange={set('fecha_hora')} /></Campo>
        <Campo etiqueta="Tipo"><select className="field" value={f.tipo} onChange={set('tipo')}>{Object.entries(TIPOS_ENTREVISTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo etiqueta="Modalidad"><select className="field" value={f.modalidad} onChange={set('modalidad')}><option value="PRESENCIAL">Presencial</option><option value="VIRTUAL">Virtual</option></select></Campo>
        <Campo etiqueta="Entrevistador"><input className="field" maxLength={150} value={f.entrevistador} onChange={set('entrevistador')} /></Campo>
        <Campo etiqueta="Resultado"><select className="field" value={f.resultado} onChange={set('resultado')}>{Object.entries(RESULTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo etiqueta="Puntaje (0 a 10)"><input type="number" min="0" max="10" step="0.5" className="field" value={f.puntaje} onChange={set('puntaje')} /></Campo>
        <Campo etiqueta="Comentarios" className="sm:col-span-2"><textarea className="field" rows={3} maxLength={1000} value={f.comentarios} onChange={set('comentarios')} /></Campo>
        <div className="sm:col-span-2"><ErrorForm texto={err} /></div>
      </div>
    </Modal>
  );
}

function OfertaModal({ empresa, postulante, req, onCerrar, onHecho }) {
  const [f, setF] = useState({ sueldo: req.sueldo_propuesto ?? postulante.pretension ?? '', fec_ingreso: req.fec_requerida ? String(req.fec_requerida).slice(0, 10) : '',
    tipo_contrato: req.tipo_contrato ?? 'A MODALIDAD', duracion_meses: 3, condiciones: '' });
  const [err, setErr] = useState('');
  const mut = useAccionRec((c) => api.guardarOferta(empresa, postulante.id, c));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo="Oferta laboral" descripcion={`${postulante.apellidos}, ${postulante.nombres}`} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!f.sueldo || !f.fec_ingreso || mut.isPending}
          onClick={() => { setErr(''); mut.mutate({ ...f, sueldo: Number(f.sueldo), duracion_meses: f.duracion_meses === '' ? null : Number(f.duracion_meses) },
            { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : 'Registrar oferta'}
        </button>
      </>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo etiqueta="Sueldo (S/)"><input type="number" min="0" step="0.01" className="field" value={f.sueldo} onChange={set('sueldo')} /></Campo>
        <Campo etiqueta="Fecha de ingreso"><input type="date" className="field" value={f.fec_ingreso} onChange={set('fec_ingreso')} /></Campo>
        <Campo etiqueta="Tipo de contrato"><select className="field" value={f.tipo_contrato} onChange={set('tipo_contrato')}>{CONTRATOS.map((c) => <option key={c} value={c}>{nombrePersona(c)}</option>)}</select></Campo>
        <Campo etiqueta="Duración (meses)"><input type="number" min="1" max="60" className="field" value={f.duracion_meses} onChange={set('duracion_meses')} /></Campo>
        <Campo etiqueta="Condiciones" className="sm:col-span-2"><textarea className="field" rows={3} maxLength={1000} value={f.condiciones} onChange={set('condiciones')} placeholder="Horario, beneficios, periodo de prueba…" /></Campo>
        <div className="sm:col-span-2"><ErrorForm texto={err} /></div>
      </div>
    </Modal>
  );
}

function ConfirmarModal({ titulo, texto, boton, accion, onCerrar, onHecho }) {
  const [err, setErr] = useState('');
  const mut = useAccionRec(accion);
  return (
    <Modal titulo={titulo} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={mut.isPending}
          onClick={() => { setErr(''); mut.mutate(undefined, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : boton}
        </button>
      </>}>
      <p className="text-sm">{texto}</p>
      <ErrorForm texto={err} />
    </Modal>
  );
}

/** Detalle de un requerimiento: aprobaciones, plazas, postulantes, entrevistas y oferta. */
export default function RequerimientoPage() {
  const { empresa, id } = useParams();
  const { puede } = useAuth();
  const gestionar = puede('reclutamiento.gestionar');
  const det = useRequerimiento(empresa, id);
  const [modal, setModal] = useState(null);
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    if (!aviso || aviso.tipo === 'error') return undefined;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  if (det.isPending) return <section className="glass p-6"><span className="skeleton block h-60 w-full" /></section>;
  if (det.isError) return <section className="glass p-6"><p role="alert" className="text-sm font-semibold text-rojo-texto">{mensajeError(det.error)}</p></section>;

  const { requerimiento: r, aprobaciones, plazas, postulantes, entrevistas, ofertas } = det.data;
  const est = ESTADOS_REQ[r.estado] ?? { texto: r.estado, badge: 'badge-neutro' };
  const enSeleccion = ['APROBADO', 'EN_SELECCION'].includes(r.estado);
  const cerrado = ['CUBIERTO', 'RECHAZADO', 'ANULADO'].includes(r.estado);
  const hecho = (m) => { setModal(null); setAviso({ tipo: 'ok', texto: m }); };
  const ofertaPend = (p) => ofertas.find((o) => o.id_postulante === p.id && o.estado === 'PENDIENTE');
  const nombre = (p) => `${p.apellidos}, ${p.nombres}`;

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-4 px-6 py-5">
        <div className="flex-[1_1_320px]">
          <nav aria-label="Ruta" className="text-[13px] font-medium text-gris">Contratación › <Link to="/reclutamiento" className="hover:underline">Reclutamiento</Link> › <span className="font-semibold text-tinta">{r.cod_req}</span></nav>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-tight">{nombrePersona(r.cargo ?? '')} <span className="text-gris">· {TIPOS[r.tipo]?.texto}</span></h1>
          <p className="mt-1 text-sm text-gris">{nombreEmpresa(r.empresa_nombre)} · {nombrePersona(r.area ?? '')} · {r.sucursal} · <span className={`badge ${est.badge}`}>{est.texto}</span></p>
        </div>
        {gestionar && r.estado === 'PEND_RRHH' && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-peligro" onClick={() => setModal({ tipo: 'rechazar' })}>Rechazar</button>
            <button type="button" className="btn btn-primary" onClick={() => setModal({ tipo: 'aprobar' })}><Icon name="check" size={16} /> Aprobar (RR.HH.)</button>
          </div>
        )}
        {gestionar && !cerrado && <button type="button" className="btn" onClick={() => setModal({ tipo: 'anular' })}>Anular</button>}
      </section>

      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <section className="glass flex flex-col gap-4 p-5.5" aria-label="Datos del requerimiento">
          <h2 className="text-[16px] font-extrabold">Requerimiento {r.cod_req}</h2>
          <dl className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4 gap-y-3">
            <Dato etiqueta="Tipo">{TIPOS[r.tipo]?.texto}</Dato>
            <Dato etiqueta="Cantidad">{numero(r.cantidad)} plaza(s)</Dato>
            {r.cod_plaza && <Dato etiqueta="Plaza a cubrir"><span className="font-mono">{r.cod_plaza}</span></Dato>}
            {r.reemplaza_nombre && <Dato etiqueta="Reemplaza a">{nombrePersona(r.reemplaza_nombre)}{r.motivo_reemplazo ? <span className="block text-xs font-normal text-gris">{MOTIVOS_REEMPLAZO[r.motivo_reemplazo] ?? r.motivo_reemplazo}</span> : null}</Dato>}
            <Dato etiqueta="Reporta a (plaza)">{r.jefe_cod_plaza ?? '—'}</Dato>
            {r.proyecto && <Dato etiqueta="Proyecto">{r.proyecto}<span className="block text-xs font-normal text-gris">{fecha(r.fec_inicio_proy)} – {fecha(r.fec_fin_proy)}</span></Dato>}
            <Dato etiqueta="Contrato">{r.tipo_contrato ? nombrePersona(r.tipo_contrato) : '—'}</Dato>
            <Dato etiqueta="Sueldo propuesto">{moneda(r.sueldo_propuesto)}</Dato>
            <Dato etiqueta="Se necesita">{fecha(r.fec_requerida)}</Dato>
            <Dato etiqueta="Solicitó">{r.solicitante ? nombrePersona(r.solicitante) : r.cod_usuario_sol}<span className="block text-xs font-normal text-gris">{r.origen === 'INTRANET' ? 'Intranet' : 'RR.HH.'} · {fechaHora(r.fec_registro)}</span></Dato>
          </dl>
          <div><div className="label">Motivo</div><p className="mt-1 text-sm whitespace-pre-line">{r.motivo}</p></div>
          {r.motivo_anula && <p className="text-sm text-rojo-texto">Anulado: {r.motivo_anula}</p>}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="glass flex flex-col gap-3 p-5.5" aria-label="Aprobaciones">
            <h2 className="text-[16px] font-extrabold">Aprobaciones</h2>
            <ol className="flex flex-col gap-2">
              {aprobaciones.map((a) => (
                <li key={a.etapa} className="glass-soft px-3.5 py-2.5 text-[13px]">
                  <div className="flex items-center gap-2">
                    <b className="flex-1">{a.orden}. {ETAPAS_APR[a.etapa]}</b>
                    <span className={`badge ${{ A: 'badge-ok', R: 'badge-error', O: 'badge-neutro', P: 'badge-aviso' }[a.estado]}`}>{ESTADO_APR[a.estado]}</span>
                  </div>
                  <div className="text-xs text-gris">{a.etapa === 'RRHH' ? 'Recursos Humanos (SIS RR.HH.)' : `${a.aprobador ? nombrePersona(a.aprobador) : 'Sin aprobador'} (intranet)`}
                    {a.fecha ? ` · ${fechaHora(a.fecha)}` : ''}{a.cod_usuario ? ` · ${a.cod_usuario}` : ''}</div>
                  {a.comentario && <div className="mt-1 text-xs">“{a.comentario}”</div>}
                </li>
              ))}
            </ol>
          </section>
          <section className="glass flex flex-col gap-3 p-5.5" aria-label="Plazas">
            <h2 className="text-[16px] font-extrabold">Plazas</h2>
            {!plazas.length && <p className="text-sm text-gris">{r.tipo === 'REEMPLAZO' ? '—' : 'Se crearán en el organigrama al aprobarse.'}</p>}
            <ul className="flex flex-col gap-1.5">
              {plazas.map((p) => (
                <li key={p.id} className="glass-soft px-3 py-2 text-[13px]">
                  <span className="font-mono font-bold">{p.cod_plaza}</span>{p.ind_activo !== 'S' && <span className="badge badge-neutro ml-1">Baja</span>}
                  <div className="text-xs">{p.ocupante ? `Ocupada: ${nombrePersona(p.ocupante)}` : p.reserva_nombre
                    ? <span className="text-ok">Reservada para {p.reserva_nombre} · ingreso {fecha(p.reserva_fec_ingreso)}</span> : <span className="text-aviso">Vacante</span>}</div>
                </li>
              ))}
            </ul>
            {plazas.some((p) => p.reserva_nombre && !p.ocupante) && <p className="text-xs text-gris">Cuando el seleccionado esté dado de alta en el ERP, ocúpelo en Estructura › Organigrama y plazas.</p>}
          </section>
        </div>
      </div>

      <section className="glass min-w-0 py-2" aria-label="Postulantes">
        <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-3">
          <div className="flex-1">
            <h2 className="text-[17px] font-extrabold">Postulantes ({postulantes.length})</h2>
            <p className="text-xs text-gris">{enSeleccion ? 'Registre postulantes, entrevistas y la oferta al seleccionado.' : cerrado ? 'Proceso cerrado.' : 'Se registran cuando el requerimiento esté aprobado.'}</p>
          </div>
          {gestionar && enSeleccion && <button type="button" className="btn btn-primary" onClick={() => setModal({ tipo: 'postulante' })}><Icon name="mas" size={16} /> Nuevo postulante</button>}
        </div>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[980px]">
            <thead><tr>
              <th scope="col" className="pl-5!">Postulante</th><th scope="col">Fuente</th><th scope="col">Etapa</th>
              <th scope="col">Entrevistas</th><th scope="col">Oferta</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th>
            </tr></thead>
            <tbody>
              {postulantes.map((p) => {
                const et = ETAPAS_POS[p.etapa] ?? { texto: p.etapa, badge: 'badge-neutro' };
                const ofe = ofertaPend(p);
                const activo = enSeleccion && !['CONTRATADO', 'DESCARTADO'].includes(p.etapa);
                return (
                  <tr key={p.id} className={p.etapa === 'DESCARTADO' ? 'opacity-60' : ''}>
                    <td className="pl-5! text-[13px]"><b>{nombre(p)}</b>{p.cod_personal && <span className="badge badge-info ml-1.5 px-1.5! py-0! text-[10px]!">Interno</span>}
                      <div className="text-xs text-gris">DNI {p.dni}{p.telefono ? ` · ${p.telefono}` : ''}{p.pretension ? ` · pretende ${moneda(p.pretension)}` : ''}</div>
                      {p.motivo_descarte && <div className="text-xs text-rojo-texto">{p.motivo_descarte}</div>}</td>
                    <td className="text-xs">{FUENTES[p.fuente] ?? p.fuente ?? '—'}</td>
                    <td>{gestionar && activo && !ofe ? (
                      <select className="field min-h-[34px]! py-0! text-[13px]" value={p.etapa} aria-label="Etapa"
                        onChange={(e) => (e.target.value === 'DESCARTADO' ? setModal({ tipo: 'descartar', p }) : setModal({ tipo: 'etapa', p, etapa: e.target.value }))}>
                        {['POSTULANTE', 'PRESELECCION', 'ENTREVISTA', 'FINALISTA', 'DESCARTADO'].map((k) => <option key={k} value={k}>{ETAPAS_POS[k].texto}</option>)}
                        {['OFERTA', 'CONTRATADO'].includes(p.etapa) && <option value={p.etapa}>{et.texto}</option>}
                      </select>
                    ) : <span className={`badge ${et.badge}`}>{et.texto}</span>}</td>
                    <td className="text-xs">{p.entrevistas ? `${p.entrevistas}${p.puntaje_promedio !== null ? ` · prom. ${numero(p.puntaje_promedio)}` : ''}` : '—'}</td>
                    <td className="text-xs">{p.oferta_estado ? <span className={`badge ${{ PENDIENTE: 'badge-aviso', ACEPTADA: 'badge-ok', RECHAZADA: 'badge-error' }[p.oferta_estado]}`}>{nombrePersona(p.oferta_estado)}</span> : '—'}</td>
                    <td className="pr-5! whitespace-nowrap">
                      {p.tiene_cv && <button type="button" className="btn btn-sm" onClick={() => api.verCv(empresa, p.id).catch((x) => setAviso({ tipo: 'error', texto: mensajeError(x) }))}>CV</button>}
                      {gestionar && activo && <>
                        <button type="button" className="btn btn-sm ml-1" onClick={() => setModal({ tipo: 'postulante', p })}>Editar</button>
                        <button type="button" className="btn btn-sm ml-1" onClick={() => setModal({ tipo: 'entrevista', p })}>Entrevista</button>
                        {ofe
                          ? <><button type="button" className="btn btn-sm btn-primary ml-1" onClick={() => setModal({ tipo: 'aceptar', p, ofe })}>Aceptó</button>
                            <button type="button" className="btn btn-sm btn-peligro ml-1" onClick={() => setModal({ tipo: 'rechazo_oferta', p, ofe })}>No aceptó</button></>
                          : <button type="button" className="btn btn-sm btn-primary ml-1" onClick={() => setModal({ tipo: 'oferta', p })}>Ofertar</button>}
                      </>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!postulantes.length && <Vacio texto="Aún no hay postulantes." />}
      </section>

      {entrevistas.length > 0 && (
        <section className="glass min-w-0 py-2" aria-label="Entrevistas">
          <h2 className="px-5 pt-3 pb-3 text-[16px] font-extrabold">Entrevistas</h2>
          <div className="overflow-x-auto">
            <table className="tbl min-w-[820px]">
              <thead><tr><th scope="col" className="pl-5!">Fecha</th><th scope="col">Postulante</th><th scope="col">Tipo</th><th scope="col">Resultado</th><th scope="col">Comentarios</th><th scope="col" className="pr-5!"><span className="sr-only">Editar</span></th></tr></thead>
              <tbody>
                {entrevistas.map((e) => {
                  const p = postulantes.find((x) => x.id === e.id_postulante);
                  return (
                    <tr key={e.id}>
                      <td className="pl-5! text-[13px] tabular-nums">{fechaHora(e.fecha_hora)}<div className="text-xs text-gris">{e.modalidad === 'VIRTUAL' ? 'Virtual' : 'Presencial'}</div></td>
                      <td className="text-[13px]">{p ? nombre(p) : '—'}</td>
                      <td className="text-xs">{TIPOS_ENTREVISTA[e.tipo]}{e.entrevistador ? <div className="text-gris">{e.entrevistador}</div> : null}</td>
                      <td><span className={`badge ${{ APTO: 'badge-ok', NO_APTO: 'badge-error', PENDIENTE: 'badge-neutro' }[e.resultado]}`}>{RESULTADOS[e.resultado]}</span>{e.puntaje !== null && <span className="ml-1 text-xs">{numero(e.puntaje)}/10</span>}</td>
                      <td className="max-w-[320px] text-xs">{e.comentarios}</td>
                      <td className="pr-5!">{gestionar && enSeleccion && p && <button type="button" className="btn btn-sm" onClick={() => setModal({ tipo: 'entrevista', p, e })}>Editar</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modal?.tipo === 'aprobar' && <TextoModal titulo="Aprobar como RR.HH." etiqueta="Comentario (opcional)" boton="Aprobar" opcional
        accion={(t) => api.resolverRequerimiento(empresa, r.id, 'aprobar', t || null)} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'rechazar' && <TextoModal titulo="Rechazar requerimiento" etiqueta="Motivo del rechazo" boton="Rechazar" peligro
        accion={(t) => api.resolverRequerimiento(empresa, r.id, 'rechazar', t)} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'anular' && <TextoModal titulo="Anular requerimiento" etiqueta="Motivo de la anulación" boton="Anular" peligro
        accion={(t) => api.anularRequerimiento(empresa, r.id, t)} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'descartar' && <TextoModal titulo={`Descartar a ${nombre(modal.p)}`} etiqueta="Motivo del descarte" boton="Descartar" peligro
        accion={(t) => api.etapaPostulante(empresa, modal.p.id, 'DESCARTADO', t)} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'etapa' && <ConfirmarModal titulo="Cambiar etapa" texto={`${nombre(modal.p)} pasa a ${ETAPAS_POS[modal.etapa].texto}.`} boton="Cambiar"
        accion={() => api.etapaPostulante(empresa, modal.p.id, modal.etapa)} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'postulante' && <PostulanteModal empresa={empresa} idReq={r.id} inicial={modal.p} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'entrevista' && <EntrevistaModal empresa={empresa} postulante={modal.p} inicial={modal.e} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'oferta' && <OfertaModal empresa={empresa} postulante={modal.p} req={r} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'aceptar' && <ConfirmarModal titulo="Oferta aceptada"
        texto={`${nombre(modal.p)} aceptó la oferta (${moneda(modal.ofe.sueldo)}, ingreso ${fecha(modal.ofe.fec_ingreso)}). Se reservará una plaza del requerimiento a su nombre. Luego dé de alta al trabajador en el ERP y ocupe la plaza.`}
        boton="Registrar aceptación" accion={() => api.responderOferta(empresa, modal.ofe.id, 'aceptada')} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'rechazo_oferta' && <TextoModal titulo={`${nombre(modal.p)} no aceptó la oferta`} etiqueta="Motivo" boton="Registrar" peligro
        accion={(t) => api.responderOferta(empresa, modal.ofe.id, 'rechazada', t)} onCerrar={() => setModal(null)} onHecho={hecho} />}
    </>
  );
}
