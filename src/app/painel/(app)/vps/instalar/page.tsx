import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Titulo } from "@/components/painel/ui";
import { chaveAvisos } from "@/painel/avisos";
import { config } from "@/painel/config";
import { coolifyLigado } from "@/painel/coolify";
import { chaveMedidor, ultimaLeitura } from "@/painel/vps";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instalação da VPS" };

const codigo = "mt-1 block select-all whitespace-pre-wrap break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto";

function Guia({ titulo, feito, aberto, children }: { titulo: string; feito?: boolean; aberto?: boolean; children: ReactNode }) {
  return (
    <details className="pn-sanfona mt-3 rounded-2xl border border-borda bg-superficie/80 px-5 py-4 text-sm" open={aberto}>
      <summary className="cursor-pointer font-medium text-texto">
        {titulo}
        {feito && <span className="ml-2 text-xs font-normal text-emerald-300">já está ligado</span>}
      </summary>
      <div className="mt-3 space-y-3 text-suave">{children}</div>
    </details>
  );
}

/** Os passo a passo da VPS, longe da página do dia a dia. */
export default async function InstalarVps() {
  const l = await ultimaLeitura();
  const d = l?.dados;
  const medidor = `${config.url}/api/painel/vps?chave=${chaveMedidor()}`;
  const comando = [
    `sudo curl -fsSL ${config.url}/vps/medidor.py -o /usr/local/bin/painel-vps && sudo chmod 700 /usr/local/bin/painel-vps`,
    `echo 'PAINEL_VPS_URL=${medidor}' | sudo tee /etc/painel-vps.env > /dev/null && sudo chmod 600 /etc/painel-vps.env`,
    `printf '%s\n' '*/5 * * * * root /usr/bin/python3 /usr/local/bin/painel-vps > /dev/null 2>&1' '20 6 * * * root /usr/bin/python3 /usr/local/bin/painel-vps bancos > /dev/null 2>&1' | sudo tee /etc/cron.d/painel-vps > /dev/null`,
    `sudo /usr/bin/python3 /usr/local/bin/painel-vps && echo "Medidor ligado"`,
  ].join("\n");
  const avisos = `${config.url}/api/painel/avisos?chave=${chaveAvisos()}`;

  return (
    <>
      <Link href="/painel/vps" className="mb-5 inline-flex items-center gap-1.5 text-sm text-suave hover:text-texto">
        <ArrowLeft className="size-4" /> VPS
      </Link>
      <Titulo sub="Feito uma vez só. Tem senhas dentro dos comandos: não mande para ninguém.">Instalação da VPS</Titulo>

      <Guia titulo="Ligar o medidor" feito={!!l} aberto={!l}>
        <p>
          O medidor é um programa pequeno que roda na VPS a cada 5 minutos e manda para o painel o uso, o que está rodando e as proteções.
          Ele só lê: não muda nada na VPS e não manda senhas nem arquivos.{" "}
          <a href="/vps/medidor.py" target="_blank" className="text-violet-300 underline-offset-4 hover:underline">
            Ver o código dele
          </a>
          .
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Entre no terminal da VPS (Hostinger, Terminal, ou SSH pelo PowerShell).</li>
          <li>
            Cole tudo isto de uma vez e aperte Enter.
            <code className={codigo}>{comando}</code>
          </li>
          <li>Se aparecer “Medidor ligado”, abra a página da VPS.</li>
        </ol>
        <p className="text-xs text-apagado">
          Para desligar: <code className="font-mono">sudo rm /etc/cron.d/painel-vps /etc/painel-vps.env /usr/local/bin/painel-vps</code>
        </p>
      </Guia>

      <Guia titulo="Guardar os bancos" feito={!!d?.bancos?.length} aberto={!!d && !d.bancos?.length}>
        <p>
          Todo dia às 3h20 o medidor faz uma cópia de cada banco que você cadastrar e guarda as 7 últimas na própria VPS. Assim o banco fica
          guardado fora do Supabase e do Neon. Os endereços dos bancos ficam só na VPS, num arquivo que só o root lê.
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Antes, rode de novo o comando de “Ligar o medidor”, para ele ficar na versão nova.</li>
          <li>
            Para cada banco, rode o comando abaixo trocando <code className="font-mono text-texto">NOME</code> por um nome curto (por exemplo{" "}
            <code className="font-mono text-texto">lifelyst</code> ou <code className="font-mono text-texto">painel</code>). Ele pede o endereço
            do banco: cole e aperte Enter. O endereço não aparece na tela.
            <code className={codigo}>sudo python3 /usr/local/bin/painel-vps banco-novo NOME</code>
          </li>
          <li>
            Para fazer a primeira cópia agora e ver se deu certo:
            <code className={codigo}>sudo python3 /usr/local/bin/painel-vps bancos</code>
            Na primeira vez ele baixa o programa do Postgres, então demora um pouco. Depois de uns 5 minutos o resultado aparece na página
            da VPS, em Backups.
          </li>
        </ol>
        <p className="text-xs text-apagado">
          Para parar o backup de um banco: <code className="font-mono">sudo python3 /usr/local/bin/painel-vps banco-tirar NOME</code>. As
          cópias ficam em <code className="font-mono">/var/backups/painel-bancos</code>.
        </p>
      </Guia>

      <Guia titulo="Ligar, desligar e apagar os apps pelo painel" feito={coolifyLigado()}>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            No Coolify, abra <span className="text-texto">Settings</span>, <span className="text-texto">Advanced</span> e ligue{" "}
            <span className="text-texto">API Access</span>. Deixe a lista de IPs permitidos vazia.
          </li>
          <li>
            Abra <span className="text-texto">Keys &amp; Tokens</span>, <span className="text-texto">API tokens</span> e crie uma chave com só{" "}
            <span className="font-mono text-texto">read</span>, <span className="font-mono text-texto">deploy</span> e{" "}
            <span className="font-mono text-texto">delete</span>.
          </li>
          <li>
            Na Vercel, no projeto zionbernardo, guarde a chave como <span className="font-mono text-texto">COOLIFY_TOKEN</span> (marque
            Sensitive) e faça um Redeploy.
          </li>
        </ol>
      </Guia>

      <Guia titulo="Receber os avisos do Coolify">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            No Coolify, abra <span className="text-texto">Notifications</span> e depois <span className="text-texto">Webhook</span>.
          </li>
          <li>
            Em <span className="text-texto">Webhook URL</span>, cole este endereço.
            <code className={codigo}>{avisos}</code>
          </li>
          <li>
            Ligue <span className="text-texto">Enabled</span>, salve e clique em <span className="text-texto">Send Test</span>. O aviso de
            teste aparece na página da VPS.
          </li>
          <li>Marque os avisos que quer receber.</li>
        </ol>
      </Guia>
    </>
  );
}
