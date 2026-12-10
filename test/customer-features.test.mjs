import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCheckout } from '../public/customer/checkout.js';
import { createAssistance } from '../public/customer/assistance.js';
import { createCart } from '../public/customer/cart.js';
import { createOrderTracking } from '../public/customer/order-tracking.js';
import { demoRestaurant } from '../server/seed.mjs';
import { esc, currency, time, manilaClock } from '../public/shared/formatting.js';

test('checkout keeps an idempotency key for retries and renews it when the cart changes', async () => {
  const calls=[];
  const context={cart:[{id:'rice',quantity:1,options:[]}],checkoutSignature:'',checkoutKey:null,data:{name:'Test',table:'12',demo:true,payAfterEnabled:true},orderNote:'<note>',attemptKey:'attempt',remember:()=>{},modal:(title,html)=>calls.push({html}),linesHTML:()=>'',totals:()=>'',api:async(action,input)=>{calls.push(input);return {total:5500};}};
  const {checkout}=createCheckout(()=>context);
  await checkout();
  const first=context.checkoutKey;
  assert.match(first,/^[a-f0-9]{32}$/);
  assert.equal(context.checkoutTotal,5500);
  assert.match(calls[1].html,/&lt;note&gt;/);
  await checkout('after');
  assert.equal(context.checkoutKey,first);
  assert.equal(calls[2].key,first);
  assert.match(calls[3].html,/value="after" checked/);
  context.cart=[{id:'rice',quantity:2,options:[]}];
  await checkout();
  assert.notEqual(context.checkoutKey,first);
});

test('checkout recovery reuses an existing order instead of presenting another submission', async () => {
  const calls=[];const order={id:'existing'};
  const context={cart:[],checkoutSignature:'[]',checkoutKey:'key',api:async()=>({existingOrder:order}),finishCheckout:o=>calls.push(['finish',o]),dialog:{close:()=>calls.push(['close'])},upsertOrder:o=>calls.push(['order',o]),notify:()=>calls.push(['notify'])};
  await createCheckout(()=>context).checkout();
  assert.deepEqual(calls.map(c=>c[0]),['finish','close','order','notify']);
});

test('live restaurant checkout never offers demo QR payments', async () => {
  let html;
  const context={cart:[],checkoutSignature:'',data:{demo:false,payAfterEnabled:false},api:async()=>({total:0}),remember:()=>{},modal:(_,body)=>{html=body;},linesHTML:()=>'',totals:()=>''};
  await createCheckout(()=>context).checkout();
  assert.match(html,/value="cash"/);
  assert.doesNotMatch(html,/value="simulated"|value="after"/);
});

test('assistance disables duplicate open requests and allows resolved requests again', () => {
  let html;
  const data={assistanceRequests:[{kind:'water',resolved:false}]};
  const {showAssistance}=createAssistance(()=>({data,assistanceOptions:{water:'Drinking water'},modal:(_,body)=>{html=body;}}));
  showAssistance();
  assert.match(html,/Staff notified/);assert.match(html,/ disabled/);
  data.assistanceRequests[0].resolved=true;showAssistance();
  assert.match(html,/Resolved/);assert.doesNotMatch(html,/ disabled/);
});

test('cart handles empty, unavailable items, escaped notes and invalid note indices', () => {
  let html='';
  const context={cart:[],modal:(_,body)=>{html=body;},itemById:()=>undefined,amount:()=>0,cartTotal:()=>0};
  const cart=createCart(()=>context);
  cart.showCart();assert.match(html,/Your cart is empty/);
  context.cart=[{id:'deleted',options:[],quantity:1,notes:'<script>bad</script>'}];
  cart.showCart();assert.match(html,/Unavailable item/);assert.doesNotMatch(html,/<script>/);
  cart.editLineNote(0);assert.match(html,/&lt;script&gt;/);
  const previous=html;cart.editLineNote(99);assert.equal(html,previous);
});

test('bill details distinguish cash, partial balance and simulated payment acknowledgement', () => {
  let html;
  const context={modal:(_,body)=>{html=body;},data:{name:'Test',table:'12'},linesHTML:()=>'',totals:()=>'',icon:()=>'',manilaClock};
  const tracking=createOrderTracking(()=>context);
  const order=demoRestaurant().orders[0];
  tracking.billDetails(order,true);assert.match(html,/Payment acknowledgement/);
  tracking.billDetails({...order,payment:{...order.payment,method:'simulated'}},true);assert.match(html,/No money was transferred/);
  tracking.billDetails({...order,splits:[{amount:1000,paid:true},{amount:500,paid:false}]},false);assert.match(html,/₱5\.00 due/);
  assert.match(tracking.linesHTML({...order,items:[{...order.items[0],name:'<unsafe>'}]}),/&lt;unsafe&gt;/);
});

test('shared formatting preserves cents, escapes HTML, and rejects invalid dates', () => {
  assert.equal(currency(5501),'₱55.01');
  assert.equal(time('invalid'),'—');
  assert.equal(esc('<"&>'), '&lt;&quot;&amp;&gt;');
});
