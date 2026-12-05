import type { Instrumentation } from "next";

/** Todo erro não tratado de página, ação ou rota passa por aqui (Next 15). */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { reportError } = await import("@/server/monitoring");
  reportError("request", err, {
    method: request.method,
    // Sem query string: pode carregar token ou dado pessoal.
    path: request.path.split("?")[0],
    routeType: context.routeType,
    route: context.routePath,
  });
};
