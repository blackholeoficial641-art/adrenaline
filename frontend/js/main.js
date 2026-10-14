import { auth, initAuth, onAuthChange, refreshUnread } from "./auth.js";
import { closeMenu, renderFooter, renderNavbar } from "./components/layout.js";
import { navigate, resolve, route } from "./router.js";
import { setToken } from "./session.js";
import { toast } from "./components/ui.js";
import { $ } from "./utils.js";

const page = (file, name = "render") => () => import(`./pages/${file}.js?v=20261014-checkout`).then((m) => m[name]);
const USER = "USER", COMPANY = "COMPANY";

route("/", page("home"));
route("/login", page("auth", "renderLogin"));
route("/cadastro", page("auth", "renderRegister"));
route("/esportes", page("sports", "renderList"));
route("/esportes/:id", page("sports", "renderDetail"));
route("/locais", page("locations", "renderList"));
route("/locais/:id", page("locations", "renderDetail"));
route("/eventos", page("events", "renderList"));
route("/eventos/:id", page("events", "renderDetail"));
route("/loja", page("marketplace", "renderShop"));
route("/pagamento", page("payment", "renderPayment"), { auth: USER });
route("/pagamento/revisao", page("payment", "renderReview"), { auth: USER });
route("/pagamento/provedor", page("payment", "renderProvider"), { auth: USER });
route("/pagamento/aguarde", page("payment", "renderWaiting"), { auth: USER });
route("/pesquisa", page("search"));
route("/explorar", page("search"));
route("/mapa", page("locations", "renderMap"));
route("/quiz", page("quiz"));
route("/perfil", page("account", "renderProfile"), { auth: true });
route("/minhas-reservas", page("account", "renderReservations"), { auth: USER });
route("/notificacoes", page("account", "renderNotifications"), { auth: true });
route("/empresa", page("company", "renderDashboard"), { auth: COMPANY });
route("/empresa/local", page("company", "renderLocais"), { auth: COMPANY });
route("/empresa/reservas", page("company", "renderReservas"), { auth: COMPANY });
route("/empresa/assistente", page("company", "renderAssistant"), { auth: COMPANY });
route("/empresa/eventos", page("company", "renderEventos"), { auth: COMPANY });
route("/empresa/avaliacoes", page("company", "renderAvaliacoes"), { auth: COMPANY });

const app = $("#app");
const hooks = {
    beforeRender: (path) => { closeMenu(); renderNavbar(path); document.title = "Adrenaline | Esportes Radicais"; },
    afterRender: (view) => {
        window.scrollTo(0, 0);
        // Move o foco para o conteúdo (leitores de tela anunciam a nova página)
        (view.querySelector("h1") || app).setAttribute("tabindex", "-1");
        (view.querySelector("h1") || app).focus({ preventScroll: true });
        refreshUnread();
    },
};
const go = () => resolve(app, hooks);

window.addEventListener("hashchange", go);
window.addEventListener("session-expired", () => {
    setToken(null); auth.user = null; auth.unread = 0;
    toast("Sua sessão expirou. Entre novamente.", "error");
    navigate(`/login?next=${encodeURIComponent(location.hash.slice(1) || "/")}`);
});
// Re-renderiza a navbar quando login/logout/contagem mudam (sem recarregar a página)
onAuthChange(() => renderNavbar(location.hash.slice(1).split("?")[0] || "/"));

renderFooter();
await initAuth();
go();
