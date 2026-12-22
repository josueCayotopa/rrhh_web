import { useState } from 'react';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/reclutamiento';
import { useEmpresas } from '../../../context/EmpresaContext';
import { nombreEmpresa, nombrePersona } from '../../../lib/format';
import { useCatalogosOrg } from '../../estructura/hooks/useEstructura';
import { CONTRATOS, MOTIVOS_REEMPLAZO, TIPOS } from '../constantes';
import { useAccionRec } from '../hooks/useReclutamiento';

/** RR.HH. registra un requerimiento de personal (reemplazo, plaza nueva o proyecto). */
export default function RequerimientoModal({ onCerrar, onHecho }) {
  const { empresas, seleccionadas } = useEmpresas();
  const [empresa, setEmpresa] = useState(seleccionadas.length === 1 ? seleccionadas[0] : '');
  const [f, setF] = useState({
    tipo: 'REEMPLAZO', id_plaza: '', sucursal: '', area: '', cargo: '', id_plaza_jefe: '', cantidad: 1, motivo: '',
    proyecto: '', fec_inicio_proy: '', fec_fin_proy: '', motivo_reemplazo: 'RENUNCIA', tipo_contrato: 'A MODALIDAD',
    sueldo_propuesto: '', fec_requerida: '',
  });
  const [err, setErr] = useState('');
  const cat = useCatalogosOrg(empresa);
  const mut = useAccionRec((c) => api.crearRequerimiento(c));
  const d = cat.data;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const reemplazo = f.tipo === 'REEMPLAZO';

  function guardar() {
    setErr('');
    const [cod_cargo, cod_categoria] = (f.cargo || '|').split('|');
    mut.mutate({
      empresa, tipo: f.tipo, motivo: f.motivo.trim(), tipo_contrato: f.tipo_contrato || null,
      sueldo_propuesto: f.sueldo_propuesto === '' ? null : Number(f.sueldo_propuesto), fec_requerida: f.fec_requerida || null,
      ...(reemplazo
        ? { id_plaza: Number(f.id_plaza), motivo_reemplazo: f.motivo_reemplazo }
        : { sucursal: f.sucursal, area: f.area, cod_cargo, cod_categoria, id_plaza_jefe: Number(f.id_plaza_jefe), cantidad: Number(f.cantidad) || 1 }),
      ...(f.tipo === 'PROYECTO' ? { proyecto: f.proyecto, fec_inicio_proy: f.fec_inicio_proy, fec_fin_proy: f.fec_fin_proy } : {}),
    }, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) });
  }

  const completo = empresa && f.motivo.trim().length >= 10
    && (reemplazo ? f.id_plaza : f.sucursal && f.area && f.cargo && f.id_plaza_jefe)
    && (f.tipo !== 'PROYECTO' || (f.proyecto && f.fec_inicio_proy && f.fec_fin_proy));

  return (
    <Modal titulo="Nuevo requerimiento de personal" descripcion="Se aprueba en orden: jefe de la plaza → RR.HH. → Gerencia." onCerrar={onCerrar} ancho="max-w-3xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!completo || mut.isPending} onClick={guardar}>{mut.isPending ? 'Registrando…' : 'Registrar'}</button>
      </>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo etiqueta="Empresa">
          <select className="field" value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
            <option value="">Elija…</option>
            {empresas.map((x) => <option key={x.empresa} value={x.empresa}>{nombreEmpresa(x.empresa_nombre ?? x.empresa)}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Tipo" ayuda={TIPOS[f.tipo].ayuda}>
          <select className="field" value={f.tipo} onChange={set('tipo')}>
            {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
          </select>
        </Campo>

        {empresa && cat.isPending && <span className="skeleton h-24 sm:col-span-2" />}
        {empresa && d && (reemplazo ? (
          <>
            <Campo etiqueta="Plaza a cubrir" className="sm:col-span-2">
              <select className="field" value={f.id_plaza} onChange={set('id_plaza')}>
                <option value="">Elija…</option>
                {d.plazas.map((p) => <option key={p.id} value={p.id}>{p.cod_plaza} · {nombrePersona(p.cargo ?? '')} · {nombrePersona(p.area ?? '')}{p.ocupante ? ` — ${nombrePersona(p.ocupante)}` : ' — vacante'}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Motivo del reemplazo">
              <select className="field" value={f.motivo_reemplazo} onChange={set('motivo_reemplazo')}>
                {Object.entries(MOTIVOS_REEMPLAZO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Campo>
          </>
        ) : (
          <>
            <Campo etiqueta="Sucursal">
              <select className="field" value={f.sucursal} onChange={set('sucursal')}>
                <option value="">Elija…</option>
                {d.sucursales.map((s) => <option key={s.cod_sucursal} value={s.cod_sucursal}>{s.sucursal}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Área">
              <select className="field" value={f.area} onChange={set('area')}>
                <option value="">Elija…</option>
                {d.areas.map((a) => <option key={a.cod_areas} value={a.cod_areas}>{nombrePersona(a.area)}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Puesto" className="sm:col-span-2">
              <select className="field" value={f.cargo} onChange={set('cargo')}>
                <option value="">Elija…</option>
                {d.cargos.map((c) => <option key={`${c.cod_cargo}|${c.cod_categoria}`} value={`${c.cod_cargo}|${c.cod_categoria}`}>{nombrePersona(c.cargo)}{c.categoria ? ` · ${nombrePersona(c.categoria)}` : ''}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Reportará a (plaza jefe)" ayuda="Define quién aprueba como jefe" className="sm:col-span-2">
              <select className="field" value={f.id_plaza_jefe} onChange={set('id_plaza_jefe')}>
                <option value="">Elija…</option>
                {d.plazas.map((p) => <option key={p.id} value={p.id}>{p.cod_plaza} · {nombrePersona(p.cargo ?? '')}{p.ocupante ? ` — ${nombrePersona(p.ocupante)}` : ' — vacante'}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Cantidad de plazas"><input type="number" min="1" max="50" className="field" value={f.cantidad} onChange={set('cantidad')} /></Campo>
          </>
        ))}

        {f.tipo === 'PROYECTO' && (
          <>
            <Campo etiqueta="Proyecto" className="sm:col-span-2"><input className="field" maxLength={200} value={f.proyecto} onChange={set('proyecto')} placeholder="Ej.: Campaña de cirugías de catarata 2027" /></Campo>
            <Campo etiqueta="Inicio del proyecto"><input type="date" className="field" value={f.fec_inicio_proy} onChange={set('fec_inicio_proy')} /></Campo>
            <Campo etiqueta="Fin del proyecto"><input type="date" className="field" min={f.fec_inicio_proy || undefined} value={f.fec_fin_proy} onChange={set('fec_fin_proy')} /></Campo>
          </>
        )}

        <Campo etiqueta="Motivo / justificación (obligatorio)" className="sm:col-span-2">
          <textarea className="field" rows={3} maxLength={1000} value={f.motivo} onChange={set('motivo')} placeholder="Por qué se necesita el personal y qué pasa si no se cubre." />
        </Campo>
        <Campo etiqueta="Tipo de contrato">
          <select className="field" value={f.tipo_contrato} onChange={set('tipo_contrato')}>
            {CONTRATOS.map((c) => <option key={c} value={c}>{nombrePersona(c)}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Sueldo propuesto (S/)"><input type="number" min="0" step="0.01" className="field" value={f.sueldo_propuesto} onChange={set('sueldo_propuesto')} /></Campo>
        <Campo etiqueta="Fecha en que se necesita"><input type="date" className="field" value={f.fec_requerida} onChange={set('fec_requerida')} /></Campo>
        <div className="sm:col-span-2"><ErrorForm texto={err || (cat.isError ? mensajeError(cat.error) : '')} /></div>
      </div>
    </Modal>
  );
}
