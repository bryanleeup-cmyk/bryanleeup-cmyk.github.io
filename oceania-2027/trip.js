const places = JSON.parse(document.querySelector('#trip-data').textContent).places;
if (window.L) {
  const map = L.map('map', {scrollWheelZoom:false});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution:'© OpenStreetMap contributors'}).addTo(map);
  const points = places.map(([name, lat, lon]) => {
    L.circleMarker([lat, lon], {radius:6,color:'#12654e',fillOpacity:.9}).addTo(map).bindPopup(name);
    return [lat, lon];
  });
  const groups = [points, points.slice(0,6), points.slice(6,14), points.slice(14,17), points.slice(17,18)];
  function fitRegion() {
    map.fitBounds(groups[document.querySelector('#region').selectedIndex], {padding:[20,20],maxZoom:11});
  }
  fitRegion();
  document.querySelector('#region').addEventListener('change', fitRegion);
}
const message = document.querySelector('#msg');
for (const input of document.querySelectorAll('[data-task]')) {
  const key = 'oceania-2027:task:' + input.dataset.task;
  const saved = localStorage.getItem(key);
  if ([...input.options].some(o => o.value === saved)) input.value = saved;
  input.onchange = () => {try {localStorage.setItem(key,input.value)} catch {message.textContent='浏览器未能保存待办状态。'}};
}
const form = document.querySelector('form');
const records = document.querySelector('#records');
const database = indexedDB.open('oceania-2027-ledger',1);
let editingId = null;
let urls = [];
database.onupgradeneeded = () => database.result.createObjectStore('entries',{keyPath:'id',autoIncrement:true});
database.onerror = () => {message.textContent='当前浏览器无法打开费用记录。'};
database.onsuccess = () => {
  const db = database.result;
  const store = mode => db.transaction('entries',mode).objectStore('entries');
  function render() {
    const request = store('readonly').getAll();
    request.onsuccess = () => {
      urls.forEach(URL.revokeObjectURL); urls = []; records.replaceChildren();
      const totals = {};
      for (const row of request.result) {
        const card = document.createElement('div'); card.className='record';
        const title = document.createElement('b'); title.textContent=row.item+' · '+row.currency+' '+row.amount+' · '+row.payment;
        card.append(title,document.createElement('br'));
        if (row.payment==='已支付') totals[row.currency]=(totals[row.currency]||0)+Math.round(Number(row.amount)*100);
        if (row.receipt) {
          const url=URL.createObjectURL(row.receipt); urls.push(url);
          const a=document.createElement('a'); a.href=url; a.download=row.receipt.name||'订单截图'; a.textContent='下载订单截图';card.append(a);
        }
        const edit=document.createElement('button'); edit.type='button';edit.textContent='编辑';
        edit.onclick=()=>{editingId=row.id;form.reset();for(const key of ['item','amount','currency','payment'])form.elements.namedItem(key).value=row[key];form.elements.namedItem('item').focus();form.querySelector('button').textContent='保存修改';};
        card.append(edit);records.append(card);
      }
      const total=document.createElement('p');total.textContent='已支付合计 · '+(Object.entries(totals).map(([currency,cents])=>currency+' '+(cents/100).toFixed(2)).join(' / ')||'暂无已支付记录');records.prepend(total);
    };
  }
  render();
  form.onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!data.item.trim()) {message.textContent='请填写项目名称。';return;}
    const table=store('readwrite');
    function save(old={}) {table.put({...old,...data,receipt:data.receipt.size ? data.receipt : old.receipt});}
    if (editingId===null) save();
    else {const req=table.get(editingId);req.onsuccess=()=>save(req.result);}
    table.transaction.oncomplete=()=>{editingId=null;form.reset();form.querySelector('button').textContent='保存记录';message.textContent='记录已保存到当前浏览器。';render();};
    table.transaction.onabort=()=>{message.textContent='保存失败，请检查浏览器存储空间。';};
  };
};
form.addEventListener('submit',event=>event.preventDefault());
