import { useState } from 'react';
import { Campo, ErrorForm, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/asistencia';
import { useAuth } from '../../../context/AuthContext';
import { fechaHora, nombreEmpresa, nombrePersona } from '../../../lib/format';
import { useAccionAsistencia, useEnlaces, useRelojes } from '../hooks/useAsistencia';

/** Números del reloj enlazados con trabajadores. */
function Enlaces({ reloj, onAviso }) {
  const { puede } = useAuth();
  const { data, isPending } = useEnlaces(reloj.cod_reloj);
  const quitar = useAccionAsistencia((num) => api.quitarEnlace(reloj.cod_reloj, num));
  if (isPending) return <span className="skeleton h-20 w-full" />;
  if (!data?.length) return <p className="text-sm text-gris">Sin números enlazados. Se enlazan al importar el Excel de este reloj.</p>;
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="tbl min-w-[640px]">
        <thead><tr><th scope="col" className="pl-5!">N.°</th><th scope="col">Nombre en el reloj</th><th scope="col">Trabajador</th><th scope="col">Enlazado</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {data.map((e) => (
            <tr key={e.num_reloj}>
              <td className="pl-5! font-mono font-bold">{e.num_reloj}</td>
              <td className="text-[13px]">{e.nom_reloj}</td>
              <td className="text-[13px]"><b>{nombrePersona(e.nombre_completo)}</b><div className="text-xs text-gris">{nombreEmpresa(e.empresa_nombre)} · cód. {e.cod_personal}{e.estado_personal !== 'AC' ? ' · cesado' : ''}</div></td>
              <td className="text-xs text-gris">{fechaHora(e.fec_registro)} · {e.cod_usuario}</td>
              <td className="pr-5!">
                {puede('asistencia.gestionar') && (
                  <button type="button" className="btn btn-sm btn-peligro" disabled={quitar.isPending}
                    onClick={() => quitar.mutate(e.num_reloj, { onSuccess: (r) => onAviso({ tipo: 'ok', texto: r.message }), onError: (err) => onAviso({ tipo: 'error', texto: mensajeError(err) }) })}>
                    Quitar
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RelojesTab({ onAviso }) {
  const { puede } = useAuth();
  const { data, isPending } = useRelojes();
  const [abierto, setAbierto] = useState(null);
  const [form, setForm] = useState({ cod: '', des: '', marca: 'ZKTeco' });
  const [err, setErr] = useState('');
  const guardar = useAccionAsistencia((f) => api.guardarReloj(f.cod, { des_reloj: f.des, marca: f.marca, activo: true }));

  return (
    <div className="flex flex-col gap-4">
      <section className="glass py-2" aria-label="Relojes">
        <p className="px-5 pt-3 pb-2 text-xs text-gris">Un reloj (sede) puede registrar personal de varias empresas: cada n.° se enlaza con el trabajador de su empresa.</p>
        {isPending && <span className="skeleton mx-5 block h-24" />}
        <ul className="flex flex-col">
          {(data ?? []).map((r) => (
            <li key={r.cod_reloj} className="border-t border-linea/60 px-5 py-3">
              <button type="button" className="flex w-full flex-wrap items-center gap-3 text-left" aria-expanded={abierto === r.cod_reloj} onClick={() => setAbierto(abierto === r.cod_reloj ? null : r.cod_reloj)}>
                <span className="w-[130px] font-mono text-[13px] font-bold">{r.cod_reloj}</span>
                <span className="flex-1 font-semibold">{r.des_reloj}<span className="block text-xs font-normal text-gris">{r.marca}</span></span>
                <span className="text-[13px]">{r.enlaces} enlazados{r.empresas_con_personal > 1 ? ` · ${r.empresas_con_personal} empresas` : ''}</span>
                <span className="w-[190px] text-right text-xs text-gris">{r.ultima_importacion ? `Importado ${fechaHora(r.ultima_importacion)}` : 'Sin importaciones'}</span>
              </button>
              {abierto === r.cod_reloj && <div className="mt-3"><Enlaces reloj={r} onAviso={onAviso} /></div>}
            </li>
          ))}
        </ul>
        {!isPending && !data?.length && <Vacio texto="No hay relojes registrados." />}
      </section>

      {puede('asistencia.gestionar') && (
        <form className="glass flex flex-wrap items-end gap-3 px-5 py-4" onSubmit={(e) => {
          e.preventDefault();
          setErr('');
          guardar.mutate(form, { onSuccess: (r) => { onAviso({ tipo: 'ok', texto: r.message }); setForm({ cod: '', des: '', marca: 'ZKTeco' }); }, onError: (x) => setErr(mensajeError(x)) });
        }}>
          <Campo etiqueta="Código" className="w-[160px]" ayuda="Letras, números y _ (p. ej. SJL)">
            <input className="field" required maxLength={20} value={form.cod} onChange={(e) => setForm({ ...form, cod: e.target.value.toUpperCase() })} />
          </Campo>
          <Campo etiqueta="Sede / descripción" className="flex-[2_1_240px]">
            <input className="field" required maxLength={100} value={form.des} onChange={(e) => setForm({ ...form, des: e.target.value })} />
          </Campo>
          <Campo etiqueta="Marca" className="w-[150px]">
            <input className="field" maxLength={50} value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} />
          </Campo>
          <button type="submit" className="btn btn-primary" disabled={guardar.isPending}>Agregar o actualizar reloj</button>
          <div className="w-full"><ErrorForm texto={err} /></div>
        </form>
      )}
    </div>
  );
}
