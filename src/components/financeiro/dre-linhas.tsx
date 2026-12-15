import { LINHAS, LINHA_LABEL, type DreLinha } from "@/lib/linhas-negocio";
import { formatCurrencyBRL } from "@/lib/format";

const campos: { label: string; campo: keyof DreLinha; percentual?: boolean }[] = [
  {label:"Faturamento bruto",campo:"faturamento_bruto"},
  {label:"(−) Descontos",campo:"descontos"},
  {label:"(−) Estornos",campo:"estornos"},
  {label:"= Valor final (líquido de estornos)",campo:"valor_final"},
  {label:"(−) Taxas de recebimento",campo:"taxas_recebimento"},
  {label:"= Receita líquida",campo:"receita_liquida"},
  {label:"(−) Custos diretos / CMV",campo:"custos_diretos"},
  {label:"(−) Comissões",campo:"comissoes"},
  {label:"(−) Despesas variáveis da linha",campo:"despesas_variaveis_linha"},
  {label:"= Margem de contribuição",campo:"margem_contribuicao"},
  {label:"Margem de contribuição %",campo:"margem_contribuicao_percentual",percentual:true},
];
export function DreLinhasTable({ linhas,total }: { linhas: Record<string,DreLinha>; total: DreLinha }) {
  const colunas=[...LINHAS,"total"] as const;
  return <section className="space-y-2"><h3 className="font-display font-bold">DRE por linha de negócio</h3><div className="overflow-x-auto rounded-md border border-border"><table className="w-full min-w-[720px] text-sm"><thead className="bg-muted"><tr><th className="px-3 py-3 text-left font-medium">Indicador</th>{colunas.map(g => <th key={g} className="px-3 py-3 text-right font-semibold">{LINHA_LABEL[g]}</th>)}</tr></thead><tbody>{campos.map(c => <tr key={c.campo} className={c.campo.startsWith("margem") ? "border-t border-border bg-primary/5 font-bold" : "border-t border-border"}><th className="px-3 py-2.5 text-left font-normal">{c.label}</th>{colunas.map(g => {const valor=(g==="total"?total:linhas[g])?.[c.campo];return <td key={g} className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{c.percentual ? (valor===null || valor===undefined ? "—" : `${Number(valor).toFixed(2).replace(".",",")}%`) : formatCurrencyBRL(Number(valor ?? 0))}</td>;})}</tr>)}</tbody></table></div>{LINHAS.map(g => (linhas[g]?.sem_custo ?? 0)>0 && <p key={g} className="text-xs text-muted-foreground">{LINHA_LABEL[g]}: {linhas[g]?.sem_custo} lançamento(s) sem custo de mercadoria informado; margem provisória.</p>)}<p className="text-xs text-muted-foreground">Comissões liquidadas pela folha permanecem na Folha Gerencial, sem duplicar o custo. Mercadoria já incluída no CMV não deve ser lançada novamente como despesa da linha.</p></section>;
}