import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Icon from '../../../components/Icon';
import { ErrorForm, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/asistencia';
import { getPersonal } from '../../../api/endpoints/personal';
import { useAuth } from '../../../context/AuthContext';
import { useEmpresas } from '../../../context/EmpresaContext';
import { fecha, fechaHora, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { useAccionAsistencia, useImportaciones, useRelojes } from '../hooks/useAsistencia';

/** Búsqueda de un trabajador activo (cualquier empresa) para enlazar un n.° sin sugerencia. */
function BuscarTrabajador({ onElegir }) {
  const { seleccionadas } = useEmpresas();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const r = useQuery({
    queryKey: ['personal', 'buscar-asistencia', seleccionadas, q],
    queryFn: () => getPersonal(seleccionadas, { q, estado: 'ACTIVO', per_page: 6 }),
    enabled: Boolean(q),
  });
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1.5">
        <input className="field min-h-[34px]! flex-1 text-[13px]" type="search" placeholder="Buscar otro trabajador…" value={texto}
          onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setQ(texto.trim()); } }} />
        <button type="button" className="btn btn-sm" onClick={() => setQ(texto.trim())}>Buscar</button>
      </div>
      {(r.data?.data ?? []).flatMap((p) => p.empresas_detalle.filter((e) => e.estado === 'AC').map((e) => (
        <button key={`${e.empresa}|${e.cod_personal}`} type="button" className="rounded-lg px-2 py-1 text-left text-[12.5px] hover:bg-tinta/[0.04]"
          onClick={() => onElegir({ empresa: e.empresa, empresa_nombre: e.empresa_nombre, cod_personal: e.cod_personal, nombre: p.nombre_completo })}>
          <b>{nombrePersona(p.nombre_completo)}</b> · {nombreEmpresa(e.empresa_nombre)} · cód. {e.cod_personal}
        </button>
      )))}
    </div>
  );
}

/** Un n.° del reloj sin enlace: elegir la sugerencia o buscar al trabajador. */
function SinEnlace({ fila, codReloj, onEnlazado }) {
  const [elegido, setElegido] = useState(fila.sugerencias[0] ?? null);
  const [err, setErr] = useState('');
  const mut = useAccionAsistencia((v) => api.guardarEnlace(codReloj, fila.num_reloj, v));

  function enlazar() {
    if (!elegido) { setErr('Elija al trabajador.'); return; }
    setErr('');
    mut.mutate({ empresa: elegido.empresa, cod_personal: elegido.cod_personal, nom_reloj: fila.nom_reloj },
      { onSuccess: () => onEnlazado(fila.num_reloj), onError: (e) => setErr(mensajeError(e)) });
  }

  return (
    <li className="glass-soft flex flex-wrap gap-3 px-4 py-3">
      <div className="w-[190px] shrink-0">
        <div className="text-[15px] font-extrabold">N.° {fila.num_reloj}</div>
        <div className="text-[13px] font-semibold">{fila.nom_reloj || '(sin nombre en el reloj)'}</div>
        <div className="text-xs text-gris">{numero(fila.marcas)} marcas · {fecha(fila.desde)} – {fecha(fila.hasta)}</div>
      </div>
      <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
        {fila.sugerencias.map((s) => (
          <label key={`${s.empresa}|${s.cod_personal}`} className="flex cursor-pointer items-center gap-2 text-[13px]">
            <input type="radio" name={`sug-${fila.num_reloj}`} checked={elegido?.empresa === s.empresa && elegido?.cod_personal === s.cod_personal} onChange={() => setElegido(s)} />
            <span><b>{nombrePersona(s.nombre)}</b> · {nombreEmpresa(s.empresa_nombre)} · cód. {s.cod_personal}{s.cargo ? ` · ${nombrePersona(s.cargo)}` : ''}</span>
            <span className={`badge ml-auto ${Number(s.puntaje) >= 1 ? 'badge-ok' : 'badge-aviso'}`}>{Math.round(Number(s.puntaje) * 100)}%</span>
          </label>
        ))}
        {fila.sugerencias.length === 0 && <p className="text-xs text-aviso">Sin sugerencias por nombre: búsquelo.</p>}
        {elegido && !fila.sugerencias.some((s) => s.cod_personal === elegido.cod_personal && s.empresa === elegido.empresa) && (
          <p className="text-[13px]">Elegido: <b>{nombrePersona(elegido.nombre)}</b> · {nombreEmpresa(elegido.empresa_nombre)} · cód. {elegido.cod_personal}</p>
        )}
        <BuscarTrabajador onElegir={setElegido} />
        <ErrorForm texto={err} />
      </div>
      <div className="flex items-start">
        <button type="button" className="btn btn-sm btn-ok" disabled={mut.isPending || !elegido} onClick={enlazar}>{mut.isPending ? 'Enlazando…' : 'Enlazar'}</button>
      </div>
    </li>
  );
}

export default function ImportarTab({ onAviso }) {
  const { puede } = useAuth();
  const relojes = useRelojes();
  const historial = useImportaciones();
  const [codReloj, setCodReloj] = useState('');
  const [archivo, setArchivo] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [enlazados, setEnlazados] = useState([]);
  const [err, setErr] = useState('');
  const input = useRef(null);
  const importar = useAccionAsistencia(() => api.importarMarcas(codReloj, archivo));
  const reprocesar = useAccionAsistencia(() => api.reprocesarImportacion(resultado.token));
  const enlaceMasivo = useAccionAsistencia(async (filas) => {
    for (const f of filas) {
      const s = f.sugerencias[0];
      await api.guardarEnlace(resultado.cod_reloj, f.num_reloj, { empresa: s.empresa, cod_personal: s.cod_personal, nom_reloj: f.nom_reloj });
    }
    return filas.map((f) => f.num_reloj);
  });

  if (!puede('asistencia.gestionar')) return <Vacio texto="No tiene permiso para importar marcas." />;

  const pendientes = (resultado?.sin_enlace ?? []).filter((f) => !enlazados.includes(f.num_reloj));
  const exactos = pendientes.filter((f) => f.sugerencias.length === 1 && Number(f.sugerencias[0].puntaje) >= 1);

  function procesar(mut) {
    setErr('');
    mut.mutate(undefined, {
      onSuccess: (r) => { setResultado(r.data); setEnlazados([]); onAviso({ tipo: 'ok', texto: r.message }); },
      onError: (e) => setErr(mensajeError(e)),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="glass flex flex-wrap items-end gap-4 px-5 py-4" aria-label="Importar">
        <label className="flex flex-[1_1_220px] flex-col gap-1.5">
          <span className="label">Reloj (sede)</span>
          <select className="field" value={codReloj} onChange={(e) => setCodReloj(e.target.value)}>
            <option value="">Elija el reloj…</option>
            {(relojes.data ?? []).filter((r) => r.activo).map((r) => <option key={r.cod_reloj} value={r.cod_reloj}>{r.des_reloj}</option>)}
          </select>
        </label>
        <div className="flex flex-[2_1_300px] flex-col gap-1.5">
          <span className="label">Excel exportado por el reloj</span>
          <button type="button" onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setArchivo(e.dataTransfer.files?.[0] ?? null); }}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-dashed border-linea px-3 text-left text-[13px] hover:border-rojo/40">
            <Icon name="abajo" size={16} />
            {archivo ? <span><b>{archivo.name}</b> · {Math.round(archivo.size / 1024)} KB</span> : <span className="text-gris">Elegir archivo o arrastrarlo aquí (.xls, .xlsx, .csv)</span>}
          </button>
          <input ref={input} type="file" accept=".xls,.xlsx,.csv" className="sr-only" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
        </div>
        <button type="button" className="btn btn-primary" disabled={!codReloj || !archivo || importar.isPending} onClick={() => procesar(importar)}>
          {importar.isPending ? 'Importando…' : 'Importar marcas'}
        </button>
        <div className="w-full"><ErrorForm texto={err} /></div>
      </section>

      {resultado && (
        <section className="glass flex flex-col gap-4 p-5" aria-label="Resultado">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="flex-1 text-[16px] font-extrabold">{resultado.archivo}</h2>
            <span className="text-sm text-gris">{fechaHora(resultado.totales?.desde)} → {fechaHora(resultado.totales?.hasta)}</span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3 text-sm">
            <div className="glass-soft px-3 py-2"><div className="label">Marcas en el archivo</div><b className="text-lg">{numero(resultado.totales?.marcas)}</b></div>
            <div className="glass-soft px-3 py-2"><div className="label">Nuevas guardadas</div><b className="text-lg text-ok">{numero(resultado.totales?.guardadas)}</b></div>
            <div className="glass-soft px-3 py-2"><div className="label">Sin enlazar</div><b className={`text-lg ${resultado.totales?.sin_enlace ? 'text-aviso' : ''}`}>{numero(resultado.totales?.sin_enlace)}</b></div>
          </div>
          {resultado.empresas.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-[13px]">
              {resultado.empresas.map((e) => (
                <li key={e.empresa} className="count">{nombreEmpresa(e.empresa_nombre)}: {e.personas} personas · {numero(e.nuevas)} nuevas de {numero(e.marcas)}</li>
              ))}
            </ul>
          )}

          {resultado.sin_enlace.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="flex-1 text-[15px] font-extrabold">Números del reloj sin enlazar ({pendientes.length})</h3>
                {exactos.length > 0 && (
                  <button type="button" className="btn btn-sm" disabled={enlaceMasivo.isPending}
                    onClick={() => enlaceMasivo.mutate(exactos, { onSuccess: (nums) => setEnlazados((l) => [...l, ...nums]), onError: (e) => setErr(mensajeError(e)) })}>
                    {enlaceMasivo.isPending ? 'Enlazando…' : `Enlazar las ${exactos.length} coincidencias exactas`}
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-primary" disabled={reprocesar.isPending || enlazados.length === 0} onClick={() => procesar(reprocesar)}>
                  {reprocesar.isPending ? 'Procesando…' : `Volver a procesar el archivo${enlazados.length ? ` (${enlazados.length} enlazados)` : ''}`}
                </button>
              </div>
              <p className="text-xs text-gris">
                Cada n.° se enlaza una sola vez con el trabajador (de cualquier empresa). Después de enlazar, vuelva a procesar el archivo:
                las marcas ya guardadas no se duplican.
              </p>
              <ul className="flex flex-col gap-2">
                {pendientes.map((f) => (
                  <SinEnlace key={f.num_reloj} fila={f} codReloj={resultado.cod_reloj} onEnlazado={(n) => setEnlazados((l) => [...l, n])} />
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="glass py-2" aria-label="Historial de importaciones">
        <h2 className="px-5 pt-3 pb-2 text-[15px] font-extrabold">Últimas importaciones</h2>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[720px]">
            <thead><tr><th scope="col" className="pl-5!">Archivo</th><th scope="col">Reloj</th><th scope="col">Empresa</th><th scope="col">Marcas</th><th scope="col" className="text-right">Nuevas</th><th scope="col" className="pr-5!">Importado</th></tr></thead>
            <tbody>
              {(historial.data ?? []).map((h) => (
                <tr key={`${h.empresa}|${h.id}`}>
                  <td className="pl-5! text-[13px]">{h.nom_archivo}</td>
                  <td className="text-[13px]">{h.des_reloj}</td>
                  <td><span className="count">{nombreEmpresa(h.empresa_nombre)}</span></td>
                  <td className="text-[13px] tabular-nums">{fecha(h.fec_desde)} – {fecha(h.fec_hasta)}</td>
                  <td className="text-right tabular-nums">{numero(h.num_nuevas)} / {numero(h.num_marcas)}</td>
                  <td className="pr-5! text-[13px]">{fechaHora(h.fec_registro)} · {h.cod_usuario}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!historial.isPending && (historial.data ?? []).length === 0 && <Vacio texto="Aún no se ha importado ningún archivo." />}
      </section>
    </div>
  );
}
