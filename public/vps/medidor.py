#!/usr/bin/env python3
"""Medidor da VPS para o Painel do Zion.

Roda a cada 5 minutos (cron, como root) e manda para o painel um retrato da
máquina: uso de processador, memória e disco, o que está rodando no Docker,
como estão as proteções e quando foi o último backup do Coolify.

Só lê. Não muda nada na VPS e não manda senha, variável de ambiente nem
conteúdo de arquivo. O endereço do painel (com a chave) fica em
/etc/painel-vps.env, que só o root lê.
"""

import json
import os
import re
import subprocess
import time
import urllib.request

VERSAO = 2
ARQUIVO_ENDERECO = "/etc/painel-vps.env"


def rodar(*cmd, tempo=20):
    """Roda um comando e devolve a saída, ou None se falhar."""
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=tempo)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout if r.returncode == 0 else None


def ler(caminho):
    try:
        with open(caminho, encoding="utf-8") as f:
            return f.read()
    except OSError:
        return None


def tentar(fn):
    try:
        return fn()
    except Exception:  # noqa: BLE001 - uma parte que falha não derruba o resto
        return None


# ─── Máquina ────────────────────────────────────────────────────────────────


def tempos_cpu():
    campos = ler("/proc/stat").splitlines()[0].split()[1:]
    n = [int(x) for x in campos]
    ocioso = n[3] + (n[4] if len(n) > 4 else 0)
    return sum(n), ocioso


def cpu():
    # O cron roda no segundo zero, junto com as tarefas do próprio Coolify.
    # Espera elas passarem e mede 5 segundos, para não pegar só o pico.
    time.sleep(20)
    total1, ocioso1 = tempos_cpu()
    time.sleep(5)
    total2, ocioso2 = tempos_cpu()
    dt = total2 - total1
    uso = 0.0 if dt <= 0 else 100.0 * (1 - (ocioso2 - ocioso1) / dt)
    return {
        "nucleos": os.cpu_count() or 1,
        "uso": round(max(0.0, min(100.0, uso)), 1),
        "carga": [round(x, 2) for x in os.getloadavg()],
    }


def memoria():
    info = {}
    for linha in ler("/proc/meminfo").splitlines():
        chave, _, valor = linha.partition(":")
        info[chave] = int(valor.split()[0]) * 1024
    total = info.get("MemTotal", 0)
    livre = info.get("MemAvailable", info.get("MemFree", 0))
    swap_total = info.get("SwapTotal", 0)
    return (
        {"total": total, "usada": max(0, total - livre)},
        {"total": swap_total, "usada": max(0, swap_total - info.get("SwapFree", 0))},
    )


def disco():
    s = os.statvfs("/")
    total = s.f_blocks * s.f_frsize
    return {"total": total, "usado": total - s.f_bavail * s.f_frsize}


def sistema():
    nome = None
    for linha in (ler("/etc/os-release") or "").splitlines():
        if linha.startswith("PRETTY_NAME="):
            nome = linha.split("=", 1)[1].strip().strip('"')
    ligado = float(ler("/proc/uptime").split()[0])
    return {
        "host": os.uname().nodename,
        "nome": nome,
        "kernel": os.uname().release,
        "ligado_desde": int(time.time() - ligado),
        "reiniciar": os.path.exists("/var/run/reboot-required"),
    }


# ─── Docker e Coolify ───────────────────────────────────────────────────────

ROTULOS = ["coolify.projectName", "coolify.resourceName", "coolify.type"]
UNIDADES = {"b": 1, "kib": 1024, "mib": 1024**2, "gib": 1024**3, "tib": 1024**4,
            "kb": 1000, "mb": 1000**2, "gb": 1000**3, "tb": 1000**4}


def bytes_de(texto):
    m = re.match(r"\s*([\d.]+)\s*([a-zA-Z]+)", texto or "")
    if not m:
        return 0
    return int(float(m.group(1)) * UNIDADES.get(m.group(2).lower(), 1))


def docker(nucleos):
    formato = "\t".join(["{{.ID}}", "{{.Names}}", "{{.State}}", "{{.Status}}"] + ['{{.Label "%s"}}' % r for r in ROTULOS])
    saida = rodar("docker", "ps", "-a", "--no-trunc", "--format", formato)
    if saida is None:
        return None, None
    uso = {}
    stats = rodar("docker", "stats", "--no-stream", "--no-trunc", "--format", "{{.ID}}\t{{.CPUPerc}}\t{{.MemUsage}}", tempo=30)
    for linha in (stats or "").splitlines():
        p = linha.split("\t")
        if len(p) == 3:
            uso[p[0]] = (float(p[1].strip("%") or 0) / max(1, nucleos), bytes_de(p[2].split("/")[0]))
    apps = []
    for linha in saida.splitlines():
        p = linha.split("\t")
        if len(p) < 7:
            continue
        ident, nome, estado, situacao, projeto, recurso, tipo = p[:7]
        c, m = uso.get(ident, (0.0, 0))
        saude = "saudavel" if "(healthy)" in situacao else "doente" if "(unhealthy)" in situacao else None
        apps.append({
            "nome": (recurso or nome)[:80],
            "container": nome[:80],
            "projeto": (projeto or ("coolify" if "coolify" in nome else ""))[:80],
            "tipo": (tipo or ("sistema" if "coolify" in nome else ""))[:20],
            "estado": estado[:20],
            "saude": saude,
            "cpu": round(c, 2),
            "ram": m,
        })
    versao = (rodar("docker", "version", "--format", "{{.Server.Version}}") or "").strip() or None
    imagem = (rodar("docker", "inspect", "-f", "{{.Config.Image}}", "coolify") or "").strip()
    coolify = imagem.rsplit(":", 1)[1] if ":" in imagem else None
    return apps[:60], {"docker": versao, "coolify": coolify}


# ─── Proteções ──────────────────────────────────────────────────────────────


def ativo(servico):
    return (rodar("systemctl", "is-active", servico) or "").strip() == "active"


def seguranca():
    s = {"fail2ban": ativo("fail2ban")}
    status = rodar("fail2ban-client", "status", "sshd") or ""
    m = re.search(r"Currently banned:\s*(\d+)", status)
    t = re.search(r"Total banned:\s*(\d+)", status)
    s["bloqueados"] = int(m.group(1)) if m else None
    s["bloqueados_total"] = int(t.group(1)) if t else None

    ssh = rodar("sshd", "-T") or ""
    senha = re.search(r"^passwordauthentication (\w+)", ssh, re.M)
    root = re.search(r"^permitrootlogin ([\w-]+)", ssh, re.M)
    s["ssh_senha"] = (senha.group(1) == "yes") if senha else None
    s["ssh_root"] = root.group(1) if root else None

    auto = ler("/etc/apt/apt.conf.d/20auto-upgrades") or ""
    s["atualizacao_automatica"] = bool(re.search(r'Unattended-Upgrade\s+"1"', auto))

    s["pendentes"], s["pendentes_seguranca"] = pendentes()
    return s


CACHE = "/var/cache/painel-vps-pendentes.json"


def pendentes():
    """Atualizações esperando. Conferir pesa um pouco, então vale por 1 hora."""
    try:
        with open(CACHE, encoding="utf-8") as f:
            guardado = json.load(f)
        if time.time() - guardado["quando"] < 3600:
            return guardado["total"], guardado["seguranca"]
    except (OSError, ValueError, KeyError):
        pass
    try:
        r = subprocess.run(["/usr/lib/update-notifier/apt-check"], capture_output=True, text=True, timeout=60)
        a, b = r.stderr.strip().split(";")[:2]
        total, seg = int(a), int(b)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None, None
    try:
        with open(CACHE, "w", encoding="utf-8") as f:
            json.dump({"quando": time.time(), "total": total, "seguranca": seg}, f)
    except OSError:
        pass
    return total, seg


def backup():
    """O backup do próprio Coolify fica em /data/coolify/backups/coolify."""
    arquivos = []
    for raiz, _, nomes in os.walk("/data/coolify/backups/coolify"):
        for n in nomes:
            if n.endswith((".dmp", ".gz")):
                st = os.stat(os.path.join(raiz, n))
                arquivos.append((st.st_mtime, st.st_size))
    if not arquivos:
        return {"quantos": 0, "ultimo": None, "tamanho": None}
    ultimo = max(arquivos)
    return {"quantos": len(arquivos), "ultimo": int(ultimo[0]), "tamanho": ultimo[1]}


# ─── Envio ──────────────────────────────────────────────────────────────────


def endereco():
    for linha in (ler(ARQUIVO_ENDERECO) or "").splitlines():
        if linha.startswith("PAINEL_VPS_URL="):
            return linha.split("=", 1)[1].strip().strip('"')
    return None


def main():
    url = endereco()
    if not url or not url.startswith("https://"):
        raise SystemExit(f"Coloque PAINEL_VPS_URL=https://... em {ARQUIVO_ENDERECO}")

    c = tentar(cpu) or {"nucleos": os.cpu_count() or 1, "uso": None, "carga": None}
    ram, swap = tentar(memoria) or (None, None)
    apps, versoes = tentar(lambda: docker(c["nucleos"])) or (None, None)
    corpo = {
        "versao": VERSAO,
        "medido_em": int(time.time()),
        "sistema": tentar(sistema),
        "cpu": c,
        "ram": ram,
        "swap": swap,
        "disco": tentar(disco),
        "apps": apps,
        "versoes": versoes,
        "seguranca": tentar(seguranca),
        "backup": tentar(backup),
    }
    dados = json.dumps(corpo, separators=(",", ":")).encode()
    pedido = urllib.request.Request(url, data=dados, method="POST", headers={
        "Content-Type": "application/json",
        "User-Agent": "painel-vps/1",
    })
    with urllib.request.urlopen(pedido, timeout=20) as r:
        if r.status >= 300:
            raise SystemExit(f"O painel respondeu {r.status}")


if __name__ == "__main__":
    main()
