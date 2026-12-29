import { Check, Pencil, Server } from "lucide-react";
import { salvarVps } from "@/app/painel/acoes";
import type { Vps } from "@/painel/vps";
import { Enviar, FormAcao } from "./cliente";
import { CampoDinheiro, Calendario, Escolha, type Opcao } from "./campos";
import { FecharJanela, JanelaForm } from "./janela";
import { botao, botaoSecundario, campo, rotulo } from "./ui";

const frequencias: Opcao[] = [
  { valor: "mensal", rotulo: "Todo mês", cor: "bg-cyan-400" },
  { valor: "anual", rotulo: "Todo ano", cor: "bg-violet-400" },
];

function Texto({ name, titulo, valor, max, exemplo }: { name: string; titulo: string; valor?: string; max: number; exemplo?: string }) {
  return (
    <label>
      <span className={rotulo}>{titulo}</span>
      <input name={name} defaultValue={valor} maxLength={max} placeholder={exemplo} className={campo} />
    </label>
  );
}

/** Janela para mudar os dados da VPS: plano, quando vence, quanto custa e as anotações. */
export function EditarVps({ v }: { v: Vps | null }) {
  return (
    <JanelaForm
      titulo="Dados da VPS"
      sub="Plano, quando vence e quanto custa. O uso chega sozinho pelo medidor."
      icone={<Server className="size-5" />}
      classeBotao={botaoSecundario}
      grande
      botao={
        <>
          <Pencil className="size-4" /> Editar dados
        </>
      }
    >
      <FormAcao acao={salvarVps} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={rotulo}>Nome</span>
          <input name="nome" defaultValue={v?.nome ?? "VPS"} maxLength={80} required className={campo} />
        </label>
        <Texto name="provedor" titulo="Onde está" valor={v?.provedor} max={60} exemplo="Hostinger" />
        <Texto name="plano" titulo="Plano" valor={v?.plano} max={60} exemplo="KVM 2" />
        <Texto name="regiao" titulo="Região" valor={v?.regiao} max={60} exemplo="São Paulo" />
        <Escolha name="frequencia" rotulo="Paga de quanto em quanto tempo" defaultValue={v?.frequencia ?? "mensal"} opcoes={frequencias} />
        <Calendario name="contratado_em" rotulo="Contratou em" ariaLabel="Contratou em" defaultValue={v?.contratado_em} placeholder="Escolha o dia" />
        <Calendario name="vence_em" rotulo="Próximo pagamento" ariaLabel="Próximo pagamento" defaultValue={v?.vence_em} placeholder="Escolha o dia" />
        <CampoDinheiro name="valor" rotulo="Quanto pagou desta vez" defaultCentavos={v?.valor_centavos} classeCampo={campo} classeRotulo={rotulo} />
        <CampoDinheiro name="renovacao" rotulo="Quanto vai pagar na renovação" defaultCentavos={v?.renovacao_centavos} classeCampo={campo} classeRotulo={rotulo} />
        <div className="sm:col-span-2">
          <Calendario
            name="reembolso_ate"
            rotulo="Dá para pedir reembolso até"
            ariaLabel="Reembolso até"
            defaultValue={v?.reembolso_ate}
            placeholder="Sem reembolso"
          />
        </div>
        <label className="sm:col-span-2">
          <span className={rotulo}>Anotações (uma por linha, começando com -)</span>
          <textarea name="notas" defaultValue={v?.notas} maxLength={4000} rows={6} className={`${campo} resize-y`} />
        </label>
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao}>
            <Check className="size-4" /> Salvar
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}
