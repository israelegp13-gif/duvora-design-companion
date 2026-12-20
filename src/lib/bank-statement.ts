import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export type StatementDirection="income"|"expense";
export type ParsedStatementRow={key:string;date:string;description:string;amountCents:number;direction:StatementDirection;possibleOwnTransfer:boolean;needsReview:boolean};
export type ParsedStatement={bank:string;holderName:string;periodStart:string;periodEnd:string;openingBalanceCents:number|null;closingBalanceCents:number|null;rows:ParsedStatementRow[]};
const MONTHS:Record<string,string>={JAN:"01",FEV:"02",FEB:"02",MAR:"03",ABR:"04",APR:"04",MAI:"05",MAY:"05",JUN:"06",JUL:"07",AGO:"08",AUG:"08",SET:"09",SEP:"09",OUT:"10",OCT:"10",NOV:"11",DEZ:"12",DEC:"12"};
const DATE= /\b(\d{2}[/.\-]\d{2}[/.\-]\d{4}|\d{1,2}\s+[A-ZÇ]{3}\s+\d{4})\b/gi;
const AMOUNT=/(?:R\$\s*)?([+\-−]?\s*\d{1,3}(?:\.\d{3})*,\d{2}|[+\-−]?\s*\d+,\d{2})/g;
function dateOf(s:string){const n=s.match(/^(\d{2})[/.\-](\d{2})[/.\-](\d{4})$/);if(n)return `${n[3]}-${n[2]}-${n[1]}`;const m=s.match(/^(\d{1,2})\s+([A-ZÇ]{3})\s+(\d{4})$/i);return m&&MONTHS[m[2]!.toUpperCase()]?`${m[3]}-${MONTHS[m[2]!.toUpperCase()]}-${m[1]!.padStart(2,"0")}`:null;}
function money(s:string){const all=[...s.matchAll(AMOUNT)];if(!all.length)return null;const raw=all.at(-1)![1]!;const normalized=raw.replace(/[+\-−\s]/g,"").replace(/\./g,"").replace(",",".");const value=Number(normalized);if(!Number.isFinite(value))return null;return {cents:Math.round(value*100),sign:/^[\-−]/.test(raw.trim())?-1:/^\+/.test(raw.trim())?1:0};}
function balance(lines:string[],label:RegExp){for(let i=lines.length-1;i>=0;i--)if(label.test(lines[i]!)){const sample=[lines[i],lines[i+1],lines[i+2]].filter(Boolean).join(" ");const raw=[...sample.matchAll(AMOUNT)][0]?.[1];if(raw){const value=Number(raw.replace(/[+\-−\s]/g,"").replace(/\./g,"").replace(",", "."));if(Number.isFinite(value))return Math.round(value*100)*(/^[\-−]/.test(raw.trim())?-1:1);}}return null;}
export async function parseBankStatementPdf(file:File):Promise<ParsedStatement>{
 const pdf=await import("pdfjs-dist");pdf.GlobalWorkerOptions.workerSrc=pdfWorkerUrl;
 const loadingTask=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});const doc=await loadingTask.promise;const lines:string[]=[];
 for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p);const content=await page.getTextContent();const grouped=new Map<number,{x:number,s:string}[]>();
  for(const raw of content.items){if(!("str"in raw)||!raw.str.trim())continue;const item=raw as {str:string;transform:number[]};const y=Math.round((item.transform?.[5]??0)*2)/2;const a=grouped.get(y)??[];a.push({x:item.transform?.[4]??0,s:item.str.trim()});grouped.set(y,a);}
  lines.push(...[...grouped.entries()].sort((a,b)=>b[0]-a[0]).map(([,a])=>a.sort((x,y)=>x.x-y.x).map(x=>x.s).join(" ").replace(/\s+/g," ").trim()));
 }await loadingTask.destroy();const text=lines.join("\n");if(!text.trim())throw new Error("PDF sem texto selecionável. Envie um extrato digital, não uma foto.");
 const bank=/nubank|nu pagamentos/i.test(text)?"Nubank":/ita[uú]/i.test(text)?"Itaú":/santander/i.test(text)?"Santander":/bradesco/i.test(text)?"Bradesco":/banco do brasil/i.test(text)?"Banco do Brasil":/caixa econ[oô]mica/i.test(text)?"Caixa":/banco inter|inter pagamentos/i.test(text)?"Inter":/c6 bank/i.test(text)?"C6 Bank":"Banco não identificado";
 const blocks:{date:string;lines:string[]}[]=[];let current:{date:string;lines:string[]}|null=null;
 for(const line of lines){const token=line.match(DATE)?.[0];const date=token?dateOf(token.toUpperCase()):null;if(date){if(current)blocks.push(current);current={date,lines:[line]};}else if(current)current.lines.push(line);}if(current)blocks.push(current);
 const ownerLine=lines.slice(0,8).find(line=>/^[A-ZÀ-Ý][A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){1,5}$/.test(line.trim())&&!/nubank|valores|extrato/i.test(line));
 const ownerName=ownerLine?ownerLine.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim():"";
 const rows:ParsedStatementRow[]=[];
 const transactionLine=/transfer[eê]ncia recebida|transfer[eê]ncia enviada|dinheiro guardado|compra|pagamento|dep[oó]sito|rendimento|saque|tarifa|pix recebido|pix enviado/i;
 for(const block of blocks){
  for(let i=0;i<block.lines.length;i++){
   const line=block.lines[i]!;
   if(!transactionLine.test(line)||/total de|saldo |lançamentos do dia/i.test(line))continue;
   let candidate=line;
   let amount=money(candidate);
   if(!amount&&block.lines[i+1]){candidate+=" "+block.lines[i+1];amount=money(candidate);}
   if(!amount||amount.cents<=0)continue;
   const description=candidate.replace(AMOUNT," ").replace(/\s+/g," ").trim().replace(/^[|·\-–—\s]+|[|·\-–—\s]+$/g,"");
   if(description.length<2)continue;
   const normalized=description.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
   const t=description.toLocaleLowerCase("pt-BR");
   const transfer=/transfer[eê]ncia|pix (recebido|enviado)|\bted\b|\bdoc\b|dinheiro guardado|resgate/.test(t);
   const ownTransfer=/dinheiro guardado|resgate planejado|transfer[eê]ncia entre contas/.test(t)||(ownerName.length>5&&normalized.includes(ownerName));
   const known=/enviad[oa]|pagamento|compra|d[eé]bito|saque|tarifa|recebid[oa]|cr[eé]dito|dep[oó]sito|rendimento|estorno|reembolso/.test(t);
   const direction:StatementDirection=amount.sign<0||/enviad[oa]|pagamento|compra|d[eé]bito|saque|tarifa/.test(t)?"expense":amount.sign>0||/recebid[oa]|cr[eé]dito|dep[oó]sito|rendimento|estorno|reembolso/.test(t)?"income":"expense";
   rows.push({key:`${block.date}-${i}`,date:block.date,description:description.slice(0,120),amountCents:amount.cents,direction,possibleOwnTransfer:ownTransfer,needsReview:transfer||(!known&&amount.sign===0)});
  }
 }
 const dates=rows.map(row=>row.date).sort();if(!dates.length)throw new Error("Não consegui identificar movimentações com data e valor.");
 const longMonth:Record<string,string>={JANEIRO:"01",FEVEREIRO:"02",MARÇO:"03",ABRIL:"04",MAIO:"05",JUNHO:"06",JULHO:"07",AGOSTO:"08",SETEMBRO:"09",OUTUBRO:"10",NOVEMBRO:"11",DEZEMBRO:"12"};
 const periodLine=lines.find(line=>/\b\d{1,2}\s+DE\s+(?:JANEIRO|FEVEREIRO|MARÇO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+\d{4}/i.test(line));
 const periodTokens=periodLine?[...periodLine.matchAll(/(\d{1,2})\s+DE\s+(JANEIRO|FEVEREIRO|MARÇO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(\d{4})/gi)].map(match=>`${match[3]}-${longMonth[match[2]!.toUpperCase()]}-${match[1]!.padStart(2,"0")}`):[];
 return {bank,holderName:ownerName,periodStart:periodTokens[0]??dates[0]!,periodEnd:periodTokens[1]??dates.at(-1)!,openingBalanceCents:balance(lines,/saldo inicial|saldo anterior/i),closingBalanceCents:balance(lines,/saldo final(?: do per[ií]odo)?/i),rows};
}
export async function sha256File(file:File){const d=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export async function sha256Text(value:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
