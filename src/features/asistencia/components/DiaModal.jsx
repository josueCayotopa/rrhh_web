import { useState } from 'react';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/asistencia';
import { useAuth } from '../../../context/AuthContext';
import { fecha as fmtFecha, fechaHora, nombrePersona } from '../../../lib/format';
import { useAccionAsistencia, useMarcasDia } from '../hooks/useAsistencia';

const ORIGEN = { I: 'Reloj', M: 'Manual' };

/**
 * Marcas de un trabajador en un día. RR.HH. corrige con motivo: agregar una marca
 * olvidada, anular una marca errada (no se borra) o restaurarla.
 */
export default function DiaModal({ persona, fecha, onCerrar, onAviso }) {
  const { puede } = useAuth();
  const gestiona = puede('asistencia.gestionar');
  const { data, isPending, isError, error } = useMarcasDia(persona.empresa, persona.cod_personal, fecha);
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [err, setErr] = useState('');
  const accion = useAccionAsistencia((v) => (v.tipo === 'agregar'
    ? api.agregarMarca({ empresa: persona.empresa, cod_personal: persona.cod_personal, fec_hora: `${fecha} ${v.hora}`, motivo: v.motivo })
    : api.cambiarMarca(persona.empresa, v.id, v.tipo, v.motivo)));

  function ejecutar(v) {
    setErr('');
    if (!motivo.trim()) { setErr('Escriba el motivo de la corrección.'); return; }
    accion.mutate({ ...v, motivo: motivo.trim() }, {
      onSuccess: (r) => { onAviso({ tipo: 'ok', texto: r.message }); setMotivo(''); setHora(''); },
      onError: (e) => setErr(mensajeError(e)),
    });
  }

  return (
    <Modal titulo={`Marcas del ${fmtFecha(fecha)}`} descripcion={`${nombrePersona(persona.nombre_completo)} · cód. ${persona.cod_personal}`} onCerrar={onCerrar}
      pie={<button type="button" className="btn" onClick={onCerrar}>Cerrar</button>}>
      <div className="flex flex-col gap-4">
        {isPending && <span className="skeleton h-24 w-full" />}
        {isError && <p className="text-sm font-semibold text-rojo-texto">{mensajeError(error)}</p>}
        {data && data.length === 0 && <p className="text-sm text-gris">Sin marcas este día.</p>}
        {data && data.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {data.map((m) => (
              <li key={m.id} className={`glass-soft flex flex-wrap items-center gap-2 px-3 py-2 text-[13px] ${m.ind_anulada === 'S' ? 'opacity-60' : ''}`}>
                <span className={`w-14 text-base font-extrabold tabular-nums ${m.ind_anulada === 'S' ? 'line-through' : ''}`}>{m.hora}</span>
                <span className="min-w-0 flex-1">
                  <span className={`badge mr-1.5 ${m.origen === 'M' ? 'badge-aviso' : 'badge-neutro'}`}>{ORIGEN[m.origen] ?? m.origen}</span>
                  {m.des_reloj ?? ''}{m.num_reloj ? ` · n.° ${m.num_reloj}` : ''}
                  {m.motivo && <span className="block text-xs text-gris">{m.motivo} · {m.cod_usuario} · {fechaHora(m.fec_registro)}</span>}
                </span>
                {gestiona && (m.ind_anulada === 'S'
                  ? <button type="button" className="btn btn-sm" disabled={accion.isPending} onClick={() => ejecutar({ tipo: 'restaurar', id: m.id })}>Restaurar</button>
                  : <button type="button" className="btn btn-sm btn-peligro" disabled={accion.isPending} onClick={() => ejecutar({ tipo: 'anular', id: m.id })}>Anular</button>)}
              </li>
            ))}
          </ul>
        )}

        {gestiona && (
          <div className="glass-soft flex flex-col gap-3 px-4 py-3">
            <div className="label">Corregir</div>
            <Campo etiqueta="Motivo (obligatorio para cualquier corrección)">
              <input className="field" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: olvidó marcar la salida, confirmado por el jefe" />
            </Campo>
            <div className="flex items-end gap-2">
              <Campo etiqueta="Agregar marca a las" className="w-[160px]">
                <input type="time" className="field" value={hora} onChange={(e) => setHora(e.target.value)} />
              </Campo>
              <button type="button" className="btn btn-ok" disabled={accion.isPending || !hora}
                onClick={() => ejecutar({ tipo: 'agregar', hora })}>Agregar marca</button>
            </div>
          </div>
        )}
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}
