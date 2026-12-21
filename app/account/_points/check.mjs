// Run only after install.sql in an isolated PostgreSQL fixture, with Node 24.
import postgres from 'postgres'
import {randomUUID as uuid} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {calculate,maximum,termsFor} from '../../../components/points.ts'
if(!process.env.PGHOST?.startsWith('/')||process.env.DATABASE_URL||process.env.SC_TEST_DB!=='1')throw Error('Local test database required')
const s=postgres(),root=postgres({user:'postgres'})
const total=a=>a.reduce((n,x)=>n+x.earn,0)
const line=(price,rate=200,qty=1)=>({price,rate,qty})
assert.equal(total(calculate([line(16500),line(42000),line(65000,100)],0)),20)
assert.equal(total(calculate([line(16500,200,2)],0)),7)
const mixed=calculate([line(150000),line(50000,100)],300)
assert.deepEqual(mixed,[{earn:26,discount:22500},{earn:5,discount:7500}])
assert.equal(maximum(120000,1000),0)
assert.equal(maximum(130000,1000),100)
assert.equal(maximum(200000,1000),600)
const p={product_id:uuid(),sections:[]},v={variant_id:uuid(),price:1000}
assert.equal(termsFor({products:[],sections:[],variants:[],old:{[v.variant_id]:1200}},p,v).rate,100)
const customer=uuid()
async function create(id,spent=0,variant=uuid(),stock=null){
 const row={mg:450000,variant_id:variant,price:200000,qty:2,discount:spent*100,stock}
 const data={earned:80,spent}
 return s`insert into shop.orders(id,customer,email,name,phone,city,address,items,subtotal,reward,delivery)
 values(${id},${customer},'test','','','','',${s.json([row])},${400000-spent*100},${s.json(data)},0) on conflict(id) do nothing returning id`
}
try{
await s`insert into shop.customers(id,email,password_hash) values(${customer},${customer+'@example.test'},'disabled')`
const first=uuid()
await create(first)
assert.equal((await create(first)).count,0)
await assert.rejects(create(uuid(),5),/reward_limit/)
await assert.rejects(s`update shop.orders set status='done' where id=${first}`,/unconfirmed/)
await s`update shop.orders set status='done',paid=true,tochka=${s.json({state:'paid',operation:uuid(),amount:400000})},checked_at=now() where id=${first}`
assert.equal((await s`select * from shop.reward_lots where customer=${customer}`).count,0)
await root`update shop.orders set completed_at=now()-interval '15 days' where id=${first}`
for(let i=0;i<2;i++)await s`update shop.orders set checked_at=now() where id=${first}`
const lots=await s`select * from shop.reward_lots where customer=${customer}`
assert.equal(lots.length,1)
const ids=[uuid(),uuid()]
const both=await Promise.allSettled(ids.map(i=>create(i,70)))
assert.equal(both.filter(x=>x.status==='fulfilled').length,1)
const buyer=ids[both.findIndex(x=>x.status==='fulfilled')]
const remaining=async()=>Number((await s`select remaining from shop.reward_lots where source=${first}`)[0].remaining)
assert.equal(await remaining(),10)
for(let i=0;i<2;i++)await s`update shop.orders set status='cancelled' where id=${buyer}`
assert.equal(await remaining(),80)
const second=uuid();await create(second,60)
await root`update shop.reward_lots set expires=now()-interval '1 second' where source=${first}`
await s`update shop.orders set status='cancelled' where id=${second}`
assert.equal(await remaining(),20)
await assert.rejects(create(uuid(),1),/reward_limit/)
const variant=uuid()
const stock=await Promise.allSettled([create(uuid(),0,variant,2),create(uuid(),0,variant,2)])
assert.equal(stock.filter(x=>x.status==='fulfilled').length,1)
assert.equal(Number((await s`select mg from shop.reservations where variant=${variant}`)[0].mg),900000)
await s`update shop.orders set status='cancelled',paid=false,tochka=jsonb_set(tochka,'{state}','"refunded"') where id=${first}`
assert.ok((await s`select revoked from shop.reward_lots where source=${first}`)[0].revoked)
console.log('PASS rounding, limits, promotion, payment, maturity, concurrent spend and stock, rollback, expiry, cancellation and refund')
}finally{await s.end();await root.end()}
