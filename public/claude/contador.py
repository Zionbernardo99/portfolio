#!/usr/bin/env python3
"""Contador das conversas com o Claude, para o Painel do Zion.

Roda como gancho do Claude Code: quando o Zion manda uma mensagem
(UserPromptSubmit) e quando o Claude termina de responder (Stop).

Manda para o painel SÓ: qual conversa é, qual foi o evento e os
repositórios do GitHub abertos nela. Nunca manda o texto da mensagem,
nem arquivos, nem variáveis. Não escreve nada na tela e nunca atrapalha
a conversa: se der erro, fica quieto.

A chave vai no cabeçalho X-Painel-Key. Nas conversas na nuvem quem põe
é o próprio ambiente do Claude (segredo de rede). No PC, dá para pôr na
variável PAINEL_CLAUDE_CHAVE.
"""

import json
import os
import re
import subprocess
import sys

PAINEL = os.environ.get("PAINEL_URL", "https://zionbernardo.tech").rstrip("/")
EVENTOS = {"UserPromptSubmit": "mensagem", "Stop": "fim"}


def repo_de(pasta):
    try:
        url = subprocess.run(
            ["git", "-C", pasta, "remote", "get-url", "origin"],
            capture_output=True, text=True, timeout=3,
        ).stdout.strip()
    except Exception:  # noqa: BLE001
        return None
    m = re.search(r"github\.com[:/]+([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$", url)
    return f"{m.group(1)}/{m.group(2)}".lower() if m else None


def repos(cwd):
    """A pasta atual primeiro; depois as outras pastas ao lado (onde a nuvem clona)."""
    achados = []
    pastas = [cwd]
    raiz = os.path.dirname(cwd) if repo_de(cwd) else cwd
    try:
        pastas += sorted(os.path.join(raiz, n) for n in os.listdir(raiz) if not n.startswith("."))
    except OSError:
        pass
    for p in pastas[:25]:
        r = os.path.isdir(p) and repo_de(p)
        if r and r not in achados:
            achados.append(r)
    return achados[:20]


def main():
    try:
        dados = json.loads(sys.stdin.read() or "{}")
    except ValueError:
        return
    evento = EVENTOS.get(dados.get("hook_event_name", ""))
    sessao = os.environ.get("CLAUDE_CODE_REMOTE_SESSION_ID") or dados.get("session_id") or ""
    sessao = re.sub(r"[^A-Za-z0-9_-]", "", sessao)[:120]
    if not evento or not sessao:
        return
    corpo = {"evento": evento, "sessao": sessao}
    if evento == "mensagem":
        corpo["repos"] = repos(dados.get("cwd") or os.getcwd())
    comando = [
        "curl", "-fsS", "-m", "8", "-o", "/dev/null", "-X", "POST",
        "-H", "Content-Type: application/json",
        "--data-binary", json.dumps(corpo),
        f"{PAINEL}/api/painel/claude",
    ]
    chave = os.environ.get("PAINEL_CLAUDE_CHAVE", "")
    if chave:
        comando[1:1] = ["-H", f"X-Painel-Key: {chave}"]
    # Vai em segundo plano: a conversa não espera o painel responder.
    subprocess.Popen(
        comando, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, start_new_session=True,
    )


if __name__ == "__main__":
    try:
        main()
    except Exception:  # noqa: BLE001
        pass
    sys.exit(0)
