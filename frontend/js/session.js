const KEY = "adrenaline_token";
// Mantém o JWT apenas na aba atual, reduzindo o tempo de persistência em dispositivos compartilhados.
export const getToken = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* modo privado */ } };
