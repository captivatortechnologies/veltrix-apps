import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, DriftContext, RollbackContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import rollback from '../rollback'
import healthCheck from '../healthCheck'
import driftDetect from '../driftDetect'

const previous = { name: 'Office', uniqueId: 'A', type: 'IP', syncPoint: 7, list: ['192.0.2.8'], description: 'Earlier' }
const desired = { name: 'Office', type: 'IP', list: '192.0.2.9', description: 'Updated' }
function context(...entries: typeof desired[]) {
  const items = entries.map(fields => ({ name: fields.name, fields }))
  const canvas = { items, sections: items }
  return { canvas, deployedConfig:canvas, settings:{}, component:{ hostname:'edge.example.invalid' },
    credential:{ username:'local', apiToken:'fixture', password:'fixture' } } as unknown as DeployContext & DriftContext
}

async function simulate(responses: [number, unknown][], run: (calls: { method:string, path:string, body?:unknown }[]) => Promise<void>) {
  const calls: { method:string, path:string, body?:unknown }[] = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    calls.push({ method:init?.method ?? 'GET', path:new URL(String(url)).pathname, body:init?.body ? JSON.parse(String(init.body)) : undefined })
    const next = responses.shift()
    assert.ok(next, 'Unexpected API request')
    return new Response(JSON.stringify(next[1]), { status:next[0] })
  }
  try { await run(calls); assert.equal(responses.length, 0) } finally { globalThis.fetch = original }
}

test('partial deployment retains recovery data and restores the prior list using the latest version', async () => {
  const ctx = context(desired, { ...desired, name:'Other' })
  await simulate([[200,[previous]],[200,{}],[503,{}],[200,{syncPoint:9}],[200,{}]], async calls => {
    const result = await deploy(ctx)
    assert.equal(result.success,false)
    const restored = await rollback({ ...ctx, targetVersion:ctx.canvas, rollbackData:result.rollbackData })
    assert.equal(restored.success,true)
    assert.deepEqual(calls.map(call=>call.method),['GET','PUT','POST','GET','PUT'])
    assert.deepEqual(calls[4].body,{ name:'Office',type:'IP',description:'Earlier',list:['192.0.2.8'],syncPoint:9 })
  })
})

test('creation, health, drift, rollback and repeated rollback use the created id', async () => {
  const ctx = context(desired)
  await simulate([[200,[]],[201,{uniqueId:'new'}],[200,{}],[200,[previous]],[200,[{...desired,list:['192.0.2.9']}]],[200,{}],[404,{}]],async calls=>{
    const result = await deploy(ctx)
    assert.equal(result.success,true)
    assert.equal((await healthCheck(ctx)).score,100)
    assert.equal((await driftDetect(ctx)).hasDrift,true)
    assert.deepEqual(await driftDetect(ctx),{hasDrift:false,diffs:[]})
    const input = { ...ctx,targetVersion:ctx.canvas,rollbackData:result.rollbackData }
    assert.equal((await rollback(input)).success,true)
    assert.equal((await rollback(input)).success,true)
    assert.deepEqual(calls.slice(-2).map(call=>[call.method,call.path.split('/').pop()]),[['DELETE','new'],['DELETE','new']])
  })
})

test('unreadable results do not authorize writes, erase drift or report recovery',async()=>{
  const ctx = context(desired)
  await simulate([[200,{}],[503,{}],[200,{}],[200,{}]],async calls=>{
    assert.equal((await deploy(ctx)).success,false)
    assert.equal((await healthCheck(ctx)).healthy,false)
    assert.equal((await driftDetect(ctx)).checked,false)
    const rollbackData = {previous:[{uniqueId:'A',prior:previous}]}
    assert.equal((await rollback({ ...ctx,targetVersion:ctx.canvas,rollbackData })).success,false)
    assert.equal(calls.every(c=>c.method==='GET'),true)
  })
  const missing = { ...ctx, rollbackData:{ previous:[{uniqueId:null,prior:null}] } } as unknown as RollbackContext
  assert.equal((await rollback(missing)).success,false)
})
