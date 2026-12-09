(function(){
if(location.origin!=='https://jun051873-art.github.io'||!/^\/uuuuuuuuuuu\/(?:index.html)?$/.test(location.pathname))return;
const B=window.AetherPosBridge;
const total=p=>(p?.retailLines||[]).reduce((n,l)=>n+B.money(l.amount),0)/100;
function retailPaymentFields(p,lines){
const paid=total({retailLines:lines});
let paymentSplits=null;
if(typeof PaymentSplit!=='undefined'&&PaymentSplit.valid(p)){
 paymentSplits=Core.clone(p.paymentSplits);
 const remainder=B.money(paid)-paymentSplits.slice(1).reduce((n,row)=>n+B.money(row.retail),0);
 if(remainder<0)throw Error('販賣金額低於原有第二付款金額，請先到付款設定調整拆分');
 paymentSplits[0].retail=remainder/100;
}
return {retailLines:lines,retailPaid:paid,paymentSplits};
}
const catalogue=()=>state.data.settings.main.retailCatalogue||[];
function editorMarkup(){
 const quick=catalogue().filter(item=>item.quick===true);
 return `<div data-retail-lines></div>
 <button type="button" data-retail-add>＋ 加入商品</button>
 ${quick.length?`<div data-retail-quick class="note-tag-library"><p class="hint">常用商品</p>${quick.map(item=>`<button type="button" data-retail-tag="${E(item.id)}">${E(item.name)}</button>`).join('')}</div>`:''}
 <p class="hint" data-retail-total></p>`;
}
function mountEditor(host,initial,{optionalAmount=false}={}){
 const linesHost=host.querySelector('[data-retail-lines]');
 const totalLabel=host.querySelector('[data-retail-total]');
 const listId='retail-product-options';
 let lines=Core.clone(initial);
 const readRows=()=>[...linesHost.querySelectorAll('[data-retail-row]')].map(el=>({
  ...lines.find(line=>line.id===el.dataset.retailRow),
  name:el.querySelector('[data-name]').value,
  qty:el.querySelector('[data-qty]').value,
  amount:el.querySelector('[data-amount]').value
 }));
 const summary=()=>{totalLabel.textContent=lines.length?'商品合計 $'+F(readRows().reduce((n,line)=>n+(Number(line.amount)||0),0)):'';};
 const paint=()=>{
  linesHost.innerHTML=lines.map(line=>`<div data-retail-row="${E(line.id)}" class="panel">
   ${field('商品名稱／規格',`<input data-name list="${listId}" value="${E(line.name)}" maxlength="100" required>`)}
   ${field('數量',`<input data-qty type="number" value="${E(line.qty)}" min="1" max="100" step="1" required>`)}
   ${field(optionalAmount?'商品金額（整列合計，可留空）':'販賣金額（整列合計）',`<input data-amount type="number" value="${E(line.amount)}" min="0" step="0.01" ${optionalAmount?'':'required'}>`)}
   <button type="button" data-retail-remove="${E(line.id)}">移除此商品</button></div>`).join('')+
   `<datalist id="${listId}">${catalogue().map(item=>`<option value="${E(item.name)}"></option>`).join('')}</datalist>`;
  summary();
 };
 const add=(item)=>{
  lines=readRows();
  const empty=item&&lines.find(line=>!line.name.trim());
  const values={name:item?.name||'',productId:item?.id||''};
  if(empty)Object.assign(empty,values);
  else lines.push({id:Core.uid(),qty:1,amount:optionalAmount?'':0,...values});
  paint();
  const row=[...linesHost.querySelectorAll('[data-retail-row]')].find(el=>el.dataset.retailRow===(empty||lines.at(-1)).id);
  row.querySelector(item?'[data-qty]':'[data-name]').focus();
 };
 host.querySelector('[data-retail-add]').onclick=()=>add();
 host.querySelector('[data-retail-quick]')?.addEventListener('click',event=>{
  const tag=event.target.closest('[data-retail-tag]');
  if(!tag)return;
  const item=catalogue().find(entry=>entry.id===tag.dataset.retailTag);
  if(item)add(item);
 });
 linesHost.onclick=event=>{
  const button=event.target.closest('[data-retail-remove]');
  if(!button)return;
  lines=readRows().filter(line=>line.id!==button.dataset.retailRemove);
  paint();
  host.querySelector('[data-retail-add]').focus();
 };
 linesHost.oninput=summary;
 paint();
 return ()=>{
  if([...linesHost.querySelectorAll('input')].some(input=>!input.validity.valid))throw Error('請核對商品名稱、數量及金額');
  return readRows().map(line=>{
   const name=line.name.trim(),qty=Number(line.qty);
   if(!name||name.length>100||!Number.isInteger(qty)||qty<1||qty>100)throw Error('請填寫商品名稱與1–100的整數數量');
   return {...line,name,qty,amount:B.money(optionalAmount&&line.amount===''?0:line.amount)/100};
  });
 };
}
function saveCatalogue(d,lines,previousLines=[]){
 const settings=d.settings.main,defs=[...(settings.retailCatalogue||[])];
 const byName=new Map();
 for(const item of defs){const key=B.norm(item.name);if(!byName.has(key))byName.set(key,item);}
 let changed=false;
 const previousById=new Map(previousLines.map(line=>[line.id,line]));
 const saved=lines.map(line=>{
  const previous=previousById.get(line.id);
  if(previous?.name===line.name&&defs.some(item=>item.id===previous.productId))return {...line,productId:previous.productId};
  const key=B.norm(line.name);
  let item=byName.get(key);
  if(!item){
   const availableId=line.productId&&!defs.some(entry=>entry.id===line.productId)?line.productId:Core.uid();
   item={id:availableId,name:line.name};
   defs.push(item);
   byName.set(key,item);
   changed=true;
  }
  return {...line,name:item.name,productId:item.id};
 });
 if(changed)settings.retailCatalogue=defs;
 return saved;
}

window.AetherBookingRetail={
 markup:()=>`<div class="span2" data-booking-retail><details class="form-details"><summary>商品</summary>
 <p class="hint">可選現有商品或直接打新名稱。儲存預約會把新品項加入商品選項，商品收款可之後在預約小卡登記。</p>
 ${editorMarkup()}</details></div>`,
 mount(form){
  const host=form.querySelector('[data-booking-retail]');
  if(!host)return null;
  host.addEventListener('invalid',()=>{host.querySelector('details').open=true;},true);
  return mountEditor(host,[],{optionalAmount:true});
 },
 record(d,lines){
  return lines.length?{retailLines:saveCatalogue(d,lines),retailPaid:0}:{};
 }
};
function editRetail(id){
 checkWritable();requireAdmin();
 const p=Core.clone(state.data.payments[id]);
 if(!p)throw Error('請先保存預約');
 openDialog('販賣商品',`<p>每款商品只填一次販賣金額（該商品整列合計），儲存即記為已全額收款。服務金額另行記錄。</p>${editorMarkup()}<p class="hint">儲存後會保留品項供下次選用。</p>`,async()=>{
  const lines=read();
  await commit(d=>{
   assertCurrent(d,'payments',id,p);
   d.payments[id]={...p,...retailPaymentFields(p,saveCatalogue(d,lines,p.retailLines))};
  },'商品明細與收款已保存');
 });
 const read=mountEditor($('#dialog-form'),p.retailLines||[]);
}
actions['retail-edit']=id=>{try{editRetail(id);}catch(e){toast(e.message,true);}};
const prior=quickCard;quickCard=function(a){let h=prior(a);if(isAdmin()){const p=state.data.payments[a.id],lines=p?.retailLines||[];h=h.replace('<div class="quick-payment">',`<button type="button" class="retail-summary ${lines.length?'has-retail':'empty-retail'}" data-action="retail-edit" data-id="${E(a.id)}"><span>${lines.length?'販賣商品 · '+lines.map(l=>E(l.name)+' ×'+l.qty).join('、'):'＋ 販賣商品'}</span>${lines.length?`<small>$${F(total(p))} · 已收 $${F(p?.retailPaid||0)}</small>`:''}</button><div class="quick-payment">`);}return h;};

// Keep quick labels in the existing shared catalogue; previous sales retain their snapshots.
actions['retail-tags']=()=>{requireAdmin();const base=Core.clone(state.data.settings.main.retailCatalogue||[]);openDialog('販賣商品快速標籤',`<p>每行一個完整商品名稱，可自行新增或修改。儲存後，在預約小卡片的「販賣商品」下方點標籤即可加入。</p>${field('常用商品名稱（每行一項）',`<textarea name="retailTags" rows="12" maxlength="12000">${E(base.filter(x=>x.quick===true).map(x=>x.name).join('\n'))}</textarea>`)}<p class="hint">移除標籤不會刪除過去的販賣紀錄。標籤只帶入名稱，數量與實售金額仍由你填寫。</p>`,async fd=>{const names=fd.get('retailTags').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(names.length>100||names.some(n=>n.length>100))throw Error('最多100個標籤，每個名稱最多100字');if(new Set(names.map(B.norm)).size!==names.length)throw Error('商品名稱不能重複');await commit(d=>{if(!Core.eq(d.settings.main.retailCatalogue||[],base))throw Error('商品標籤剛被更新，請重新開啟');const defs=base.map(x=>({...x,quick:false}));for(const name of names){const old=defs.find(x=>B.norm(x.name)===B.norm(name));if(old){old.name=name;old.quick=true;}else defs.push({id:Core.uid(),name,quick:true});}d.settings.main.retailCatalogue=defs;},'販賣商品快速標籤已保存');});};
const retailSettings=renderSettings;renderSettings=function(){retailSettings();if(!isAdmin())return;const list=document.querySelector('.settings-list');if(!list)return;const group=[...list.querySelectorAll('details')].find(x=>x.querySelector('summary')?.textContent==='店內共用・人員服務與顧客');const button=document.createElement('button');button.type='button';button.className='set-drawer-trigger';button.dataset.action='retail-tags';button.innerHTML='<span>販賣商品快速標籤<small>常用商品名稱・點標籤帶入販賣明細</small></span><b>›</b>';(group||list).append(button);};

})();


