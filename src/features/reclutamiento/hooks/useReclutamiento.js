import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../../../api/endpoints/reclutamiento';
import { useEmpresas } from '../../../context/EmpresaContext';

export function useRequerimientos(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['reclutamiento', 'lista', seleccionadas, filtros],
    queryFn: () => api.getRequerimientos(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export const useRequerimiento = (empresa, id) => useQuery({
  queryKey: ['reclutamiento', 'detalle', empresa, id], queryFn: () => api.getRequerimiento(empresa, id), enabled: Boolean(empresa && id),
});

/** Cambios en reclutamiento refrescan también el organigrama (plazas creadas / reservadas). */
export function useAccionRec(fn) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => ['reclutamiento', 'estructura'].forEach((k) => cliente.invalidateQueries({ queryKey: [k] })),
  });
}
