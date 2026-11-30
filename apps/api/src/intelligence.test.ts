import { describe, expect, it } from 'vitest';
import { buildApp } from './app';
import type { AdviceProvider } from '@ges/core';
const operator = { authorization:'Bearer demo-operator' };
const payload = { itemId:'W-102', threshold:5 };
async function send(headers:Record<string,string>, body:unknown=payload, provider?:AdviceProvider) {
  const app = buildApp(undefined,provider);
  try { return await app.inject({method:'POST',url:'/api/intelligence/suggest',headers,payload:JSON.stringify(body),}); }
  finally { await app.close(); }
}
describe('advisory HTTP endpoint',()=>{
  const json = {'content-type':'application/json'};
  it('returns labelled structured advice',async()=>{
    const response = await send({...operator,...json});
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({mode:'offline-fixture',advisoryOnly:true,advice:{action:'escalate',evidenceId:'W-102'}});
  });
  it('requires identity',async()=>{expect((await send(json)).statusCode).toBe(401);});
  it('requires operator role',async()=>{expect((await send({...json,authorization:'Bearer demo-reader'})).statusCode).toBe(403);});
  it('rejects invalid thresholds',async()=>{expect((await send({...operator,...json},{...payload,threshold:'5'})).statusCode).toBe(400);});
  it('rejects missing fixture',async()=>{expect((await send({...operator,...json},{...payload,itemId:'W-999'})).statusCode).toBe(404);});
  it('fails closed on malformed output',async()=>{
    const response=await send({...operator,...json},payload,{mode:'offline-fixture',suggest:async()=>({action:'delete',secret:'private'})});
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe('INVALID_OUTPUT');
    expect(response.body).not.toContain('private');
  });
});
