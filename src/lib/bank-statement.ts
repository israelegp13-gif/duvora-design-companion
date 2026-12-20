import { parseMoney } from "@/lib/finance";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export type StatementDirection="income"|"expense";
export type ParsedStatementRow={key:string;date:string;description:string;amountCents:number;direction:StatementDirection;possibleOwnTransfer:boolean;needsReview:boolean};
export type ParsedStatement={bank:string;periodStart:string;periodEnd:string;openingBalanceCents:number|null;closingBalanceCents:number|null;rows:ParsedStatementRow[]};
const MONTHS:Record<string,string>={JAN:"01",FEV:"02",FEB:"02",MAR:"03",ABR:"04",APR:"04",MAI:"05",MAY:"05",JUN:"06",JUL:"07",AGO:"08",AUG:"08",SET:"09",SEP:"09",OUT:"10",OCT:"10",NOV:"11",DEZ:"12",DEC:"12"};
const DATE= /\b(\d{2}[/.\-]\d{2}[/.\-]\d{4}|\d{1,2}\s+[A-ZÇ]{3}\s+\d{4})\b/gi;
const AMOUNT=/(?:R\$\s*)?([+\-−]?\s*\d{1,3}(?:\.\d{3})*,\d{2}|[+\-−]?\s*\d+,\d{2})/g;
function dateOf(s:string){const n=s.match(/^(\d{2})[/.\-](\d{2})[/.\-](\d{4})$/);if(n)return `${n[3]}-${n[2]}-${n[1]}`;const m=s.match(/^(\d{1,2})\s+([A-ZÇ]{3})\s+(\d{4})$/i);return m&&MONTHS[m[2]!.toUpperCase()]?`${m[3]}-${MONTHS[m[2]!.toUpperCase()]}-${m[1]!.padStart(2,"0")}`:null;}
function money(s:string){const all=[...s.matchAll(AMOUNT)];if(!all.length)return null;const raw=all.at(-1)![1]!;const cents=parseMoney(raw.replace(/[+\-−\s]/g,""));return cents==null?null:{cents,sign:/^[\-−]/.test(raw.trim())?-1:/^\+/.test(raw.trim())?1:0};}
function balance(lines:string[],label:RegExp){for(let i=0;i<lines.length;i++)if(label.test(lines[i]!)){const m=money([lines[i],lines[i+1],lines[i+2]].filter(Boolean).join(" "));if(m)return m.sign*m.cents;}return null;}
export async function parseBankStatementPdf(file:File):Promise<ParsedStatement>{
 const pdf=await import("pdfjs-dist");pdf.GlobalWorkerOptions.workerSrc=pdfWorkerUrl;
 const doc=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;const lines:string[]=[];
 for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p);const content=await page.getTextContent();const grouped=new Map<number,{x:number,s:string}[]>();
  for(const raw of content.items){if(!("str"in raw)||!raw.str.trim())continue;const item=raw as {str:string;transform:number[]};const y=Math.round((item.transform?.[5]??0)*2)/2;const a=grouped.get(y)??[];a.push({x:item.transform?.[4]??0,s:item.str.trim()});grouped.set(y,a);}
  lines.push(...[...grouped.entries()].sort((a,b)=>b[0]-a[0]).map(([,a])=>a.sort((x,y)=>x.x-y.x).map(x=>x.s).join(" ").replace(/\s+/g," ").trim()));
 }await doc.destroy();const text=lines.join("\n");if(!text.trim())throw new Error("PDF sem texto selecionável. Envie um extrato digital, não uma foto.");
 const bank=/nubank|nu pagamentos/i.test(text)?"Nubank":/ita[uú]/i.test(text)?"Itaú":/santander/i.test(text)?"Santander":/bradesco/i.test(text)?"Bradesco":/banco do brasil/i.test(text)?"Banco do Brasil":/caixa econ[oô]mica/i.test(text)?"Caixa":/banco inter|inter pagamentos/i.test(text)?"Inter":/c6 bank/i.test(text)?"C6 Bank":"Banco não identificado";
 const blocks:{date:string;lines:string[]}[]=[];let current:{date:string;lines:string[]}|null=null;
 for(const line of lines){const token=line.match(DATE)?.[0];const date=token?dateOf(token.toUpperCase()):null;if(date){if(current)blocks.push(current);current={date,lines:[line]};}else if(current)current.lines.push(line);}if(current)blocks.push(current);
 const rows:ParsedStatementRow[]=[];
 for(const [i,b] of blocks.entries()){const raw=b.lines.join(" ");if(/saldo (inicial|final|anterior|do dia)|total de (entradas|saídas|saidas)|lançamentos do dia|extrato gerado|resumo do período/i.test(raw))continue;const m=money(raw);if(!m)continue;
  const description=raw.replace(DATE," ").replace(AMOUNT," ").replace(/\s+/g," ").trim().replace(/^[|·\-–—\s]+|[|·\-–—\s]+$/g,"");if(description.length<2||/^(saldo|total)/i.test(description))continue;
  const t=description.toLocaleLowerCase("pt-BR");const transfer=/transfer[eê]ncia|pix (recebido|enviado)|\bted\b|\bdoc\b|dinheiro guardado|resgate/.test(t);
  const known=/enviad[oa]|pagamento|compra|d[eé]bito|saque|tarifa|recebid[oa]|cr[eé]dito|dep[oó]sito|rendimento|estorno|reembolso/.test(t);
  const direction:StatementDirection=m.sign<0||/enviad[oa]|pagamento|compra|d[eé]bito|saque|tarifa/.test(t)?"expense":m.sign>0||/recebid[oa]|cr[eé]dito|dep[oó]sito|rendimento|estorno|reembolso/.test(t)?"income":"expense";
  rows.push({key:`${b.date}-${i}`,date:b.date,description:description.slice(0,120),amountCents:m.cents,direction,possibleOwnTransfer:transfer,needsReview:transfer||(!known&&m.sign===0)});
 }
 const dates=rows.map(r=>r.date).sort();if(!dates.length)throw new Error("Não consegui identificar movimentações com data e valor.");
 const periodLine=lines.find(line=>/per[ií]odo|movimenta[cç][õo]es de/i.test(line));
 const periodTokens=periodLine?[...periodLine.matchAll(DATE)].map(match=>dateOf(match[0]!.toUpperCase())).filter((value):value is string=>!!value):[];
 return {bank,periodStart:periodTokens[0]??dates[0]!,periodEnd:periodTokens[1]??dates.at(-1)!,openingBalanceCents:balance(lines,/saldo inicial|saldo anterior/i),closingBalanceCents:balance(lines,/saldo final(?: do per[ií]odo)?/i),rows};
}
export async function sha256File(file:File){const d=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export async function sha256Text(value:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
