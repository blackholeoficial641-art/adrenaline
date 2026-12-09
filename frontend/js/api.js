import { API_BASE } from "./config.js";
import { getToken } from "./session.js";
import { qs } from "./utils.js";

export class ApiError extends Error {
    constructor(status, code, message, fields = null, extra = {}) {
        super(message);
        Object.assign(this, { status, code, fields, extra });
    }
}

const SESSION_CODES = ["token_expired", "invalid_token", "unauthorized"];

async function request(method, path, { body, query } = {}) {
    const headers = { Accept: "application/json" };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const isMultipart = typeof FormData !== "undefined" && body instanceof FormData;
    if (body !== undefined && !isMultipart) headers["Content-Type"] = "application/json";
    let res;
    try {
        res = await fetch(API_BASE + path + (query ? qs(query) : ""), {
            method, headers, body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, "network", "Não foi possível conectar ao servidor. Verifique se a API está rodando.");
    }
    let data = null;
    try { data = await res.json(); } catch { /* corpo vazio */ }
    if (!res.ok) {
        const e = (data && data.error) || {};
        const { code, message, fields, ...extra } = e;
        if (res.status === 401 && SESSION_CODES.includes(code) && token) window.dispatchEvent(new CustomEvent("session-expired"));
        throw new ApiError(res.status, code || "error", message || "Algo deu errado. Tente novamente.", fields, extra);
    }
    return data;
}

export const api = {
    get: (p, query) => request("GET", p, { query }),
    post: (p, body) => request("POST", p, { body }),
    patch: (p, body) => request("PATCH", p, { body }),
};
