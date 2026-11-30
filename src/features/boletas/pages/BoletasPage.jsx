import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Aviso, Segmentado } from '../../../components/ui';
import RegistroTab from '../components/RegistroTab';
import SeguimientoTab from '../components/SeguimientoTab';

const PESTANAS = [
  { valor: 'seguimiento', texto: 'Seguimiento de conformidad' },
  { valor: 'registro', texto: 'Registro de visualizaciones' },
];

/**
 * Boletas en la intranet. El trabajador abre su boleta (acuse de recepción) y luego
 * da su conformidad o la observa. "Seguimiento" muestra, por período, el estado de
 * todo el personal con planilla; "Registro" cada visualización con su dispositivo.
 */
export default function BoletasPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'seguimiento';
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    if (!aviso || aviso.tipo === 'error') return undefined;
    const id = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(id);
  }, [aviso]);

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-4 px-6 py-5">
        <div className="flex-[1_1_320px]">
          <nav aria-label="Ruta" className="text-[13px] font-medium text-gris">Documentos › <span className="font-semibold text-tinta">Boletas</span></nav>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight">Boletas en la intranet</h1>
          <p className="mt-1 text-sm text-gris">Quién recibió su boleta, quién dio su conformidad y qué observaciones hicieron los trabajadores.</p>
        </div>
      </section>

      <div className="overflow-x-auto">
        <Segmentado etiqueta="Sección" valor={tab} onCambio={(v) => setParams(v === 'seguimiento' ? {} : { tab: v }, { replace: true })} opciones={PESTANAS} />
      </div>

      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />

      {tab === 'seguimiento' ? <SeguimientoTab onAviso={setAviso} /> : <RegistroTab />}
    </>
  );
}
