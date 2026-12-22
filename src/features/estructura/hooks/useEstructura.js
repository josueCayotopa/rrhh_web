import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../../../api/endpoints/estructura';
import { useEmpresas } from '../../../context/EmpresaContext';

export function useEstructura() {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['estructura', 'resumen', seleccionadas],
    queryFn: () => api.getEstructura(seleccionadas),
    placeholderData: (previo) => previo,
  });
}

export function usePersonalNodo(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['estructura', 'personal', seleccionadas, filtros],
    queryFn: () => api.getPersonalNodo(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

/** Asignación masiva: refresca estructura, evaluaciones, contratos ("por evaluar") e inicio. */
export function useAsignarEvaluaciones() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: api.asignarEvaluaciones,
    onSuccess: () => {
      ['estructura', 'evaluaciones', 'contratos', 'inicio'].forEach((k) => cliente.invalidateQueries({ queryKey: [k] }));
    },
  });
}

// ── Organigrama, plazas, puestos y jefes ────────────────────────────────────
const conEmpresas = (clave, fn) => function useConsulta(filtros, opciones = {}) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['estructura', clave, seleccionadas, filtros],
    queryFn: () => fn(seleccionadas, filtros),
    placeholderData: (previo) => previo,
    ...opciones,
  });
};
export const useOrganigrama = conEmpresas('organigrama', (e) => api.getOrganigrama(e));
export const usePlazas = conEmpresas('plazas', api.getPlazas);
export const useSinPlaza = conEmpresas('sin-plaza', api.getSinPlaza);
export const usePuestos = conEmpresas('puestos', api.getPuestos);
export const useJefes = conEmpresas('jefes', api.getJefes);

export const useCatalogosOrg = (empresa) => useQuery({
  queryKey: ['estructura', 'catalogos', empresa], queryFn: () => api.getCatalogosOrg(empresa), enabled: Boolean(empresa), staleTime: 60000,
});

/** Cualquier cambio de plazas/puestos/jefes refresca todo el módulo de estructura. */
export function useAccionOrg(fn) {
  const cliente = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => cliente.invalidateQueries({ queryKey: ['estructura'] }) });
}
