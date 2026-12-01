#!/usr/bin/env node
// approacher MCP server. stdio, zero dependencies, JSON-RPC 2.0 one message per line.
// Talks only to the approacher app running on your own computer, through its local API (127.0.0.1).
// Nothing goes through any server of ours.
import { createInterface } from "node:readline";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const VERSAO_PROTOCOLO = "2025-06-18";

// Data folder of the installed app, per operating system.
export function pastaDados({ plataforma = process.platform, env = process.env, home = homedir() } = {}) {
  if (plataforma === "linux") return env.XDG_DATA_HOME ? join(env.XDG_DATA_HOME, "approacher", "dados") : join(home, ".local", "share", "approacher", "dados");
  if (plataforma === "darwin") return join(home, "Library", "Application Support", "Approacher", "dados");
  return env.LOCALAPPDATA ? join(env.LOCALAPPDATA, "Abordy", "dados") : null;
}

// Token and port: environment variables win over the api-local.json the app writes.
export function acharApp(env = process.env) {
  let arq = {};
  for (const p of [env.ABORDY_DADOS, pastaDados({ env })].filter(Boolean)) {
    const f = join(p, "api-local.json");
    if (existsSync(f)) { try { arq = JSON.parse(readFileSync(f, "utf8")); break; } catch { /* next */ } }
  }
  return { token: env.ABORDY_API_TOKEN || arq.token || null, porta: Number(env.ABORDY_API_PORTA || arq.porta) || null };
}

export function criarCliente({ token, porta, buscar = fetch } = acharApp()) {
  async function pedir(metodo, caminho, corpo) {
    if (!porta) throw new Error("approacher not found. Open the app once and turn on the local API in Settings, Integrations.");
    if (!token) throw new Error("The local API is off. Turn it on in Settings, Integrations, in the app.");
    let r;
    try {
      r = await buscar(`http://127.0.0.1:${porta}${caminho}`, { method: metodo, headers: { authorization: `Bearer ${token}`, ...(corpo ? { "content-type": "application/json" } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
    } catch { throw new Error("approacher is not open. Open the app and try again."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || `The app answered ${r.status}.`);
    return j;
  }
  return {
    estado: () => pedir("GET", "/v1/estado"),
    campanhas: () => pedir("GET", "/v1/campanhas"),
    conversas: (limite = 50) => pedir("GET", `/v1/conversas?limite=${Number(limite) || 50}`),
    adicionar: (contatos, campanhaId = null) => pedir("POST", campanhaId ? `/v1/campanhas/${Number(campanhaId)}/contatos` : "/v1/contatos", { contatos }),
  };
}

const contato = { type: "object", properties: { perfil: { type: "string", description: "Profile URL" }, nome: { type: "string" }, empresa: { type: "string" }, cargo: { type: "string" } }, required: ["perfil"] };
const FERRAMENTAS = [
  { name: "estado", description: "App version, whether campaigns are running, and today's limits.", inputSchema: { type: "object", properties: {} } },
  { name: "listar_campanhas", description: "Lists campaigns with id, status and counts (contacts, active, finished, replied).", inputSchema: { type: "object", properties: {} } },
  { name: "listar_conversas", description: "Latest conversations where a contact replied, with campaign and excerpt.", inputSchema: { type: "object", properties: { limite: { type: "number", description: "1 to 500, default 50" } } } },
  { name: "adicionar_contatos", description: "Saves contacts and, with campanha_id, adds them to that campaign. The campaign keeps the app's limits and schedule, and you review messages in the app.", inputSchema: { type: "object", properties: { contatos: { type: "array", items: contato, minItems: 1, maxItems: 5000 }, campanha_id: { type: "number" } }, required: ["contatos"] } },
];

export function criarMcp(cliente = criarCliente()) {
  async function chamar(nome, a = {}) {
    if (nome === "estado") return cliente.estado();
    if (nome === "listar_campanhas") return cliente.campanhas();
    if (nome === "listar_conversas") return cliente.conversas(a.limite);
    if (nome === "adicionar_contatos") return cliente.adicionar(a.contatos, a.campanha_id ?? null);
    throw new Error(`Unknown tool: ${nome}`);
  }
  return async function tratar(msg) {
    const { id, method, params } = msg;
    if (id === undefined) return null;
    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    if (method === "initialize") return ok({ protocolVersion: params?.protocolVersion || VERSAO_PROTOCOLO, capabilities: { tools: {} }, serverInfo: { name: "approacher", version: "1.0.0" } });
    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: FERRAMENTAS });
    if (method === "tools/call") {
      try { return ok({ content: [{ type: "text", text: JSON.stringify(await chamar(params?.name, params?.arguments), null, 2) }] }); }
      catch (e) { return ok({ content: [{ type: "text", text: e.message }], isError: true }); }
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not supported: ${method}` } };
  };
}

export function iniciarStdio() {
  const tratar = criarMcp();
  const rl = createInterface({ input: process.stdin });
  rl.on("line", async (linha) => {
    if (!linha.trim()) return;
    let msg;
    try { msg = JSON.parse(linha); } catch { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON" } }) + "\n"); return; }
    const r = await tratar(msg);
    if (r) process.stdout.write(JSON.stringify(r) + "\n");
  });
}

if (process.argv[1] && /servidor\.mjs$|approacher-mcp$/.test(process.argv[1].replace(/\\/g, "/"))) iniciarStdio();
