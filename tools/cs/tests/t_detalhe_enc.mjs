// Ida e volta da camada cifrada (modo B da página Sucesso do Cliente): decifra tools/cs/dados/detalhe.enc com WebCrypto (igual ao navegador)
// e compara com a entrada em claro. Uso: CS_SENHA=<senha> node tools/cs/tests/t_detalhe_enc.mjs [caminho.enc] [entrada.json]
// Sem CS_SENHA lê a senha do Keychain `cs-detalhe-chave` (macOS). Também prova que o .enc NÃO contém nenhum nome da lista em claro.
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { webcrypto } from "node:crypto";
const subtle = webcrypto.subtle;
const encPath = process.argv[2] || "tools/cs/dados/detalhe.enc"; const jsonPath = process.argv[3] || `${process.env.HOME}/.lifeb/cs/dados/clientes_detalhe.json`;
let senha = process.env.CS_SENHA || ""; if (!senha) { try { senha = execFileSync("security", ["find-generic-password", "-s", "cs-detalhe-chave", "-w"], { encoding: "utf8" }).trim(); } catch (e) { senha = ""; } }
if (!senha) { console.error("sem senha (CS_SENHA ou Keychain cs-detalhe-chave)"); process.exit(2); }
const enc = JSON.parse(fs.readFileSync(encPath, "utf8")); const claro = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const b = (s) => Uint8Array.from(Buffer.from(s, "base64"));
export async function decifrar(enc, senha) {   // MESMA função que a página usa (copiar literalmente para o template)
  const base = await subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey({ name: "PBKDF2", salt: b(enc.salt), iterations: enc.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: b(enc.iv) }, key, b(enc.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
let falhas = 0; const ok = (c, m) => { if (c) console.log("ok  ", m); else { falhas++; console.log("FALHA", m); } };
const dec = await decifrar(enc, senha);
ok(["cs-detalhe/1", "cs-detalhe/2", "cs-detalhe/3"].includes(dec.schema), "esquema da camada decifrada (cs-detalhe/3)");
ok(dec.clientes.length === claro.clientes.length && dec.clientes.length === enc.n, `clientes: ${dec.clientes.length} (igual à entrada e ao campo n)`);
ok(JSON.stringify(dec) === JSON.stringify(claro), "conteúdo decifrado idêntico à entrada");
const encTxt = fs.readFileSync(encPath, "utf8"); const nomes = claro.clientes.map((c) => c.nome).filter((n) => n && n.length > 5).slice(0, 400);
ok(!nomes.some((n) => encTxt.includes(n)), `nenhum dos ${nomes.length} nomes aparece em claro no .enc`);
let errada = false; try { await decifrar(enc, senha + "x"); } catch (e) { errada = true; } ok(errada, "senha errada não decifra");
console.log(`${falhas === 0 ? "t_detalhe_enc: tudo ok" : `t_detalhe_enc: ${falhas} falha(s)`}`); process.exit(falhas ? 1 : 0);
