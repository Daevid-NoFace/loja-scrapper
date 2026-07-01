import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import App from "./App";
import { AssistantChatProvider } from "./api/assistantChat";
import { I18nProvider, useI18n } from "./lib/i18n";
import Processos from "./pages/Processos";
import Catalogo from "./pages/Catalogo";
import Comparador from "./pages/Comparador";
import Alertas from "./pages/Alertas";
import Assistente from "./pages/Assistente";
import Ajustes from "./pages/Ajustes";
import "./styles/tokens.css";

// Recharts is ~2/3 of the bundle — only Histórico pays for it.
const Historico = lazy(() => import("./pages/Historico"));

function PageLoading() {
  const { d } = useI18n();
  return (
    <p className="animate-pulse py-16 text-center font-mono text-body text-ink-4">
      {d.loading}
    </p>
  );
}

const qc = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 30_000 } },
});

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Navigate to="/processos" replace /> },
      { path: "processos", element: <Processos /> },
      { path: "catalogo", element: <Catalogo /> },
      { path: "comparador", element: <Comparador /> },
      {
        path: "historico",
        element: (
          <Suspense fallback={<PageLoading />}>
            <Historico />
          </Suspense>
        ),
      },
      { path: "alertas", element: <Alertas /> },
      { path: "assistente", element: <Assistente /> },
      { path: "ajustes", element: <Ajustes /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <QueryClientProvider client={qc}>
        <AssistantChatProvider>
          <RouterProvider router={router} />
        </AssistantChatProvider>
      </QueryClientProvider>
    </I18nProvider>
  </StrictMode>,
);
