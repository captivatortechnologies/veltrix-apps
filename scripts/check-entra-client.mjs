import { build } from 'esbuild'
import {readFileSync} from 'node:fs'
import yaml from 'js-yaml'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'

const app = fileURLToPath(new URL('../apps/microsoft-entra-id/', import.meta.url))
const local = createRequire(new URL('../apps/microsoft-entra-id/package.json', import.meta.url))
const sdk = createRequire(new URL('../sdk/package.json', import.meta.url))
const resolve = name => { try { return local.resolve(name) } catch { return sdk.resolve(name) } }
const onboarding=yaml.load(readFileSync(join(app,'manifest.yaml'),'utf8')).connection.onboarding
const { JSDOM } = local(resolve('jsdom'))
const result = await build({
  stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
    import Setup from './client/pages/SetupGuidePage'; import {CAPABILITIES} from './lib/capabilities'; window.capabilityCount=CAPABILITIES.length; import Overview from './client/pages/OverviewPage'; import Operations from './client/pages/OperationsPage'; import Reports from './client/pages/ReportsPage'; import Connections from './client/pages/ConnectionsPage'; import {ENTRA_OPERATIONS} from './lib/operationDefinitions'; import {ENTRA_REPORTS} from './lib/reportDefinitions'; window.operationCount=ENTRA_OPERATIONS.length; window.reportCount=ENTRA_REPORTS.length;
    const root=createRoot(document.getElementById('root')); root.render(React.createElement(Setup));
    window.showOverview=()=>root.render(React.createElement(Overview)); window.showOperations=()=>root.render(React.createElement(Operations)); window.showReports=()=>root.render(React.createElement(Reports)); window.showConnections=()=>root.render(React.createElement(Connections));`, resolveDir: app, loader:'tsx' },
  bundle:true, write:false, platform:'browser', format:'iife',
  alias: {'react':dirname(resolve('react/package.json')),'react-dom':dirname(resolve('react-dom/package.json')),
    '@veltrixsecops/app-sdk/connections':join(app,'../../sdk/src/connections/index.tsx'),
    '@veltrixsecops/app-sdk/client':join(app,'../../sdk/src/client/index.ts'),
    '@veltrixsecops/app-sdk/hooks':join(app,'../../sdk/src/hooks/index.ts'),
    '@veltrixsecops/app-sdk/ui':join(app,'../../sdk/src/ui/index.tsx')},
  nodePaths:[join(dirname(resolve('react/package.json')),'..')],
})
const dom=new JSDOM('<!doctype html><div id="root"></div>',{runScripts:'outside-only',url:'https://veltrix.example'})
try {
  const requests=[]
  // The platform's confirmation dialog, stood in for: records what the page asked and answers as told.
  const confirmations=[];let confirmAnswer=false
  const reportRow={id:'user-id',displayName:'Sandbox user',createdDateTime:'2026-12-01T10:00:00Z',status:{errorCode:50126,failureReason:'Invalid username or password.'},targetResources:[{id:'group-id',displayName:'Finance',type:'Group'}],note:'x'.repeat(400)}
  dom.window.__VELTRIX_APP_RUNTIME__={ui:{useConfirmDialog:()=>({confirm:async options=>{confirmations.push(options);return confirmAnswer}})},sdk:{resolveTool:async()=>({id:'tool'}),listCredentials:async()=>[{id:'connection',name:'Sandbox tenant',type:'OAUTH',username:'connector',hasSecret:false}],listEnvironments:async()=>[{id:'env-1',name:'Production'}],listInventory:async()=>[]},authFetch:async(url,init)=>{
    requests.push({url,body:init?.body?JSON.parse(init.body):undefined})
    if(url==='/api/apps/enabled')return {ok:true,json:async()=>[{appId:'microsoft-entra-id',connection:{onboarding:{provider:onboarding.provider,label:onboarding.label,description:onboarding.description,componentType:onboarding.componentType,brokered:true,requiredSettings:[]}}}]}
    if(url.endsWith('/connections/onboard/start'))return {ok:true,json:async()=>({authorizeUrl:'https://veltrix.example/#consent-test',provider:onboarding.provider})}
    return {ok:true,json:async()=>url.includes('/report-')?{ok:true,message:'Read',data:{columns:Object.keys(reportRow),items:[reportRow],truncated:true}}:{ok:true,message:'Action accepted',data:{id:'created-id'}}}
  }}
  dom.window.eval(result.outputFiles[0].text)
  const wait=()=>new Promise(resolve=>setTimeout(resolve,30))
  await wait()
  // The Setup Guide is rendered by the platform's shared <SetupGuide>; outside the
  // platform the SDK falls back to a plain ordered list, which is what this checks.
  const steps=[...dom.window.document.querySelectorAll('ol > li')].filter(li=>li.querySelector(':scope > h3'))
  assert.equal(steps.length,6)
  const expected=['test tenant','Application permissions','Production','Secret ID','Test scope','emergency-access']
  for(let i=0;i<steps.length;i++) assert.ok(steps[i].textContent.includes(expected[i]),`Step ${i+1} content missing`)
  assert.equal(dom.window.document.querySelectorAll('tbody tr').length,dom.window.capabilityCount)
  assert.ok(dom.window.document.body.textContent.includes('Integrate with Microsoft (OAuth)'),'OAuth introduction missing')
  assert.ok(dom.window.document.body.textContent.includes('Graph 401'),'Troubleshooting section missing')
  dom.window.showOverview();await wait()
  assert.ok(dom.window.document.body.textContent.includes('Unavailable with app-only authentication'))
  assert.ok(dom.window.document.body.textContent.includes('Prior write-only client secrets'))
  const change=(selector,value)=>{const element=typeof selector==='string'?dom.window.document.querySelector(selector):selector;assert.ok(element,selector);const proto=element.tagName==='SELECT'?dom.window.HTMLSelectElement.prototype:dom.window.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(element,value);element.dispatchEvent(new dom.window.Event(element.tagName==='SELECT'?'change':'input',{bubbles:true}));element.dispatchEvent(new dom.window.Event('change',{bubbles:true}))}
  dom.window.showOperations();await wait();await wait()
  assert.equal(dom.window.document.querySelectorAll('#operation-kind option').length,dom.window.operationCount+1)
  assert.equal(dom.window.document.querySelector('button[type="submit"]').disabled,true)
  const submit=()=>dom.window.document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}))
  const submitButton=()=>dom.window.document.querySelector('button[type="submit"]')
  const pageText=()=>dom.window.document.body.textContent
  assert.equal(dom.window.document.querySelector('#operation-confirmation'),null,'Operations must not ask the user to type the operation slug')
  change('#operation-connection','connection');change('#operation-id','example.test');await wait()
  assert.equal(submitButton().disabled,false)
  submit();await wait()
  assert.equal(confirmations.length,1);assert.equal(requests.length,0,'a declined confirmation must not run the operation')
  assert.equal(confirmations[0].title,'Add Domain?');assert.equal(confirmations[0].variant,'warning')
  for(const part of ['Domain name example.test','"Sandbox tenant"','Adds an unverified domain'])assert.ok(confirmations[0].message.includes(part),`confirmation should mention ${part}`)
  confirmAnswer=true;submit();await wait()
  assert.equal(requests.length,1);assert.ok(requests[0].url.endsWith('/create-domain'));assert.equal(requests[0].body.credentialId,'connection')
  assert.deepEqual(requests[0].body.params,{id:'example.test',confirmation:'create-domain'})
  assert.ok(pageText().includes('Action accepted'));assert.ok(pageText().includes('created-id'))
  // Only the permanent delete keeps a typed confirmation: the object id, entered twice.
  const objectId='11111111-1111-1111-1111-111111111111'
  assert.equal(dom.window.document.querySelector('#operation-retype-target'),null)
  change('#operation-kind','permanently-delete-directory-object');await wait()
  change('#operation-objectId',objectId);await wait()
  assert.equal(submitButton().disabled,true,'permanent delete stays disabled until the object id is typed again')
  change('#operation-retype-target',objectId);await wait()
  assert.equal(submitButton().disabled,false)
  submit();await wait()
  assert.equal(confirmations.length,3);assert.equal(confirmations[2].variant,'danger');assert.ok(confirmations[2].message.includes('cannot be rolled back'))
  assert.equal(requests.length,2);assert.ok(requests[1].url.endsWith('/permanently-delete-directory-object'))
  dom.window.showReports();await wait();await wait()
  assert.equal(dom.window.document.querySelectorAll('#report-kind option').length,dom.window.reportCount+1)
  change('#report-connection','connection');await wait()
  submit();await wait()
  assert.equal(requests.length,3);assert.ok(requests[2].url.endsWith('/report-users'));assert.ok(pageText().includes('More records exist'))
  const headings=[...dom.window.document.querySelectorAll('table th')].map(th=>th.textContent)
  assert.deepEqual(headings.slice(0,5),['ID','Display name','Created date time','Status','Target resources'])
  const cells=[...dom.window.document.querySelectorAll('table tbody tr:first-child td')].map(td=>td.textContent)
  assert.equal(cells[1],'Sandbox user');assert.equal(cells[3],'Error code: 50126, Failure reason: Invalid username or password.');assert.equal(cells[4],'Finance')
  assert.ok(!cells[2].includes('T10:00'),'dates are formatted');assert.ok(cells[5].length<=80,'long values are cut to fit a cell')
  assert.ok(!/\[object Object\]|\{"/.test(pageText()),'report values must not print as [object Object] or raw JSON')
  const details=[...dom.window.document.querySelectorAll('button')].find(button=>button.getAttribute('aria-label')==='View details for Sandbox user')
  assert.ok(details,'each row offers its details');details.click();await wait()
  const record=dom.window.document.querySelector('[role="dialog"]');assert.ok(record,'record detail missing')
  const json=[...record.querySelectorAll('pre')].map(pre=>pre.textContent)
  assert.equal(json.length,2);assert.deepEqual(JSON.parse(json[0]),reportRow.status);assert.deepEqual(JSON.parse(json[1]),reportRow.targetResources)
  assert.ok(record.textContent.includes(reportRow.note),'the detail view keeps the whole value')
  dom.window.showConnections();await wait();await wait()
  const connect=[...dom.window.document.querySelectorAll('button')].find(button=>button.textContent.includes(onboarding.label))
  assert.ok(connect,'Microsoft OAuth button missing');assert.equal(connect.disabled,false);connect.click();await wait()
  const dialog=dom.window.document.querySelector('[role="dialog"]');assert.ok(dialog,'OAuth connect dialog missing')
  assert.equal(dialog.textContent.includes('Client secret'),false)
  change(dialog.querySelector('input'),'Production Entra');change(dialog.querySelector('select'),'env-1');await wait()
  dialog.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await wait()
  const request=requests.find(request=>request.url.endsWith('/connections/onboard/start'))
  assert.ok(request,'OAuth onboarding start was not submitted')
  assert.deepEqual(request.body,{provider:'entra-oidc-consent',connectionName:'Production Entra',environmentId:'env-1',settings:{}})
  assert.equal(dom.window.location.hash,'#consent-test')
  console.log('Client browser checks passed: setup, registry, confirmed operations, readable reports and OAuth connection dialog/redirect submission')
} finally { dom.window.close() }
