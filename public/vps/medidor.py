#!/usr/bin/env python3
"""Medidor da VPS para o Painel do Zion.

Roda a cada 5 minutos (cron, como root) e manda para o painel um retrato da
máquina: uso de processador, memória e disco, o que está rodando no Docker,
como estão as proteções, os backups e se os sites dos projetos respondem.

O medidor só lê. Não muda nada na VPS e não manda senha, variável de
ambiente nem conteúdo de arquivo. O endereço do painel (com a chave) fica em
/etc/painel-vps.env, que só o root lê.

Uma vez por dia (cron, "painel-vps bancos") ele também faz o backup dos
bancos listados em /etc/painel-bancos.env, guardando os 7 últimos de cada um
em /var/backups/painel-bancos. Os endereços dos bancos ficam só na VPS.

Uso:
  painel-vps                    mede e manda para o painel
  painel-vps bancos             faz o backup dos bancos agora
  painel-vps banco-novo NOME    guarda o endereço de um banco (pergunta sem mostrar)
  painel-vps banco-tirar NOME   para de fazer o backup de um banco
"""

import concurrent.futures
import fcntl
import getpass
import glob
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

VERSAO = 5
ARQUIVO_ENDERECO = "/etc/painel-vps.env"
ARQUIVO_SITES = "/var/cache/painel-vps-sites.json"
ARQUIVO_BANCOS = "/etc/painel-bancos.env"
PASTA_BANCOS = "/var/backups/painel-bancos"
IMAGEM_PG = "postgres:18-alpine"
GUARDAR = 7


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


# ─── Sites dos projetos ─────────────────────────────────────────────────────


def motivo(e):
    """Explica em poucas palavras por que o site não respondeu."""
    r = getattr(e, "reason", e)
    if isinstance(r, ssl.SSLCertVerificationError) or isinstance(e, ssl.SSLCertVerificationError):
        return "certificado inválido"
    if isinstance(r, socket.gaierror):
        return "endereço não encontrado"
    if isinstance(r, (TimeoutError, socket.timeout)) or isinstance(e, (TimeoutError, socket.timeout)):
        return "demorou demais"
    if isinstance(r, ConnectionRefusedError):
        return "conexão recusada"
    if isinstance(r, ssl.SSLError):
        return "erro no https"
    return "sem conexão"


def checar(url):
    inicio = time.monotonic()
    status, erro = None, None
    try:
        pedido = urllib.request.Request(url, headers={"User-Agent": "painel-vps/3 (confere se o site esta no ar)"})
        with urllib.request.urlopen(pedido, timeout=15) as r:
            r.read(2048)
            status = r.status
    except urllib.error.HTTPError as e:
        status = e.code
    except Exception as e:  # noqa: BLE001
        erro = motivo(e)
    ms = round((time.monotonic() - inicio) * 1000)
    return {"url": url, "status": status, "ms": ms, "erro": erro, "validade": tentar(lambda: validade(url))}


def validade(url):
    """Quando o certificado do https vence (segundos desde 1970)."""
    host = urllib.parse.urlsplit(url).hostname
    if not host:
        return None
    contexto = ssl.create_default_context()
    with socket.create_connection((host, 443), timeout=10) as bruto:
        with contexto.wrap_socket(bruto, server_hostname=host) as seguro:
            fim = seguro.getpeercert().get("notAfter")
    return int(ssl.cert_time_to_seconds(fim)) if fim else None


def sites():
    """Os endereços vêm do painel, na resposta da leitura anterior."""
    try:
        with open(ARQUIVO_SITES, encoding="utf-8") as f:
            lista = [u for u in json.load(f) if isinstance(u, str) and u.startswith("https://")][:40]
    except FileNotFoundError:
        return []  # primeira vez: a lista chega na resposta desta leitura
    except (OSError, ValueError, TypeError):
        return None
    if not lista:
        return []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        return list(ex.map(checar, lista))


def guardar_sites(resposta):
    try:
        lista = json.loads(resposta).get("sites")
    except (ValueError, AttributeError):
        return
    if not isinstance(lista, list):
        return
    lista = [u for u in lista if isinstance(u, str) and u.startswith("https://") and len(u) <= 500][:40]
    temporario = ARQUIVO_SITES + ".novo"
    with open(temporario, "w", encoding="utf-8") as f:
        json.dump(lista, f)
    os.replace(temporario, ARQUIVO_SITES)


# ─── Backup dos bancos ──────────────────────────────────────────────────────

NOME_VALIDO = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")


def ler_bancos():
    bancos = {}
    for linha in (ler(ARQUIVO_BANCOS) or "").splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        nome, url = linha.split("=", 1)
        if NOME_VALIDO.match(nome.strip()):
            bancos[nome.strip()] = url.strip()
    return bancos


def gravar_bancos(bancos):
    fd = os.open(ARQUIVO_BANCOS + ".novo", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write("# Bancos que o painel-vps guarda todo dia. Só o root lê este arquivo.\n")
        for nome, url in sorted(bancos.items()):
            f.write(f"{nome}={url}\n")
    os.replace(ARQUIVO_BANCOS + ".novo", ARQUIVO_BANCOS)
    os.chmod(ARQUIVO_BANCOS, 0o600)


def banco_novo(nome):
    if not NOME_VALIDO.match(nome or ""):
        raise SystemExit("Use um nome curto, só com letras minúsculas, números e hífen. Ex.: lifelyst")
    url = getpass.getpass(f"Cole o endereço do banco {nome} (não aparece na tela) e aperte Enter: ").strip()
    if not re.match(r"^postgres(ql)?://", url):
        raise SystemExit("O endereço precisa começar com postgresql://. Nada foi guardado.")
    bancos = ler_bancos()
    bancos[nome] = url
    gravar_bancos(bancos)
    print(f"Banco {nome} guardado. Para fazer o backup agora: sudo python3 /usr/local/bin/painel-vps bancos")


def banco_tirar(nome):
    bancos = ler_bancos()
    if bancos.pop(nome, None) is None:
        raise SystemExit(f"Não tem nenhum banco chamado {nome}.")
    gravar_bancos(bancos)
    print(f"O backup de {nome} parou. Os arquivos que já existem continuam em {PASTA_BANCOS}/{nome}.")


def ajustar(url):
    """O pg_dump não funciona bem pelo pooler em modo transação: usa a conexão de sessão."""
    p = urllib.parse.urlsplit(url)
    host = p.hostname or ""
    netloc = p.netloc
    if host.endswith("pooler.supabase.com") and p.port == 6543:
        netloc = netloc.replace(":6543", ":5432")
    if host.endswith(".neon.tech") and "-pooler." in host:
        netloc = netloc.replace("-pooler.", ".")
    return urllib.parse.urlunsplit(p._replace(netloc=netloc))


PARAMETROS_PG = {"sslmode": "PGSSLMODE", "options": "PGOPTIONS", "channel_binding": "PGCHANNELBINDING", "application_name": "PGAPPNAME"}


def ambiente_pg(url):
    """Passa o endereço para o pg_dump pelas variáveis do Postgres, para a senha não aparecer na lista de processos."""
    p = urllib.parse.urlsplit(ajustar(url))
    pg = {
        "PGHOST": p.hostname or "",
        "PGPORT": str(p.port or 5432),
        "PGUSER": urllib.parse.unquote(p.username or ""),
        "PGPASSWORD": urllib.parse.unquote(p.password or ""),
        "PGDATABASE": urllib.parse.unquote(p.path.lstrip("/")) or "postgres",
        "PGSSLMODE": "require",
    }
    for chave, valor in urllib.parse.parse_qsl(p.query):
        if chave in PARAMETROS_PG:
            pg[PARAMETROS_PG[chave]] = valor
    if pg["PGSSLMODE"] in ("verify-ca", "verify-full"):
        # Confere o certificado com as autoridades que o próprio sistema já conhece.
        pg["PGSSLROOTCERT"] = "system"
    return pg


def limpar_erro(texto):
    linhas = [l.strip() for l in (texto or "").splitlines() if l.strip() and not l.startswith(("Unable to find image", "Pulling", "Digest:", "Status:"))]
    erro = linhas[-1] if linhas else "o pg_dump parou sem dizer por quê"
    erro = re.sub(r"postgres(ql)?://\S+", "[endereço]", erro)
    return erro[:300]


def fazer_backups():
    bancos = ler_bancos()
    if not bancos:
        raise SystemExit(f"Nenhum banco em {ARQUIVO_BANCOS}. Use: sudo python3 /usr/local/bin/painel-vps banco-novo NOME")
    os.makedirs(PASTA_BANCOS, mode=0o700, exist_ok=True)
    trava = open(os.path.join(PASTA_BANCOS, ".trava"), "w")
    try:
        fcntl.flock(trava, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        raise SystemExit("Já tem um backup rodando.")

    caminho_estado = os.path.join(PASTA_BANCOS, "estado.json")
    try:
        with open(caminho_estado, encoding="utf-8") as f:
            estado = json.load(f)
    except (OSError, ValueError):
        estado = {}

    for nome, url in sorted(bancos.items()):
        pasta = os.path.join(PASTA_BANCOS, nome)
        os.makedirs(pasta, mode=0o700, exist_ok=True)
        destino = os.path.join(pasta, f"{nome}-{time.strftime('%Y-%m-%d-%H%M%S')}.dump")
        parcial = destino + ".parcial"
        pg = ambiente_pg(url)
        ambiente = dict(os.environ, **pg)
        comando = ["docker", "run", "--rm", "--network", "host"]
        for chave in pg:
            comando += ["-e", chave]
        comando += [IMAGEM_PG, "pg_dump", "--format=custom", "--no-owner", "--no-privileges"]
        if (urllib.parse.urlsplit(url).hostname or "").endswith("supabase.com"):
            # No Supabase, só o que é do projeto: as tabelas, os usuários do login e os arquivos.
            comando += ["--schema=public", "--schema=auth", "--schema=storage"]
        inicio = time.time()
        erro = None
        try:
            fd = os.open(parcial, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "wb") as f:
                r = subprocess.run(comando, stdout=f, stderr=subprocess.PIPE, env=ambiente, timeout=1800)
            if r.returncode != 0 or os.path.getsize(parcial) == 0:
                erro = limpar_erro(r.stderr.decode("utf-8", "replace"))
        except subprocess.TimeoutExpired:
            erro = "demorou mais de 30 minutos"
        except OSError as e:
            erro = f"não deu para rodar ({e.strerror})"
        if erro:
            try:
                os.remove(parcial)
            except OSError:
                pass
            print(f"{nome}: deu erro: {erro}")
        else:
            os.replace(parcial, destino)
            antigos = sorted(glob.glob(os.path.join(pasta, "*.dump")), key=os.path.getmtime, reverse=True)[GUARDAR:]
            for a in antigos:
                os.remove(a)
            print(f"{nome}: backup feito ({os.path.getsize(destino) // 1024} KB em {round(time.time() - inicio)} s)")
        estado[nome] = {"tentado": int(time.time()), "erro": erro}

    with open(caminho_estado, "w", encoding="utf-8") as f:
        json.dump(estado, f)


def bancos_resumo():
    """Para o painel: só nomes, datas e tamanhos. O endereço nunca sai da VPS."""
    nomes = set(ler_bancos())
    if os.path.isdir(PASTA_BANCOS):
        nomes |= {n for n in os.listdir(PASTA_BANCOS) if NOME_VALIDO.match(n) and os.path.isdir(os.path.join(PASTA_BANCOS, n))}
    if not nomes:
        return None
    try:
        with open(os.path.join(PASTA_BANCOS, "estado.json"), encoding="utf-8") as f:
            estado = json.load(f)
    except (OSError, ValueError):
        estado = {}
    configurados = set(ler_bancos())
    lista = []
    for nome in sorted(nomes)[:20]:
        arquivos = [(os.path.getmtime(a), os.path.getsize(a)) for a in glob.glob(os.path.join(PASTA_BANCOS, nome, "*.dump"))]
        ultimo = max(arquivos) if arquivos else None
        e = estado.get(nome) or {}
        lista.append({
            "nome": nome,
            "ativo": nome in configurados,
            "quantos": len(arquivos),
            "ultimo": int(ultimo[0]) if ultimo else None,
            "tamanho": ultimo[1] if ultimo else None,
            "tentado": e.get("tentado"),
            "erro": e.get("erro"),
        })
    return lista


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
        "bancos": tentar(bancos_resumo),
        "sites": tentar(sites),
    }
    dados = json.dumps(corpo, separators=(",", ":")).encode()
    pedido = urllib.request.Request(url, data=dados, method="POST", headers={
        "Content-Type": "application/json",
        "User-Agent": "painel-vps/3",
    })
    with urllib.request.urlopen(pedido, timeout=20) as r:
        if r.status >= 300:
            raise SystemExit(f"O painel respondeu {r.status}")
        resposta = r.read(64 * 1024)
    if resposta:
        tentar(lambda: guardar_sites(resposta))


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args:
        main()
    elif args[0] == "bancos":
        fazer_backups()
    elif args[0] == "banco-novo" and len(args) == 2:
        banco_novo(args[1])
    elif args[0] == "banco-tirar" and len(args) == 2:
        banco_tirar(args[1])
    else:
        raise SystemExit(__doc__)
