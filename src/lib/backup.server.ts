/**
 * Backup automático externo do ITV CONTROL para o Google Drive — somente servidor.
 * Somente leitura das tabelas; o que grava é o registro da própria execução.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { zipSync, type Zippable } from "fflate";

import type { Database } from "@/integrations/supabase/types";
import {
  dataManaus,
  deveRemoverDoDrive,
  formatarTamanho,
  nomeArquivoBackup,
  pastasArquivoStorage,
  pastasBackupDiario,
  PASTA_RAIZ_BACKUP,
} from "@/lib/backup-regras";
import { PastasDrive, DriveErro, apagarArquivo, enviarArquivo, linkPasta } from "@/lib/backup-drive.server";

type Admin = SupabaseClient<Database>;
export type Disparo = "cron" | "manual";

const LINHAS_POR_LEITURA = 4000;
const LEITURAS_SIMULTANEAS = 4;
const ARQUIVOS_POR_LOTE = 10;
const BYTES_POR_LOTE = 45 * 1024 * 1024;
const TEMPO_LOTE_MS = 20_000;
const REMOCOES_POR_EXECUCAO = 10;

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function sha256(dados: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", dados as unknown as ArrayBuffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function mensagem(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

interface ParteTabela {
  tabela: string;
  cabecalho: string;
  linhas: number;
  csv: string;
}

async function exportar(db: Admin, tabelas: string[], offset: number): Promise<ParteTabela[]> {
  const { data, error } = await db.rpc("backup_tabelas_exportar", {
    p_tabelas: tabelas,
    p_offset: offset,
    p_limite: LINHAS_POR_LEITURA,
  });
  if (error) throw new Error(`Leitura das tabelas falhou: ${error.message}`);
  return data as unknown as ParteTabela[];
}

async function emParalelo<T>(tarefas: (() => Promise<T>)[], limite: number): Promise<T[]> {
  const out: T[] = new Array(tarefas.length);
  let proxima = 0;
  async function trabalhador() {
    while (proxima < tarefas.length) {
      const i = proxima++;
      out[i] = await tarefas[i]!();
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, tarefas.length) }, trabalhador));
  return out;
}

export interface ResultadoBackupBanco {
  ok: boolean;
  status: "concluido" | "falhou";
  data: string;
  tabelas: number;
  linhas: number;
  tamanhoBytes: number;
  pastaUrl: string | null;
  removidos: number;
  mensagem: string;
}

async function gerarEEnviar(db: Admin, data: string, disparo: Disparo) {
  const { data: lista, error } = await db.rpc("backup_tabelas_listar");
  if (error) throw new Error(`Lista de tabelas indisponível: ${error.message}`);
  const tabelas = lista as unknown as { tabela: string; linhas: number }[];

  // Tabelas pequenas são lidas juntas; as grandes, em páginas.
  const grupos: string[][] = [];
  const grandes: { tabela: string; linhas: number }[] = [];
  let atual: string[] = [];
  let soma = 0;
  for (const t of tabelas) {
    if (t.linhas > LINHAS_POR_LEITURA) {
      grandes.push(t);
      continue;
    }
    if (atual.length > 0 && soma + t.linhas > LINHAS_POR_LEITURA) {
      grupos.push(atual);
      atual = [];
      soma = 0;
    }
    atual.push(t.tabela);
    soma += t.linhas;
  }
  if (atual.length > 0) grupos.push(atual);

  const conteudo = new Map<string, { cabecalho: string; linhas: number; partes: string[] }>();
  const resultados = await emParalelo(
    grupos.map((g) => () => exportar(db, g, 0)),
    LEITURAS_SIMULTANEAS,
  );
  for (const partes of resultados)
    for (const p of partes)
      conteudo.set(p.tabela, { cabecalho: p.cabecalho, linhas: p.linhas, partes: p.linhas > 0 ? [p.csv] : [] });

  for (const g of grandes) {
    const reg = { cabecalho: "", linhas: 0, partes: [] as string[] };
    for (let offset = 0; ; offset += LINHAS_POR_LEITURA) {
      const [p] = await exportar(db, [g.tabela], offset);
      if (!p) break;
      reg.cabecalho = p.cabecalho;
      if (p.linhas > 0) {
        reg.partes.push(p.csv);
        reg.linhas += p.linhas;
      }
      if (p.linhas < LINHAS_POR_LEITURA) break;
    }
    conteudo.set(g.tabela, reg);
  }

  const enc = new TextEncoder();
  const zip: Zippable = {};
  const arquivos: { tabela: string; arquivo: string; linhas: number; bytes: number; sha256: string }[] = [];
  let totalLinhas = 0;
  for (const t of tabelas) {
    const c = conteudo.get(t.tabela);
    if (!c) throw new Error(`Tabela ${t.tabela} não foi exportada.`);
    const bytes = enc.encode([c.cabecalho, ...c.partes].join("\n") + "\n");
    const arquivo = `${t.tabela}.csv`;
    zip[arquivo] = bytes;
    arquivos.push({ tabela: t.tabela, arquivo, linhas: c.linhas, bytes: bytes.length, sha256: await sha256(bytes) });
    totalLinhas += c.linhas;
  }
  const agora = new Date();
  const manifesto = {
    sistema: "ITV CONTROL",
    data_backup: data,
    gerado_em: agora.toISOString(),
    fuso: "America/Manaus",
    disparo,
    formato: "CSV UTF-8, com cabeçalho, separador vírgula",
    total_tabelas: arquivos.length,
    total_linhas: totalLinhas,
    arquivos,
  };
  zip["manifesto.json"] = enc.encode(JSON.stringify(manifesto, null, 2));
  const dadosZip = zipSync(zip, { level: 6 });

  const pastas = new PastasDrive(db);
  const nome = nomeArquivoBackup(data);
  // Backup repetido no mesmo dia substitui o arquivo do dia (id guardado no registro).
  const { data: anterior } = await db
    .from("backup_registros")
    .select("drive_arquivo_id")
    .eq("automatico", true)
    .eq("escopo", "banco")
    .eq("data_backup", data)
    .not("drive_arquivo_id", "is", null)
    .is("drive_removido_em", null)
    .order("created_at", { ascending: false })
    .limit(1);
  const idDoDia = anterior?.[0]?.drive_arquivo_id ?? null;
  const enviar = async () => {
    const pai = await pastas.garantir(pastasBackupDiario(data), 3);
    const id = await enviarArquivo({
      nome,
      paiId: pai,
      mime: "application/zip",
      dados: dadosZip,
      idExistente: idDoDia,
      procurarPorNome: !idDoDia,
    });
    return { id, pai };
  };
  let envio: { id: string; pai: string };
  try {
    envio = await enviar();
  } catch (e) {
    // Pasta guardada pode ter sido apagada no Drive: recria e tenta uma vez mais.
    if (!(e instanceof DriveErro) || e.status !== 404) throw e;
    await pastas.limpar();
    envio = await enviar();
  }

  return {
    tabelas: arquivos.length,
    linhas: totalLinhas,
    tamanhoBytes: dadosZip.length,
    arquivoId: envio.id,
    pastaUrl: linkPasta(envio.pai),
  };
}

/** Apaga do Drive só os diários com mais de 30 dias que não são de fim de mês. */
async function aplicarRetencao(db: Admin, hoje: string, idAtual: string): Promise<number> {
  const { data, error } = await db
    .from("backup_registros")
    .select("id, data_backup, drive_arquivo_id")
    .eq("automatico", true)
    .eq("escopo", "banco")
    .not("drive_arquivo_id", "is", null)
    .is("drive_removido_em", null)
    .order("data_backup", { ascending: true })
    .limit(200);
  if (error) throw new Error(error.message);
  const ids = new Set<string>();
  for (const r of data ?? []) {
    if (!r.drive_arquivo_id || r.drive_arquivo_id === idAtual) continue;
    if (deveRemoverDoDrive(r.data_backup, hoje)) ids.add(r.drive_arquivo_id);
    if (ids.size >= REMOCOES_POR_EXECUCAO) break;
  }
  let removidos = 0;
  for (const id of ids) {
    await apagarArquivo(id);
    await db
      .from("backup_registros")
      .update({ drive_removido_em: new Date().toISOString() })
      .eq("drive_arquivo_id", id);
    removidos++;
  }
  return removidos;
}

export async function executarBackupBanco(opts: {
  disparo: Disparo;
  responsavelId?: string | null;
}): Promise<ResultadoBackupBanco> {
  const db = await admin();
  const iniciado = new Date();
  const data = dataManaus(iniciado);
  const base = {
    data,
    escopo: "banco",
    disparo: opts.disparo,
    responsavel_id: opts.responsavelId ?? "",
    iniciado_em: iniciado.toISOString(),
  };
  try {
    const r = await gerarEEnviar(db, data, opts.disparo);
    let removidos = 0;
    let avisoRetencao = "";
    try {
      removidos = await aplicarRetencao(db, data, r.arquivoId);
    } catch (e) {
      avisoRetencao = ` · limpeza de antigos não concluída: ${mensagem(e).slice(0, 150)}`;
    }
    const observacao =
      `${r.tabelas} tabelas, ${r.linhas.toLocaleString("pt-BR")} linhas, ${formatarTamanho(r.tamanhoBytes)}` +
      (removidos > 0 ? ` · ${removidos} backup(s) antigo(s) removido(s) do Drive` : "") +
      avisoRetencao;
    const { error } = await db.rpc("backup_execucao_registrar", {
      p: {
        ...base,
        status: "concluido",
        observacao,
        tamanho_bytes: r.tamanhoBytes,
        tabelas: r.tabelas,
        linhas: r.linhas,
        drive_arquivo_id: r.arquivoId,
        drive_pasta_url: r.pastaUrl,
      },
    });
    if (error) throw new Error(`Backup enviado, mas o registro falhou: ${error.message}`);
    return {
      ok: true,
      status: "concluido",
      data,
      tabelas: r.tabelas,
      linhas: r.linhas,
      tamanhoBytes: r.tamanhoBytes,
      pastaUrl: r.pastaUrl,
      removidos,
      mensagem: observacao,
    };
  } catch (e) {
    const erro = mensagem(e).slice(0, 500);
    console.error(`Backup do banco falhou: ${erro}`);
    await db.rpc("backup_execucao_registrar", {
      p: { ...base, status: "falhou", observacao: `Falhou: ${erro.slice(0, 200)}`, erro },
    });
    return {
      ok: false,
      status: "falhou",
      data,
      tabelas: 0,
      linhas: 0,
      tamanhoBytes: 0,
      pastaUrl: null,
      removidos: 0,
      mensagem: erro,
    };
  }
}

interface Pendente {
  bucket: string;
  caminho: string;
  versao: string;
  tamanho: number | null;
  mimetype: string | null;
  drive_arquivo_id: string | null;
  tentativas: number;
}

export interface ResultadoBackupArquivos {
  ok: boolean;
  copiados: number;
  falhas: number;
  bytes: number;
  pendentes: number;
  /** O Google pediu para ir mais devagar: basta tentar de novo em instantes. */
  limite: boolean;
  mensagem: string;
}

/** Copia um lote de arquivos novos ou alterados (controle incremental). */
export async function executarBackupArquivos(opts: {
  disparo: Disparo;
  responsavelId?: string | null;
}): Promise<ResultadoBackupArquivos> {
  const db = await admin();
  const iniciado = new Date();
  const data = dataManaus(iniciado);
  const { data: bruto, error } = await db.rpc("backup_storage_pendentes", { p_limite: ARQUIVOS_POR_LOTE });
  if (error) {
    return { ok: false, copiados: 0, falhas: 0, bytes: 0, pendentes: 0, limite: false, mensagem: error.message };
  }
  const fila = bruto as unknown as { pendentes: number; arquivos: Pendente[] };
  if (fila.arquivos.length === 0) {
    return { ok: true, copiados: 0, falhas: 0, bytes: 0, pendentes: 0, limite: false, mensagem: "Nenhum arquivo novo." };
  }

  const pastas = new PastasDrive(db);
  let copiados = 0;
  let falhas = 0;
  let bytes = 0;
  let ultimoErro = "";
  let limite = false;
  for (const a of fila.arquivos) {
    if (Date.now() - iniciado.getTime() > TEMPO_LOTE_MS || bytes > BYTES_POR_LOTE) break;
    try {
      const { data: blob, error: erroDown } = await db.storage.from(a.bucket).download(a.caminho);
      if (erroDown || !blob) throw new Error(`Leitura do arquivo falhou: ${erroDown?.message ?? "vazio"}`);
      const dados = new Uint8Array(await blob.arrayBuffer());
      const { pastas: caminhoPastas, nome } = pastasArquivoStorage(a.bucket, a.caminho);
      const enviar = async () =>
        enviarArquivo({
          nome,
          paiId: await pastas.garantir(caminhoPastas, 3),
          mime: a.mimetype ?? blob.type ?? "application/octet-stream",
          dados,
          idExistente: a.drive_arquivo_id,
        });
      let id: string;
      try {
        id = await enviar();
      } catch (e) {
        if (!(e instanceof DriveErro) || e.status !== 404) throw e;
        await pastas.limpar();
        id = await enviar();
      }
      const { error: erroMarca } = await db.from("backup_storage_arquivos").upsert(
        {
          bucket: a.bucket,
          caminho: a.caminho,
          versao: a.versao,
          tamanho: dados.length,
          drive_arquivo_id: id,
          copiado_em: new Date().toISOString(),
          tentativas: 0,
          erro: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "bucket,caminho" },
      );
      if (erroMarca) throw new Error(`Controle não atualizado: ${erroMarca.message}`);
      copiados++;
      bytes += dados.length;
    } catch (e) {
      if (e instanceof DriveErro && e.limite) {
        // Não é falha do arquivo: o lote para aqui e continua na próxima chamada.
        limite = true;
        break;
      }
      falhas++;
      ultimoErro = mensagem(e).slice(0, 300);
      console.error(`Cópia de ${a.bucket}/${a.caminho} falhou: ${ultimoErro}`);
      await db.from("backup_storage_arquivos").upsert(
        {
          bucket: a.bucket,
          caminho: a.caminho,
          tentativas: a.tentativas + 1,
          erro: ultimoErro,
          updated_at: new Date().toISOString(),
          ...(a.drive_arquivo_id ? { drive_arquivo_id: a.drive_arquivo_id } : {}),
        },
        { onConflict: "bucket,caminho" },
      );
    }
  }

  const pendentes = Math.max(fila.pendentes - copiados, 0);
  if (copiados === 0 && falhas === 0) {
    return {
      ok: true,
      copiados,
      falhas,
      bytes,
      pendentes,
      limite,
      mensagem: "O Google Drive pediu uma pausa; a cópia continua em instantes.",
    };
  }
  const status = falhas === 0 ? "concluido" : copiados === 0 ? "falhou" : "parcial";
  const raiz = limite ? null : await pastas.garantir([PASTA_RAIZ_BACKUP, "storage"], 2).catch(() => null);
  await db.rpc("backup_execucao_registrar", {
    p: {
      data,
      escopo: "storage",
      disparo: opts.disparo,
      responsavel_id: opts.responsavelId ?? "",
      iniciado_em: iniciado.toISOString(),
      status,
      arquivos: copiados,
      tamanho_bytes: bytes,
      observacao: `${copiados} arquivo(s) copiado(s), ${formatarTamanho(bytes)}`,
      drive_pasta_url: raiz ? linkPasta(raiz) : "",
      erro: falhas > 0 ? `${falhas} arquivo(s) com falha: ${ultimoErro}` : "",
    },
  });
  return {
    ok: falhas === 0,
    copiados,
    falhas,
    bytes,
    pendentes,
    limite,
    mensagem: falhas > 0 ? ultimoErro : `${copiados} arquivo(s) copiado(s).`,
  };
}
