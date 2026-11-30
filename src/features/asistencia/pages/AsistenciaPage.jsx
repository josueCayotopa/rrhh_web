import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Aviso, Segmentado } from '../../../components/ui';
import HorariosTab from '../components/HorariosTab';
import ImportarTab from '../components/ImportarTab';
import MarcasTab from '../components/MarcasTab';
import ReglasTab from '../components/ReglasTab';
import RelojesTab from '../components/RelojesTab';
import TareoCargadoTab from '../components/TareoCargadoTab';
import TareoPreviaTab from '../components/TareoPreviaTab';
import { periodoActual } from '../constantes';

const PESTANAS = [
  { valor: 'marcas', texto: 'Marcas del período' },
  { valor: 'tareo', texto: 'Tareo (vista previa)' },
  { valor: 'cargado', texto: 'Tareo cargado (planilla)' },
  { valor: 'reglas', texto: 'Justificaciones y reglas' },
  { valor: 'horarios', texto: 'Horarios y turnos' },
  { valor: 'importar', texto: 'Importar marcas' },
  { valor: 'relojes', texto: 'Relojes y enlaces' },
];

/**
 * Control de asistencia: importar el Excel de los relojes, enlazar cada n.° con su
 * trabajador, revisar / corregir marcas, horarios y turnos (fijo + rol mensual) y la
 * VISTA PREVIA del tareo. Nada se escribe en planilla (PLA_TAREO_DECO) hasta que
 * RR.HH. verifique (ver SIS_RRHH/docs/modulo-asistencia.md).
 */
export default function AsistenciaPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'marcas';
  const periodo = params.get('periodo') ?? periodoActual();
  const [aviso, setAviso] = useState(null);

  const cambiar = (c) => {
    const n = { tab, periodo, ...c };
    const limpio = {};
    if (n.tab !== 'marcas') limpio.tab = n.tab;
    if (n.periodo !== periodoActual()) limpio.periodo = n.periodo;
    setParams(limpio, { replace: true });
  };

  useEffect(() => {
    if (!aviso || aviso.tipo === 'error') return undefined;
    const id = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(id);
  }, [aviso]);

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-4 px-6 py-5">
        <div className="flex-[1_1_320px]">
          <nav aria-label="Ruta" className="text-[13px] font-medium text-gris">Tiempo y ausencias › <span className="font-semibold text-tinta">Asistencia</span></nav>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight">Control de asistencia</h1>
          <p className="mt-1 text-sm text-gris">Marcas de los relojes biométricos por trabajador y día. Período de tareo del 21 al 20.</p>
        </div>
        {['marcas', 'tareo', 'horarios', 'reglas'].includes(tab) && (
          <label className="flex flex-col gap-1.5">
            <span className="label">Período (tareo)</span>
            <input className="field" type="month" value={periodo} onChange={(e) => e.target.value && cambiar({ periodo: e.target.value })} />
          </label>
        )}
      </section>

      <div className="overflow-x-auto">
        <Segmentado etiqueta="Sección" valor={tab} onCambio={(v) => cambiar({ tab: v })} opciones={PESTANAS} />
      </div>

      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />

      {tab === 'marcas' && <MarcasTab key={periodo} periodo={periodo} onAviso={setAviso} />}
      {tab === 'tareo' && <TareoPreviaTab key={periodo} periodo={periodo} onAviso={setAviso} />}
      {tab === 'cargado' && <TareoCargadoTab />}
      {tab === 'reglas' && <ReglasTab periodo={periodo} onAviso={setAviso} />}
      {tab === 'horarios' && <HorariosTab periodo={periodo} onAviso={setAviso} />}
      {tab === 'importar' && <ImportarTab onAviso={setAviso} />}
      {tab === 'relojes' && <RelojesTab onAviso={setAviso} />}
    </>
  );
}
