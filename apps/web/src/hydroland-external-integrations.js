(()=>{
  'use strict';
  // This panel only registers sandbox drafts. It never activates providers in production.
  const host=document.querySelector('main')||document.getElementById('role-console');
  if(!host)return;
  const root=document.createElement('section');
  root.className='hl-external-integrations hl-workspace-view';
  root.id='hl-external-integrations';
  root.hidden=true;
  root.setAttribute('aria-labelledby','hl-external-title');
  root.innerHTML=`
    <header class="hl-external-head">
      <div><p class="eyebrow">EXTERNAL INTEGRATIONS · ربط الجهات</p>
      <h2 id="hl-external-title">إدارة الربط والتكاملات الخارجية</h2>
      <p>أضف جهة جديدة، احفظ بيانات الاتصال بأمان، واختبر الاتصال في بيئة معزولة قبل طلب اعتماد التشغيل.</p></div>
      <button type="button" class="btn" data-external-refresh>تحديث القائمة</button>
    </header>
    <p class="hl-external-warning">الجهة الجديدة لا تصبح جهة معتمدة أو متصلة تشغيليًا بمجرد حفظ الرابط أو نجاح اختبار الاتصال. الربط النهائي يحتاج إذن الجهة ومراجعة العقد وصلاحيات البيانات وموائم API خاصة بالخدمة.</p>
    <div class="hl-external-layout">
      <form id="hl-external-create" class="hl-external-card">
        <h3>إضافة جهة جديدة</h3>
        <label>اسم الجهة <input name="name" required minlength="2" maxlength="120" autocomplete="off"></label>
        <label>التصنيف <select name="category" required>
          <option value="GOVERNMENT">جهة حكومية</option><option value="CERTIFICATION">جهة تدريب واعتماد</option>
          <option value="MARINE">خدمات بحرية</option><option value="PAYMENT">خدمات مالية</option>
          <option value="MESSAGING">رسائل وإشعارات</option><option value="OTHER">جهة أخرى</option>
        </select></label>
        <label>رابط API الأساسي HTTPS <input name="baseUrl" type="url" required placeholder="https://api.example.com/v1" autocomplete="url"></label>
        <label>مسار اختبار الاتصال للقراءة فقط <input name="testPath" required value="/health" pattern="/.*" maxlength="200"></label>
        <label>نوع المصادقة <select name="authentication">
          <option value="NONE">بدون مفتاح</option><option value="BEARER">Bearer token</option><option value="API_KEY">X-API-Key</option>
        </select></label>
        <label>مفتاح الجهة (يُرسل مرة واحدة ولا يُعرض مرة أخرى)
          <input name="credential" type="password" autocomplete="new-password" maxlength="4096"></label>
        <p>تُشفّر المفاتيح على الخادم. لا ترسلها في محادثة أو مستند، وتأكد من ضبط مفتاح تشفير الخادم قبل حفظ أي سر.</p>
        <button type="submit" class="btn btn-primary">حفظ كمسودة غير مفعّلة</button>
      </form>
      <div class="hl-external-card"><h3>الجهات المسجلة</h3>
        <div data-external-status role="status" aria-live="polite">لم تُحمّل القائمة بعد.</div>
        <div data-external-list></div>
      </div>
    </div>
  `;
  const styles=document.createElement('style');
  styles.textContent=`
    .hl-external-integrations{padding:clamp(16px,3vw,32px);color:inherit}
    .hl-external-head{display:flex;gap:16px;flex-wrap:wrap;justify-content:space-between;align-items:center}
    .hl-external-head h2{margin:.2em 0}
    .hl-external-warning{padding:14px;border:1px solid #bb9d60;border-radius:12px;line-height:1.8}
    .hl-external-layout{display:grid;grid-template-columns:minmax(270px,1fr) minmax(270px,1fr);gap:20px}
    .hl-external-card{padding:20px;border:1px solid rgba(150,170,190,.4);border-radius:18px;background:rgba(12,36,58,.55);min-width:0}
    .hl-external-card label{display:grid;gap:6px;margin:14px 0;font-weight:600}
    .hl-external-card input,.hl-external-card select{width:100%;max-width:100%;min-height:42px;border-radius:8px;padding:8px;color:inherit;background:#122f47;border:1px solid #6c879a}
    .hl-external-item{padding:14px 0;border-top:1px solid rgba(150,170,190,.35)}
    .hl-external-item p{margin:6px 0;overflow-wrap:anywhere}
    .hl-external-item button{margin:6px 0 0 8px}
    @media(max-width:780px){.hl-external-layout{grid-template-columns:1fr}}
  `;
  document.head.appendChild(styles);
  host.appendChild(root);
  const form=root.querySelector('#hl-external-create'),status=root.querySelector('[data-external-status]');
  const list=root.querySelector('[data-external-list]');
  const apiBase=()=>String(window.HydrolandAuth?.apiBase||window.HYDROLAND_API_BASE||'http://localhost:3001/api/v1').replace(/\/$/,'');
  const allowed=()=>window.HydrolandPortalAccess?.getCurrentRole?.()==='admin'&&
    window.HydrolandPortalAccess?.roleAllowed?.('admin')===true&&window.HydrolandAuth?.isAuthenticated?.()===true;
  async function api(path,method='GET',payload){
    const token=window.HydrolandAuth?.getAccessToken?.();
    if(!allowed()||!token)throw Error('تحتاج إلى دخول الإدارة الرئيسية.');
    const response=await fetch(apiBase()+'/integrations/external'+path,{
      method,headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},
      ...(payload?{body:JSON.stringify(payload)}:{})
    });
    if(!response.ok)throw Error(response.status===503?'الربط غير مهيأ على الخادم أو الجهة غير معتمدة للاختبار.':
      response.status===403?'هذه العملية تتطلب صلاحية الإدارة.':'تعذر تنفيذ العملية ('+response.status+').');
    return response.json();
  }
  const setStatus=text=>{status.textContent=text};
  async function refresh(){
    if(!allowed())return;
    setStatus('جارٍ تحميل الجهات…');list.replaceChildren();
    try {
      const rows=await api('');
      if(!rows.length){setStatus('لا توجد جهات مسجلة حتى الآن.');return;}
      setStatus('عدد الجهات المسجلة: '+rows.length);
      rows.forEach(row=>{
        const item=document.createElement('article');item.className='hl-external-item';
        const title=document.createElement('h4');title.textContent=row.name+' · '+row.category;
        const details=document.createElement('p');
        details.textContent=row.baseUrl+' | '+row.authentication+' | '+row.state+
          ' | مفتاح محفوظ: '+(row.hasCredential?'نعم':'لا')+
          ' | آخر اختبار: '+(row.lastCheckResult||'لم يُختبر');
        item.append(title,details);
        if(row.state!=='DISABLED'){
          for(const [action,label] of [['test','اختبار اتصال آمن'],['disable','تعطيل']]){
            const button=document.createElement('button');button.type='button';button.className='btn';
            button.dataset.integrationAction=action;button.dataset.integrationId=row.id;
            button.textContent=label;item.appendChild(button);
          }
        }
        list.appendChild(item);
      });
    }catch(error){setStatus(error.message||'تعذر تحميل التكاملات.');}
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(!allowed())return;
    const data=new FormData(form),auth=String(data.get('authentication')||'NONE');
    const payload={name:String(data.get('name')||'').trim(),category:String(data.get('category')||'OTHER'),
      baseUrl:String(data.get('baseUrl')||'').trim(),testPath:String(data.get('testPath')||'/'),
      authentication:auth};
    if(auth!=='NONE')payload.credential=String(data.get('credential')||'');
    const button=form.querySelector('[type="submit"]');button.disabled=true;
    try {await api('/draft','POST',payload);form.reset();setStatus('تم حفظ مسودة الجهة. لا يوجد تفعيل إنتاجي.');await refresh();}
    catch(error){setStatus(error.message||'تعذر حفظ مسودة الجهة.');}
    finally{button.disabled=false;form.elements.credential.value='';}
  });
  list.addEventListener('click',async event=>{
    const button=event.target.closest('button[data-integration-action]');if(!button||!allowed())return;
    const action=button.dataset.integrationAction,id=button.dataset.integrationId;
    if(action==='disable'&&!confirm('تعطيل هذا الربط ومنع اختباراته؟'))return;
    button.disabled=true;
    try{const result=await api('/'+encodeURIComponent(id)+'/'+action,action==='disable'?'PATCH':'POST');
      setStatus(action==='test'?(result.lastCheckResult==='PASS'?'نجح اختبار الاتصال الآمن. هذا ليس تصريح تشغيل.':'فشل اختبار الاتصال.'): 'تم تعطيل مسودة الجهة.');
      await refresh();
    }catch(error){setStatus(error.message||'تعذر إتمام العملية.');button.disabled=false;}
  });
  root.querySelector('[data-external-refresh]').addEventListener('click',refresh);
  window.HydrolandExternalIntegrations={open(){
    if(!allowed()){setStatus('الدخول الإداري مطلوب.');return;}
    window.HydrolandWorkspaceUI?.show?.(root);root.hidden=false;root.scrollIntoView({block:'start'});
    void refresh();
  }};
  for(const name of ['hydroland:role-changed','hydroland:session-cleared','hydroland:auth-changed']){
    document.addEventListener(name,()=>{if(!allowed())root.hidden=true;});
  }
})();
