import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { mock } from 'bun:test';
import { redactLogMessage } from '../src/log-redaction.ts';

const root=process.argv[2];
const [session, command, token, conversation] = JSON.parse(readFileSync(join(root,'privacy.json'),'utf8'));
let suggested;
const refs=[];
let cursor=0;
mock.module('electron',()=>({app:{getPath:()=>root},dialog:{showSaveDialog:async options=>{suggested=options.defaultPath;return {filePath:join(root,'export.md')}}},shell:{}}));
mock.module('@nesvo/host',()=>({redactLogMessage}));
mock.module('react',()=>({useEffect:action=>action(),useRef:initial=>refs[cursor++]??=( {current:initial} )}));
const {saveTextFile}=await import('../../desktop/src/main/app-files.ts');
const {sessionMarkdown,sessionMarkdownFileName}=await import('../../desktop/src/renderer/src/entities/session/session-markdown.ts');
const {initializeLogging,writeHostOutput,stopLogging}=await import('../../desktop/src/main/logging.ts');
const {useAttention}=await import('../../desktop/src/renderer/src/pages/workspace/shell/use-attention.ts');
const notifications=[];
globalThis.Notification=class {
  static permission='granted';
  constructor(title,options){notifications.push({title,options});}
};
globalThis.document={hasFocus:()=>false};
globalThis.window={nesvo:{}};
const state={...session,title:'Export '+token};
const saved=await saveTextFile(null,{defaultName:sessionMarkdownFileName(state),content:sessionMarkdown(state)});
assert.equal(saved.saved,true);
const markdown=readFileSync(saved.path,'utf8');
assert.ok(markdown.includes(conversation));
assert.match(markdown,/\[redacted\]/);
assert.ok(!suggested.includes(token));
assert.ok(!markdown.includes(token));
assert.ok(!markdown.includes('internal-env-fixture'));
useAttention([{...state,status:'running'}],()=>{});
cursor=0;
useAttention([state],()=>{});
assert.equal(notifications.length,1);
assert.equal(notifications[0].title,'Finished');
assert.equal(notifications[0].options.tag,state.id);
assert.equal(notifications[0].options.body,undefined);
initializeLogging(root,false);
writeHostOutput('stderr',Buffer.from([conversation,token,command].join('\n')));
stopLogging();
assert.ok(existsSync(join(root,'host.log')));
const diagnostic=readFileSync(join(root,'host.log'),'utf8');
assert.match(diagnostic,/host produced stderr diagnostics/);
for(const value of [conversation,token,command]){
  assert.ok(!diagnostic.includes(value));
  assert.ok(!JSON.stringify(notifications).includes(value));
}
