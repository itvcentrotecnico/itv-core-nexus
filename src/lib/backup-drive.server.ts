/**
 * Google Drive (conta da empresa) pelo conector do Lovable — somente servidor.
 * As credenciais ficam nas variáveis do servidor e nunca chegam ao navegador.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

type Admin = SupabaseClient<Database>;

const GATEWAY = "https://connector-gateway.lovable.dev/google_drive";
const MIME_PASTA = "application/vnd.google-apps.folder";

export class DriveErro extends Error {
  /** Verdadeiro quando o Google pediu para ir mais devagar (limite de chamadas por minuto). */
  public limite: boolean;
  constructor(
    public status: number,
    corpo: string,
  ) {
    super(`Google Drive respondeu ${status}: ${corpo.replace(/\s+/g, " ").slice(0, 300)}`);
    this.limite = status === 429 || (status === 403 && /quota|rateLimit/i.test(corpo));
  }
}

function cabecalhos(extra?: Record<string, string>): Record<string, string> {
  const lovable = process.env["LOVABLE_API_KEY"];
  const drive = process.env["GOOGLE_DRIVE_API_KEY"];
  if (!lovable || !drive) throw new Error("Conexão com o Google Drive não configurada no servidor.");
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": drive, ...extra };
}

const ESPERAS_LIMITE_MS = [1500, 3000, 6000];

async function chamar(caminho: string, init: RequestInit = {}): Promise<Response> {
  for (let tentativa = 0; ; tentativa++) {
    const res = await fetch(`${GATEWAY}${caminho}`, {
      ...init,
      headers: cabecalhos(init.headers as Record<string, string> | undefined),
    });
    if (res.ok) return res;
    const corpo = await res.text();
    const erro = new DriveErro(res.status, corpo);
    const espera = ESPERAS_LIMITE_MS[tentativa];
    // Limite de chamadas por minuto: espera um pouco e tenta de novo, poucas vezes.
    if (erro.limite && espera !== undefined) {
      await new Promise((ok) => setTimeout(ok, espera));
      continue;
    }
    console.error(`Drive ${init.method ?? "GET"} ${caminho.split("?")[0]} [${res.status}]: ${corpo}`);
    throw erro;
  }
}

function aspas(v: string): string {
  return v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function procurar(nome: string, paiId: string, pasta: boolean): Promise<string | null> {
  const q = `name='${aspas(nome)}' and '${paiId}' in parents and trashed=false and mimeType${pasta ? "=" : "!="}'${MIME_PASTA}'`;
  const res = await chamar(
    `/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1&spaces=drive`,
  );
  const json = (await res.json()) as { files?: { id: string }[] };
  return json.files?.[0]?.id ?? null;
}

async function criarPasta(nome: string, paiId: string): Promise<string> {
  const res = await chamar(`/drive/v3/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nome, mimeType: MIME_PASTA, parents: [paiId] }),
  });
  return ((await res.json()) as { id: string }).id;
}

/** Cache das pastas já criadas (tabela interna), para não repetir chamadas ao Drive. */
export class PastasDrive {
  private mapa = new Map<string, string>();
  private carregado = false;

  constructor(private admin: Admin) {}

  private async carregar() {
    if (this.carregado) return;
    const { data, error } = await this.admin.from("backup_drive_pastas").select("caminho, drive_id");
    if (error) throw new Error(`Controle de pastas indisponível: ${error.message}`);
    for (const r of data ?? []) this.mapa.set(r.caminho, r.drive_id);
    this.carregado = true;
  }

  /** Esquece o que estava guardado (ex.: alguém apagou a pasta no Drive). */
  async limpar() {
    await this.admin.from("backup_drive_pastas").delete().neq("caminho", "");
    this.mapa.clear();
    this.carregado = true;
  }

  /**
   * Garante a cadeia de pastas e devolve o id da última.
   * `niveisComBusca`: quantos níveis iniciais são procurados no Drive antes de criar
   * (evita duplicar as pastas principais); os demais são criados direto.
   */
  async garantir(pastas: string[], niveisComBusca: number): Promise<string> {
    await this.carregar();
    let pai = "root";
    let caminho = "";
    for (let i = 0; i < pastas.length; i++) {
      const nome = pastas[i]!;
      caminho = caminho ? `${caminho}/${nome}` : nome;
      let id = this.mapa.get(caminho);
      if (!id) {
        id = (i < niveisComBusca ? await procurar(nome, pai, true) : null) ?? (await criarPasta(nome, pai));
        this.mapa.set(caminho, id);
        const { error } = await this.admin
          .from("backup_drive_pastas")
          .upsert({ caminho, drive_id: id }, { onConflict: "caminho" });
        if (error) console.error(`Falha ao guardar pasta ${caminho}: ${error.message}`);
      }
      pai = id;
    }
    return pai;
  }
}

export function linkPasta(id: string): string {
  return `https://drive.google.com/drive/folders/${id}`;
}

function juntar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

async function criarArquivo(nome: string, paiId: string, mime: string, dados: Uint8Array): Promise<string> {
  const limite = `itv${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const enc = new TextEncoder();
  const corpo = juntar([
    enc.encode(
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nome, parents: [paiId] })}\r\n--${limite}\r\nContent-Type: ${mime}\r\n\r\n`,
    ),
    dados,
    enc.encode(`\r\n--${limite}--`),
  ]);
  const res = await chamar(`/upload/drive/v3/files?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${limite}` },
    body: corpo as unknown as BodyInit,
  });
  return ((await res.json()) as { id: string }).id;
}

async function substituirArquivo(id: string, mime: string, dados: Uint8Array): Promise<string> {
  const res = await chamar(`/upload/drive/v3/files/${id}?uploadType=media&fields=id`, {
    method: "PATCH",
    headers: { "Content-Type": mime },
    body: dados as unknown as BodyInit,
  });
  return ((await res.json()) as { id: string }).id;
}

/**
 * Envia um arquivo: substitui o conteúdo quando já existe (id conhecido ou mesmo nome na pasta),
 * senão cria. Devolve o id do arquivo no Drive.
 */
export async function enviarArquivo(opts: {
  nome: string;
  paiId: string;
  mime: string;
  dados: Uint8Array;
  idExistente?: string | null;
  procurarPorNome?: boolean;
}): Promise<string> {
  let id = opts.idExistente ?? null;
  if (!id && opts.procurarPorNome) id = await procurar(opts.nome, opts.paiId, false);
  if (id) {
    try {
      return await substituirArquivo(id, opts.mime, opts.dados);
    } catch (e) {
      if (!(e instanceof DriveErro) || e.status !== 404) throw e;
    }
  }
  return criarArquivo(opts.nome, opts.paiId, opts.mime, opts.dados);
}

/** Apaga um arquivo criado pelo backup. Já apagado conta como sucesso. */
export async function apagarArquivo(id: string): Promise<void> {
  try {
    await chamar(`/drive/v3/files/${id}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof DriveErro && e.status === 404) return;
    throw e;
  }
}
