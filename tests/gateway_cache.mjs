import assert from "node:assert/strict";
import { mock } from "node:test";
import { localTimeSuffix } from "../src/chatTime.ts";

import { route, newPool, lane } from "../src/routing.ts";
import { beginReceipt, previewFor, setPreview, diagnose } from "../src/requestArchive.ts";
import { layer, layerStats, clearLayers } from "../src/contextCache.ts";
import { normalizeUsage, recordUsage, newMeter } from "../src/cacheMeter.ts";

const t = {site:"a", name:"test",model:"chat"};
const rows=[
 {role:"system",content:"persona-summary",summary:"-summary",cachePrefix:true},
 {role:"user",content:"history"},
 {role:"assistant",content:"reply"},
 {role:"user",content:"current",dynamic:"live:"},
];
let seq=0, responses=[], logs=[], reject=false;
globalThis.fetch=async(url,init)=>{
  const wire=JSON.parse(init.body);
  responses.push(wire);
  if (reject && seq++===0) return new Response("cache_control unsupported",{status:400});
  return Response.json({choices:[{message:{content:"ok"}}],content:[{type:"text",text:"ok"}],candidates:[{content:{parts:[{text:"ok"}]}}]});
};
async function send(protocol,model,mode="usage",host="test.example"){
  const p=newPool();
  p.enabled=true;p.cacheMode=mode;p.cacheTTL="1h";
  p.sites=[{id:"a",name:"x",protocol,models:[model],url:"https://"+host}];
  p.chain=[lane("a",model)];
  await route(p,"chat",rows,()=>{},undefined,(site,id,json,receipt)=>logs.push(receipt));
  return responses.at(-1);
}
mock.timers.enable({apis:["Date"],now:Date.UTC(2026,11,31,14,4,46)});
const stamped = "current" + localTimeSuffix();
let wire=await send("openai","deepseek-chat");
assert.deepEqual(wire.messages.slice(-2),[{role:"system",content:"live:"},{role:"user",content:stamped}]);
assert.equal(logs.at(-1).strategy,"DeepSeek");
wire=await send("gemini","gemini-test");
assert.deepEqual(wire.contents.at(-1).parts,[{text:"live:"},{text:stamped}]);
wire=await send("openai","vendor/gemini-test");
assert.equal(logs.at(-1).strategy,"Gemini 兼容");
assert.equal(wire.messages.at(-1).content,"live:"+stamped);
wire=await send("openai","gpt","usage","codex-proxy-fwd");
assert.equal(wire.messages.at(-2).role,"user");
assert.ok(wire.messages.at(-2).content.includes('live:'));
wire=await send("anthropic","claude","per_request");
assert.ok(wire.system.includes("live:"));
assert.equal(wire.messages.at(-1).content,stamped);
mock.timers.reset();
assert.ok(!JSON.stringify(responses).includes("cache_control"));
wire=await send("anthropic","claude");
assert.equal(wire.system.length,2);
assert.equal(wire.system[1].cache_control.ttl,"1h");
assert.equal(wire.messages.at(-2).content[0].cache_control.ttl,undefined);
assert.equal(logs.at(-1).blocks.length,3);
assert.equal(logs.at(-1).fixed.hash.length,64);
assert.equal(previewFor(logs.at(-1).id),undefined);
assert.ok(!JSON.stringify(logs).includes("persona-summary"));
reject=true;
wire=await send("anthropic","claude");
assert.equal(seq,2);
assert.equal(logs.at(-2).status,"接口拒绝缓存断点");
assert.ok(!JSON.stringify(wire).includes('cache_control'));
assert.ok(logs.at(-1).strategy.includes('重试'));
const base={strategy:"Claude",mode:"usage",protocol:"anthropic",blocks:[],fixed:"A",summary:"B",history:["a"],current:"c",dynamic:"d",trimmed:0};
setPreview(true);
const first=await beginReceipt({content:"sk-notarealkeylong",image_url:{url:"photo"}},base);
assert.ok(!previewFor(first.id).includes('notarealkeylong'));
assert.ok(!previewFor(first.id).includes('photo'));
setPreview(false);
assert.equal(previewFor(first.id),undefined);
const second=await beginReceipt({},{...base,summary:"new"});
second.start=first.start+500;
const row={...t,task:"test",trace:second};
assert.match(diagnose(row,[{...row,trace:first}]).join(""),/摘要发生变化/);
const meter=newMeter();
recordUsage(meter,"2026-01-01",t,"task",{},1,first,false);
assert.equal(meter.days.length,0);
assert.equal(meter.recent.length,1);
assert.equal(normalizeUsage({usage:{input_tokens:5,cache_read_input_tokens:20}},"anthropic").input,undefined);
assert.equal(normalizeUsage({usage:{cache_creation_input_tokens:50,cache_write_5m:12}},"openai").hour,38);
const obj={persona:"A"};
assert.equal(layer("人格",obj,()=>"A",100),"A");
assert.equal(layer("人格",obj,()=>assert.fail(),101),"A");
obj.persona="B";
assert.equal(layer("人格",obj,()=>"B",102),"B");
assert.equal(layer("人格",obj,()=>"expired",300103),"expired");
assert.equal(layerStats()[0].hits,1);
assert.equal(layerStats()[0].misses,3);
clearLayers();
assert.equal(layerStats()[0].hits,0);
console.log("Gateway layouts, Claude retry, receipts, preview privacy, usage and layer invalidation passed.");
