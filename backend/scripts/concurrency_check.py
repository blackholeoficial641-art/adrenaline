"""Prova prática do controle de vagas sob concorrência (rode contra a API real com MySQL).

Uso:  python scripts/concurrency_check.py [http://127.0.0.1:5000/api]
Cria 3 contas descartáveis; uma ocupa todas as vagas menos 1 de um evento e as outras duas disputam a
ÚLTIMA vaga ao mesmo tempo (barreira de threads). Esperado: exatamente 1x HTTP 201 e 1x HTTP 409.
Evento usado: o primeiro com >= 3 vagas e preço qualquer (consome vagas reais do seed; rode `flask seed --reset` depois).
"""
import json
import sys
import threading
import urllib.error
import urllib.request
import uuid

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5000/api"


def call(method, path, body=None, token=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def new_user(tag):
    email = f"{tag}-{uuid.uuid4().hex[:8]}@teste.dev"
    st, data = call("POST", "/auth/register", {"name": f"Conc {tag}", "email": email, "password": "Senha1234"})
    assert st == 201, data
    return data["access_token"]


def main():
    events = call("GET", "/events?per_page=50")[1]["items"]
    ev = next(e for e in events if e["spots_left"] >= 3)
    filler, a, b = new_user("filler"), new_user("a"), new_user("b")
    st, data = call("POST", "/reservations", {"event_id": ev["id"], "party_size": ev["spots_left"] - 1}, filler)
    assert st == 201, data
    print(f"Evento '{ev['name']}': restava 1 vaga. Disputando com 2 requisições simultâneas...")
    results, barrier = [], threading.Barrier(2)

    def attempt(tok):
        barrier.wait()
        results.append(call("POST", "/reservations", {"event_id": ev["id"], "party_size": 1}, tok)[0])

    threads = [threading.Thread(target=attempt, args=(t,)) for t in (a, b)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    print("Status recebidos:", sorted(results))
    assert sorted(results) == [201, 409], "FALHA: overbooking ou ambos recusados!"
    print("OK: apenas uma reserva ficou com a última vaga.")


if __name__ == "__main__":
    main()
