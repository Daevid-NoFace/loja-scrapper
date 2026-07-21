import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

/* ────────────────────────────────────────────────────────────────────────────
   App i18n — pt-PT (default), es, en. One typed dictionary per language; the
   Portuguese shape is the source of truth. Parametric strings are functions.
   Number/date locale follows the language (lib/format.ts reads getLang()).
   ──────────────────────────────────────────────────────────────────────────── */

export type Lang = "pt" | "es" | "en";

export const LANGS: Lang[] = ["pt", "es", "en"];

export const LOCALE: Record<Lang, string> = {
  pt: "pt-PT",
  es: "es-ES",
  en: "en-GB",
};

const pt = {
  // App shell
  navProcessos: "Processos",
  navCatalogo: "Catálogo",
  navComparador: "Comparador",
  navHistorico: "Histórico",
  navAlertas: "Alertas",
  navAssistente: "Assistente",
  navAjustes: "Ajustes",
  expandMenu: "Expandir menu",
  collapseMenu: "Colapsar menu",
  storesStale: (n: number) => `${n} loja${n > 1 ? "s" : ""} desatualizada${n > 1 ? "s" : ""}`,
  dataFresh: "dados atualizados",
  productsWord: "produtos",
  loading: "a carregar…",
  searching: "a procurar…",
  noResults: "Sem resultados",

  // Processos
  procTitle: "Processos de Colheita",
  procHint: "Controle os scrapes em tempo real. Atualiza a cada 3 segundos enquanto corre.",
  procRunning: "Colheita em andamento",
  procIdle: "Inativo",
  procStartTitle: "Iniciar colheita",
  procStartHint: "Escolha uma loja ou recolha todas de uma vez.",
  procAll: "Todos",
  procStop: "Parar",
  procMetricProducts: "Produtos",
  procMetricProductsFoot: "catalogados",
  procMetricPromo: "Em promoção",
  procMetricPromoFoot: "ativos agora",
  procMetricErrors: "Erros",
  procMetricErrorsFoot: "últimas execuções",
  procLogTitle: "Registo em tempo real",
  procLogHint: "Saída do scrape em execução.",
  procRunsTitle: "Histórico de execuções",
  procColStore: "Loja",
  procColStatus: "Estado",
  procColProducts: "Produtos",
  procColStart: "Início",
  procNoRuns: "Sem execuções registadas",
  procStoresTitle: "Lojas",
  procStoresHint: "Estado por fonte",
  promoWord: "promo",
  statusOk: "concluído",
  statusRunning: "em curso",
  statusError: "erro",
  statusAborted: "abortado",
  healthNoData: "sem dados",
  healthStale: "desatualizado",

  // Catálogo
  catTitle: "Catálogo de Produtos",
  catHint: "Pesquise em português. A busca compreende acentos e variações.",
  catPlaceholder: "azeite virgem extra, leite meio gordo…",
  catOnlyPromos: "Apenas promoções",
  catResults: "resultados",
  tblStore: "Loja",
  tblProduct: "Produto",
  tblPrice: "Preço",
  tblUnitPrice: "€/unid.",
  tblOpen: "abrir",
  tblEmptyHelp: "Tente outro termo — a busca compreende acentos e plurais.",

  // Comparador
  cmpTitle: "Comparador entre Lojas",
  cmpHint: "Compare preços. A melhor opção por €/kg ou €/L aparece em destaque.",
  cmpPlaceholder: "leite uht meio gordo 1l",
  cmpQueryUsed: "a comparar por",
  cmpEmptyMain: "Digite um produto para comparar entre as três lojas.",
  cmpEmptyHelp: "A melhor etiqueta por €/kg ou €/L ganha o destaque.",
  cmpBest: "Melhor €/unidade",
  /** {unit} = kg | L | un — the basis the winner was actually ranked on. */
  cmpBestUnit: "Melhor €/{unit}",
  /** {qty} = "250 g", {price} = "1,57 €" — smallest amount the store will sell. */
  cmpMinPurchase: "mín. {qty} → {price}",
  cmpOpenInStore: "Abrir na loja online",

  // Histórico
  histTitle: "Evolução de Preços",
  histHint: "Acompanhe variações ao longo do tempo. Uma linha só muda quando o preço muda.",
  histPlaceholder: "azeite",
  histMax: "Máximo de 5 produtos.",
  histChartTitle: "Gráfico",
  histChartHint: "€ ao longo do tempo (preço com promoção quando ativa).",
  histEmptyMain: "Selecione produtos para ver o histórico.",
  histEmptyHelp: "Pesquise acima e escolha até 5 produtos para sobrepor.",

  // Alertas
  alTitle: "Alertas de Preço",
  alHint: "Vigia um produto; recebe notificação quando atinge o teu alvo ou um mínimo histórico.",
  alNewTitle: "Nova vigia",
  alNewHint: "O alvo é opcional — sem alvo, alerta em mínimos históricos.",
  alQueryLabel: "Produto (em português)",
  alTargetPrice: "Alvo €",
  alTargetUnit: "Alvo €/un.",
  alWatch: "Vigiar",
  alActiveTitle: "Vigias ativas",
  alEmptyMain: "Ainda sem vigias.",
  alEmptyHelp: "Crie uma acima — avisamos quando o preço atingir o alvo.",
  alPause: "Pausar",
  alResume: "Retomar",
  alRemove: "Remover",
  alTarget: (v: string) => `alvo ${v}€`,
  alTargetPerUnit: (v: string) => `alvo ${v}/un.`,
  alHistoricMin: "mínimo histórico",
  alNoMatch: "Sem produtos correspondentes no catálogo.",

  // Assistente
  asTitle: "Assistente IA",
  asHint: "Perguntas sobre preços; o modelo consulta o catálogo em tempo real.",
  asClear: "Limpar",
  asUnconfigured: "Nenhum modelo configurado. Define o fornecedor e a chave em",
  asEmptyMain: "Pergunta em linguagem natural — o modelo consulta o catálogo.",
  asExamples: [
    "Qual o azeite mais barato?",
    "Promoções de café esta semana",
    "Compara o preço do arroz entre lojas",
  ],
  asPlaceholder: "Pergunta sobre preços, promoções, comparações…",
  asStop: "Parar",
  asSend: "Enviar",
  asReasoning: "raciocínio",
  asThinking: "a pensar…",
  asThinkingBig: "A pensar…",
  asTruncated: "(resposta truncada — limite de tokens)",

  // Ajustes
  ajTitle: "Ajustes e Manutenção",
  ajHint: "Categorias por loja, horário do scrape diário e limpeza da base de dados.",
  ajCatsTitle: "Categorias por loja",
  ajCatsHint: "Desmarcar = fora do próximo scrape.",
  ajNoCats: "sem categorias ainda",
  ajActive: (n: number, total: number) => `${n}/${total} ativas`,
  ajSchedTitle: "Horário do scrape diário",
  ajSchedHint: "Reagenda o serviço launchd.",
  ajHour: "Hora",
  ajMinute: "Minuto",
  ajApply: "Aplicar",
  ajSchedApplied: (t: string) => `Scrape agora às ${t}`,
  ajMaintTitle: "Manutenção da base de dados",
  ajClearRuns: "Limpar execuções com erro",
  ajClear: "Limpar",
  ajPurgePre: "Purgar inativos >",
  ajPurgePost: "dias",
  ajPurge: "Purgar",
  ajVacuum: "Compactar base (VACUUM)",
  ajExport: "Exportar produtos ativos",
  ajRunsRemoved: (n: number) => `${n} execuções removidas. `,
  ajPurged: (n: number) => `${n} produtos purgados. `,
  ajVacuumed: "Base compactada.",
  ajAiTitle: "Assistente IA",
  ajAiHint:
    "Perguntas sobre preços em linguagem natural. Compatível com OpenAI, OpenRouter ou modelos locais (Ollama, LM Studio).",
  ajProvider: "Fornecedor",
  ajModel: "Modelo",
  ajApiKey: "Chave API",
  ajKeySaved: "guardada",
  ajKeyPlaceholderHas: "•••• (vazio mantém a atual)",
  ajKeyPlaceholderNone: "sk-…  (vazio para modelos locais)",
  ajSave: "Guardar",
  ajTest: "Testar ligação",
  ajTesting: "A testar…",
  ajRemoveKey: "Remover chave",
  ajConfigured: "Configurado",
  ajUnconfigured: "Por configurar",
  ajSaved: "Definições guardadas.",
  ajTestOk: "Ligação OK.",
  ajTestFail: (e: string) => `Falhou: ${e}`,
  ajStateTitle: "Estado geral",
  ajColPromo: "Em promo",
  ajColUpdated: "Atualizado",

  // Language names (for the switcher tooltip)
  langName: "Português",
};

export type Dict = typeof pt;

const es: Dict = {
  navProcessos: "Procesos",
  navCatalogo: "Catálogo",
  navComparador: "Comparador",
  navHistorico: "Histórico",
  navAlertas: "Alertas",
  navAssistente: "Asistente",
  navAjustes: "Ajustes",
  expandMenu: "Expandir menú",
  collapseMenu: "Plegar menú",
  storesStale: (n) => `${n} tienda${n > 1 ? "s" : ""} desactualizada${n > 1 ? "s" : ""}`,
  dataFresh: "datos actualizados",
  productsWord: "productos",
  loading: "cargando…",
  searching: "buscando…",
  noResults: "Sin resultados",

  procTitle: "Procesos de Recolección",
  procHint: "Controla los scrapes en tiempo real. Se actualiza cada 3 segundos mientras corre.",
  procRunning: "Recolección en curso",
  procIdle: "Inactivo",
  procStartTitle: "Iniciar recolección",
  procStartHint: "Elige una tienda o recoge todas a la vez.",
  procAll: "Todas",
  procStop: "Parar",
  procMetricProducts: "Productos",
  procMetricProductsFoot: "catalogados",
  procMetricPromo: "En promoción",
  procMetricPromoFoot: "activos ahora",
  procMetricErrors: "Errores",
  procMetricErrorsFoot: "últimas ejecuciones",
  procLogTitle: "Registro en tiempo real",
  procLogHint: "Salida del scrape en ejecución.",
  procRunsTitle: "Historial de ejecuciones",
  procColStore: "Tienda",
  procColStatus: "Estado",
  procColProducts: "Productos",
  procColStart: "Inicio",
  procNoRuns: "Sin ejecuciones registradas",
  procStoresTitle: "Tiendas",
  procStoresHint: "Estado por fuente",
  promoWord: "promo",
  statusOk: "completado",
  statusRunning: "en curso",
  statusError: "error",
  statusAborted: "abortado",
  healthNoData: "sin datos",
  healthStale: "desactualizado",

  catTitle: "Catálogo de Productos",
  catHint: "Busca en portugués. La búsqueda entiende acentos y variaciones.",
  catPlaceholder: "azeite virgem extra, leite meio gordo…",
  catOnlyPromos: "Solo promociones",
  catResults: "resultados",
  tblStore: "Tienda",
  tblProduct: "Producto",
  tblPrice: "Precio",
  tblUnitPrice: "€/unid.",
  tblOpen: "abrir",
  tblEmptyHelp: "Prueba otro término — la búsqueda entiende acentos y plurales.",

  cmpTitle: "Comparador entre Tiendas",
  cmpHint: "Compara precios. La mejor opción por €/kg o €/L aparece destacada.",
  cmpPlaceholder: "leite uht meio gordo 1l",
  cmpQueryUsed: "comparando por",
  cmpEmptyMain: "Escribe un producto para comparar entre las tres tiendas.",
  cmpEmptyHelp: "La mejor etiqueta por €/kg o €/L gana el destaque.",
  cmpBest: "Mejor €/unidad",
  cmpBestUnit: "Mejor €/{unit}",
  cmpMinPurchase: "mín. {qty} → {price}",
  cmpOpenInStore: "Abrir en la tienda online",

  histTitle: "Evolución de Precios",
  histHint: "Sigue las variaciones a lo largo del tiempo. Una línea solo cambia cuando cambia el precio.",
  histPlaceholder: "azeite",
  histMax: "Máximo de 5 productos.",
  histChartTitle: "Gráfico",
  histChartHint: "€ a lo largo del tiempo (precio con promoción cuando está activa).",
  histEmptyMain: "Selecciona productos para ver el histórico.",
  histEmptyHelp: "Busca arriba y elige hasta 5 productos para superponer.",

  alTitle: "Alertas de Precio",
  alHint: "Vigila un producto; recibe aviso cuando alcanza tu objetivo o un mínimo histórico.",
  alNewTitle: "Nueva vigilancia",
  alNewHint: "El objetivo es opcional — sin objetivo, alerta en mínimos históricos.",
  alQueryLabel: "Producto (en portugués)",
  alTargetPrice: "Objetivo €",
  alTargetUnit: "Objetivo €/un.",
  alWatch: "Vigilar",
  alActiveTitle: "Vigilancias activas",
  alEmptyMain: "Aún sin vigilancias.",
  alEmptyHelp: "Crea una arriba — avisamos cuando el precio alcance el objetivo.",
  alPause: "Pausar",
  alResume: "Reanudar",
  alRemove: "Eliminar",
  alTarget: (v) => `objetivo ${v}€`,
  alTargetPerUnit: (v) => `objetivo ${v}/un.`,
  alHistoricMin: "mínimo histórico",
  alNoMatch: "Sin productos correspondientes en el catálogo.",

  asTitle: "Asistente IA",
  asHint: "Preguntas sobre precios; el modelo consulta el catálogo en tiempo real.",
  asClear: "Limpiar",
  asUnconfigured: "Ningún modelo configurado. Define el proveedor y la clave en",
  asEmptyMain: "Pregunta en lenguaje natural — el modelo consulta el catálogo.",
  asExamples: [
    "¿Cuál es el aceite de oliva más barato?",
    "Promociones de café esta semana",
    "Compara el precio del arroz entre tiendas",
  ],
  asPlaceholder: "Pregunta sobre precios, promociones, comparaciones…",
  asStop: "Parar",
  asSend: "Enviar",
  asReasoning: "razonamiento",
  asThinking: "pensando…",
  asThinkingBig: "Pensando…",
  asTruncated: "(respuesta truncada — límite de tokens)",

  ajTitle: "Ajustes y Mantenimiento",
  ajHint: "Categorías por tienda, horario del scrape diario y limpieza de la base de datos.",
  ajCatsTitle: "Categorías por tienda",
  ajCatsHint: "Desmarcar = fuera del próximo scrape.",
  ajNoCats: "sin categorías todavía",
  ajActive: (n, total) => `${n}/${total} activas`,
  ajSchedTitle: "Horario del scrape diario",
  ajSchedHint: "Reprograma el servicio launchd.",
  ajHour: "Hora",
  ajMinute: "Minuto",
  ajApply: "Aplicar",
  ajSchedApplied: (t) => `Scrape ahora a las ${t}`,
  ajMaintTitle: "Mantenimiento de la base de datos",
  ajClearRuns: "Limpiar ejecuciones con error",
  ajClear: "Limpiar",
  ajPurgePre: "Purgar inactivos >",
  ajPurgePost: "días",
  ajPurge: "Purgar",
  ajVacuum: "Compactar base (VACUUM)",
  ajExport: "Exportar productos activos",
  ajRunsRemoved: (n) => `${n} ejecuciones eliminadas. `,
  ajPurged: (n) => `${n} productos purgados. `,
  ajVacuumed: "Base compactada.",
  ajAiTitle: "Asistente IA",
  ajAiHint:
    "Preguntas sobre precios en lenguaje natural. Compatible con OpenAI, OpenRouter o modelos locales (Ollama, LM Studio).",
  ajProvider: "Proveedor",
  ajModel: "Modelo",
  ajApiKey: "Clave API",
  ajKeySaved: "guardada",
  ajKeyPlaceholderHas: "•••• (vacío mantiene la actual)",
  ajKeyPlaceholderNone: "sk-…  (vacío para modelos locales)",
  ajSave: "Guardar",
  ajTest: "Probar conexión",
  ajTesting: "Probando…",
  ajRemoveKey: "Eliminar clave",
  ajConfigured: "Configurado",
  ajUnconfigured: "Por configurar",
  ajSaved: "Ajustes guardados.",
  ajTestOk: "Conexión OK.",
  ajTestFail: (e) => `Falló: ${e}`,
  ajStateTitle: "Estado general",
  ajColPromo: "En promo",
  ajColUpdated: "Actualizado",

  langName: "Español",
};

const en: Dict = {
  navProcessos: "Processes",
  navCatalogo: "Catalog",
  navComparador: "Compare",
  navHistorico: "History",
  navAlertas: "Alerts",
  navAssistente: "Assistant",
  navAjustes: "Settings",
  expandMenu: "Expand menu",
  collapseMenu: "Collapse menu",
  storesStale: (n) => `${n} store${n > 1 ? "s" : ""} out of date`,
  dataFresh: "data up to date",
  productsWord: "products",
  loading: "loading…",
  searching: "searching…",
  noResults: "No results",

  procTitle: "Harvest Processes",
  procHint: "Control scrapes in real time. Updates every 3 seconds while running.",
  procRunning: "Harvest in progress",
  procIdle: "Idle",
  procStartTitle: "Start harvest",
  procStartHint: "Pick one store or harvest all at once.",
  procAll: "All",
  procStop: "Stop",
  procMetricProducts: "Products",
  procMetricProductsFoot: "cataloged",
  procMetricPromo: "On promotion",
  procMetricPromoFoot: "active now",
  procMetricErrors: "Errors",
  procMetricErrorsFoot: "recent runs",
  procLogTitle: "Live log",
  procLogHint: "Output of the running scrape.",
  procRunsTitle: "Run history",
  procColStore: "Store",
  procColStatus: "Status",
  procColProducts: "Products",
  procColStart: "Started",
  procNoRuns: "No runs recorded",
  procStoresTitle: "Stores",
  procStoresHint: "Status per source",
  promoWord: "promo",
  statusOk: "done",
  statusRunning: "running",
  statusError: "error",
  statusAborted: "aborted",
  healthNoData: "no data",
  healthStale: "out of date",

  catTitle: "Product Catalog",
  catHint: "Search in Portuguese. The search understands accents and variations.",
  catPlaceholder: "azeite virgem extra, leite meio gordo…",
  catOnlyPromos: "Promotions only",
  catResults: "results",
  tblStore: "Store",
  tblProduct: "Product",
  tblPrice: "Price",
  tblUnitPrice: "€/unit",
  tblOpen: "open",
  tblEmptyHelp: "Try another term — the search understands accents and plurals.",

  cmpTitle: "Store Comparison",
  cmpHint: "Compare prices. The best option by €/kg or €/L is highlighted.",
  cmpPlaceholder: "leite uht meio gordo 1l",
  cmpQueryUsed: "comparing by",
  cmpEmptyMain: "Type a product to compare across the three stores.",
  cmpEmptyHelp: "The best price tag by €/kg or €/L wins the spotlight.",
  cmpBest: "Best €/unit",
  cmpBestUnit: "Best €/{unit}",
  cmpMinPurchase: "min. {qty} → {price}",
  cmpOpenInStore: "Open in the online store",

  histTitle: "Price History",
  histHint: "Track changes over time. A line only moves when the price changes.",
  histPlaceholder: "azeite",
  histMax: "Maximum of 5 products.",
  histChartTitle: "Chart",
  histChartHint: "€ over time (promo price when active).",
  histEmptyMain: "Select products to see their history.",
  histEmptyHelp: "Search above and pick up to 5 products to overlay.",

  alTitle: "Price Alerts",
  alHint: "Watch a product; get notified when it hits your target or an all-time low.",
  alNewTitle: "New watch",
  alNewHint: "The target is optional — without one, alerts fire on all-time lows.",
  alQueryLabel: "Product (in Portuguese)",
  alTargetPrice: "Target €",
  alTargetUnit: "Target €/unit",
  alWatch: "Watch",
  alActiveTitle: "Active watches",
  alEmptyMain: "No watches yet.",
  alEmptyHelp: "Create one above — we alert you when the price hits the target.",
  alPause: "Pause",
  alResume: "Resume",
  alRemove: "Remove",
  alTarget: (v) => `target ${v}€`,
  alTargetPerUnit: (v) => `target ${v}/unit`,
  alHistoricMin: "all-time low",
  alNoMatch: "No matching products in the catalog.",

  asTitle: "AI Assistant",
  asHint: "Price questions; the model queries the catalog in real time.",
  asClear: "Clear",
  asUnconfigured: "No model configured. Set the provider and key in",
  asEmptyMain: "Ask in natural language — the model queries the catalog.",
  asExamples: [
    "What's the cheapest olive oil?",
    "Coffee promotions this week",
    "Compare rice prices across stores",
  ],
  asPlaceholder: "Ask about prices, promotions, comparisons…",
  asStop: "Stop",
  asSend: "Send",
  asReasoning: "reasoning",
  asThinking: "thinking…",
  asThinkingBig: "Thinking…",
  asTruncated: "(response truncated — token limit)",

  ajTitle: "Settings & Maintenance",
  ajHint: "Per-store categories, daily scrape schedule and database cleanup.",
  ajCatsTitle: "Categories per store",
  ajCatsHint: "Unchecked = excluded from the next scrape.",
  ajNoCats: "no categories yet",
  ajActive: (n, total) => `${n}/${total} active`,
  ajSchedTitle: "Daily scrape schedule",
  ajSchedHint: "Reschedules the launchd service.",
  ajHour: "Hour",
  ajMinute: "Minute",
  ajApply: "Apply",
  ajSchedApplied: (t) => `Scrape now at ${t}`,
  ajMaintTitle: "Database maintenance",
  ajClearRuns: "Clear failed runs",
  ajClear: "Clear",
  ajPurgePre: "Purge inactive >",
  ajPurgePost: "days",
  ajPurge: "Purge",
  ajVacuum: "Compact database (VACUUM)",
  ajExport: "Export active products",
  ajRunsRemoved: (n) => `${n} runs removed. `,
  ajPurged: (n) => `${n} products purged. `,
  ajVacuumed: "Database compacted.",
  ajAiTitle: "AI Assistant",
  ajAiHint:
    "Natural-language price questions. Compatible with OpenAI, OpenRouter or local models (Ollama, LM Studio).",
  ajProvider: "Provider",
  ajModel: "Model",
  ajApiKey: "API key",
  ajKeySaved: "saved",
  ajKeyPlaceholderHas: "•••• (empty keeps the current one)",
  ajKeyPlaceholderNone: "sk-…  (empty for local models)",
  ajSave: "Save",
  ajTest: "Test connection",
  ajTesting: "Testing…",
  ajRemoveKey: "Remove key",
  ajConfigured: "Configured",
  ajUnconfigured: "Not configured",
  ajSaved: "Settings saved.",
  ajTestOk: "Connection OK.",
  ajTestFail: (e) => `Failed: ${e}`,
  ajStateTitle: "Overview",
  ajColPromo: "On promo",
  ajColUpdated: "Updated",

  langName: "English",
};

const STRINGS: Record<Lang, Dict> = { pt, es, en };

/* ── Module-level current language, so non-React helpers (lib/format.ts,
      api/chatStream.ts) can read it without threading props. The provider is
      the only writer; components re-render via context. ── */
const LANG_KEY = "app.lang";

function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === "pt" || stored === "es" || stored === "en") return stored;
  } catch {
    /* storage unavailable */
  }
  return "pt";
}

let current: Lang = initialLang();

export function getLang(): Lang {
  return current;
}

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  d: Dict;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);

  const setLang = (l: Lang) => {
    current = l;
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* non-fatal */
    }
  };

  useEffect(() => {
    document.documentElement.lang = LOCALE[lang];
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, d: STRINGS[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
