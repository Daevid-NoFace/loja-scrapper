import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import App from "./App";
import { AssistantChatProvider } from "./api/assistantChat";
import Processos from "./pages/Processos";
import Catalogo from "./pages/Catalogo";
import Comparador from "./pages/Comparador";
import Historico from "./pages/Historico";
import Alertas from "./pages/Alertas";
import Assistente from "./pages/Assistente";
import Ajustes from "./pages/Ajustes";
import "./styles/tokens.css";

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
      { path: "historico", element: <Historico /> },
      { path: "alertas", element: <Alertas /> },
      { path: "assistente", element: <Assistente /> },
      { path: "ajustes", element: <Ajustes /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <AssistantChatProvider>
        <RouterProvider router={router} />
      </AssistantChatProvider>
    </QueryClientProvider>
  </StrictMode>,
);
