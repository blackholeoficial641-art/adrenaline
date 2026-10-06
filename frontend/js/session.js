const KEY = "adrenaline_token";
// Trade-off documentado no README: localStorage é simples para o MVP, mas exposto a XSS.
// Por isso todo conteúdo dinâmico é escapado (utils.html) e há CSP recomendado em produção.
export const getToken = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* modo privado */ } };
