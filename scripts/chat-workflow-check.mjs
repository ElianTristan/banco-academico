import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
let loggedIn = true, member = true, calls = [], inserts = [], inboxError = false;
const userId = "11111111-1111-4111-8111-111111111111";
const conversationId = "22222222-2222-4222-8222-222222222222";
const client = {
  auth: { getUser: async () => ({data:{user:loggedIn?{id:userId,app_metadata:{}}:null}}) },
  from: table => {
    const query = { select:()=>query, eq:()=>query, maybeSingle:async()=>({data:{role:"alumno",is_active:true}}), insert:async value=>{ assert.equal(table,"chat_messages");inserts.push(value);return {error:null};} };return query;
  },
  rpc: async (name,args) => {calls.push({name,args});
    if(name==="is_chat_participant")return {data:member,error:null};
    if(name==="list_chat_contacts")return {data:[{id:userId}],error:inboxError?{code:"test"}:null};
    if(name==="list_my_chats")return {data:[{conversation_id:conversationId}],error:null};
    if(name==="list_chat_messages")return {data:[{id:"message",attachment_path:null}],error:null};
    if(name==="mark_chat_read")return {error:null};
    throw Error(`Unexpected RPC ${name}`);
  },
};
const dependencies = {
  "@/lib/supabase/server":{createClient:async()=>client},
  "next/cache":{revalidatePath(){}},"@/lib/audit":{},
};
const loaded={exports:{}};
const compiled=ts.transpileModule(readFileSync(new URL("../src/app/academic/actions.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
new Function("require","module","exports",compiled)(name=>dependencies[name]??require(name),loaded,loaded.exports);
const actions=loaded.exports;
const inbox=await actions.loadChatInbox();assert.equal(inbox.ok,true);assert.equal(inbox.conversations[0].conversation_id,conversationId);
assert.deepEqual(calls.map(item=>item.name),["list_chat_contacts","list_my_chats"]);
loggedIn=false;calls=[];assert.equal((await actions.loadChatInbox()).ok,false);assert.equal(calls.length,0);
loggedIn=true;inboxError=true;assert.equal((await actions.loadChatInbox()).ok,false);inboxError=false;
member=false;assert.equal((await actions.sendChatMessage(conversationId,"Hola")).ok,false);assert.equal(inserts.length,0);
member=true;assert.equal((await actions.sendChatMessage(conversationId," Hola ")).ok,true);assert.equal(inserts[0].sender_id,userId);assert.equal(inserts[0].body,"Hola");
assert.equal((await actions.sendChatMessage(conversationId," ")).ok,false);assert.equal(inserts.length,1);
assert.equal((await actions.sendChatMessage(conversationId,"",{path:`other/${conversationId}/file`,name:"file",mime:"application/pdf",size:1})).ok,false);assert.equal(inserts.length,1);
const messages=await actions.loadChatMessages(conversationId);assert.equal(messages.ok,true);assert.equal(messages.items[0].id,"message");
assert.ok(calls.some(item=>item.name==="mark_chat_read"));
console.log("PASS: inbox refresh, session and membership checks, text validation, attachment ownership and reading messages. Only local mocks used.");
