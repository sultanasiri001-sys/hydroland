(()=>{
  // Authored interface messages only. Account, provider and document values remain opaque.
  const uiLocale=window.HydrolandI18n?.createScope("marine-documents", {
  "MARINE BROKERAGE DOCUMENTS · الوساطة البحرية": "MARINE BROKERAGE DOCUMENTS",
  "الوثائق والتراخيص البحرية": "Marine documents and licenses",
  "إدارة وثائق التسجيل ورخصة الملاحة والسلامة والصيانة. ترفع الملفات إلى تخزين خاص وتُتاح للمصرح لهم فقط.": "Manage registration, navigation, safety and maintenance documents. Files are uploaded to private storage and are available only to authorized users.",
  "بانتظار تدقيق المركز": "Awaiting center review",
  "بانتظار الإدارة العليا": "Awaiting platform decision",
  "معلق": "On hold",
  "مُعاد للتعديل": "Returned for correction",
  "مرفوض": "Rejected",
  "معتمد": "Approved",
  "المركز الذي يتبع له القارب": "Affiliated dive center",
  "اختر المركز": "Select a center",
  "تحديد مركز التدقيق": "Set reviewing center",
  "الموافقة والإرسال للإدارة العليا": "Approve and forward to the platform",
  "إعادة للتعديل": "Return for correction",
  "تعليق": "Place on hold",
  "سبب القرار أو التعديل المطلوب": "Decision reason or required correction",
  "تدقيق مستندات القوارب التابعة للمركز": "Review affiliated boat documents",
  "تعديل المستند وإعادة إرساله للمركز": "Correct and resubmit to the center",
  "استكمال المرفق": "Attach the missing file",
  "الملف البديل": "Replacement file",
  "سبب القرار مطلوب": "Enter a reason for this decision",
  "تعذر حفظ مركز القارب": "Could not save the reviewing center",
  "مكتمل": "Complete",
  "تحت الإجراء": "In progress",
  "منتهي": "Expired",
  "لم يُرفع": "Not uploaded",
  "المرفق ناقص": "Attachment missing",
  "تحتاج مراجعة": "Needs review",
  "رفع الوثيقة": "Upload document",
  "رفع نسخة جديدة": "Upload a new version",
  "تحديث": "Refresh",
  "تسجيل القارب": "Boat registration",
  "رخصة الملاحة": "Navigation license",
  "رخصة تشغيل القارب": "Boat operating license",
  "شهادة السلامة": "Safety certificate",
  "الفحص والصيانة الدورية": "Periodic inspection and maintenance",
  "رخصة الاتصالات البحرية": "Marine communications license",
  "بدون انتهاء": "No expiry",
  "إضافة قارب / أصل بحري": "Add a boat / marine asset",
  "الجهة": "Organization",
  "الاسم": "Name",
  "النوع": "Type",
  "رقم التسجيل": "Registration number",
  "رقم الهيكل": "Hull number",
  "رقم الهيكل: {0}": "Hull number: {0}",
  "غير مسجل": "Not recorded",
  "سعة الركاب": "Passenger capacity",
  "حفظ الأصل البحري": "Save marine asset",
  "الأصول والوثائق": "Assets and documents",
  "نوع الوثيقة": "Document type",
  "الرقم المرجعي": "Reference number",
  "تاريخ الانتهاء": "Expiry date",
  "ملف الوثيقة (PDF/JPG/PNG حتى 10 ميجابايت)": "Document file (PDF/JPG/PNG up to 10 MB)",
  "رفع وإرسال للمراجعة": "Upload and submit for review",
  "بدون رقم": "No number",
  "بدون مرجع": "No reference",
  "عرض الملف": "View file",
  "لا توجد وثائق مسجلة.": "No documents recorded.",
  "لا توجد أصول بحرية مرتبطة بعضويتك بعد.": "No marine assets are linked to your membership yet.",
  "مراجعة وثائق الأصول البحرية": "Review marine asset documents",
  "اعتماد": "Approve",
  "رفض": "Reject",
  "أصل بحري": "Marine asset",
  "\">عرض الملف": "\">View file",
  "لا توجد وثائق بحرية بانتظار المراجعة.": "No marine documents awaiting review.",
  "تعذر تحميل البيانات البحرية": "Could not load marine data",
  "تعذر حفظ الأصل البحري": "Could not save the marine asset",
  "اختر ملفًا صالحًا لا يتجاوز 10 ميجابايت": "Select a valid file no larger than 10 MB",
  "الملفات المدعومة PDF وJPG وPNG": "Supported files: PDF, JPG and PNG",
  "تعذر قراءة الملف": "Could not read the file",
  "تعذر رفع الوثيقة": "Could not upload the document",
  "تعذر فتح الملف": "Could not open the file",
  "تعذر تنفيذ القرار": "Could not carry out the decision",
  "بانتظار توصية العمليات البحرية": "Awaiting Marine Operations recommendation",
  "الموافقة والإرسال للعمليات البحرية": "Approve and send to Marine Operations",
  "توصية بالقبول والإرسال للإدارة العليا": "Recommend approval and send to executive management",
  "توصيات العمليات البحرية": "Marine Operations recommendations",
  "تفويض مراجعة مستندات القوارب": "Delegate boat document review",
  "بريد موظف العمليات البحرية": "Marine Operations employee email",
  "منح التفويض": "Grant delegation",
  "سحب التفويض": "Revoke delegation",
  "تم منح تفويض التوصية": "Recommendation authority granted",
  "تم سحب تفويض التوصية": "Recommendation authority revoked",
  "الوثائق والتراخيص": "Documents and licenses",
  "جواز الأصل": "Asset passport",
  "طاقم القارب": "Boat crew",
  "إضافة عضو طاقم": "Add crew member",
  "البريد الإلكتروني لحساب العضو": "Crew account email",
  "المهمة على القارب": "Duty on boat",
  "الربان": "Captain",
  "فرد طاقم": "Crew member",
  "المهندس": "Engineer",
  "المرشد": "Guide",
  "مسودّة فقط — ليست تصريح تشغيل أو اعتماد طاقم": "Draft only — not operational clearance or crew approval",
  "بانتظار استكمال المستندات والمراجعة": "Awaiting documents and independent review",
  "يلزم ربط حساب العضو بالجهة البحرية أولًا": "The crew account must first be an active member of this marine operator",
  "لا يوجد أفراد طاقم مسجلون لهذا القارب": "No crew members registered for this boat",
  "رخصة عضو الطاقم": "Crew license",
  "مؤهلات عضو الطاقم": "Crew qualifications",
  "عقد عضو الطاقم": "Crew contract",
  "مستند PDF للطاقم": "Crew PDF document",
  "رفع ملف الطاقم": "Upload crew file",
  "عرض المستند": "View document",
  "اختر ملف PDF فقط": "Choose a PDF document",
  "تعديل مهمة عضو الطاقم": "Update crew duty",
  "حفظ التعديل": "Save correction",
  "إزالة عضو الطاقم": "Remove crew member",
  "هل تريد إزالة عضو الطاقم المسودّة من القارب؟ ستبقى وثائقه وسجلاته محفوظة.": "Remove this draft crew member? Their documents and history will remain saved.",
  "إرسال الطاقم للمراجعة": "Submit crew for review",
  "يلزم رفع الرخصة والمؤهلات والعقد قبل الإرسال": "Upload license, qualifications and contract before submitting",
  "مراجعة طاقم القوارب": "Review boat crew",
  "الموافقة الأولية والإحالة": "Preliminary approval and forward",
  "إعادة الطاقم للتصحيح": "Return crew for correction",
  "سبب مراجعة الطاقم": "Crew review reason",
  "مراجعة الإدارة العليا للطاقم": "Executive crew decisions",
  "توصية العمليات البحرية للطاقم": "Marine Operations crew recommendations",
  "إحالة للإدارة العليا": "Recommend to executive management",
  "إعادة الطاقم للمركز": "Return crew for correction",
  "اعتماد الطاقم إداريًا": "Approve crew administratively",
  "رفض طلب الطاقم": "Reject crew application",
  "مستندات الطاقم": "Crew documents",
  "اعتماد الطاقم ينتظر تحقق المؤهلات بحسب المهمة": "Crew approval awaits role-specific qualification verification"
}) || {messageHTML:value=>String(value??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])),attribute:(name,text,values=[])=>name+'=\"'+String(text).replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]??''):token).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]))+'\"',message:(text,values=[])=>String(text).replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]??''):token),setMessage:(node,value)=>(node.textContent=value??''),t:value=>value,label:(text,values=[])=>String(text??'').replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]??''):token).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])),format:(text,values=[])=>text.replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]??''):token),html:(parts,...values)=>parts.map((part,i)=>part+(i<values.length?String(values[i]??''):'')).join(''),bind:()=>{},setHTML:(node,value)=>(node.innerHTML=value),insertHTML:(node,position,value)=>node.insertAdjacentHTML(position,value),setText(node,text,values=[]){return node.textContent=this.format(text,values)},setAttribute(node,name,text,values=[]){node.setAttribute(name,this.format(text,values))}};

  // Read live preference per action; missing media support must not animate.
  const residualScrollBehavior=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===false?'smooth':'instant';
  if(document.getElementById('hl-marine-documents'))return;
  const host=document.getElementById('role-console');if(!host)return;
  const panel=document.createElement('section');panel.id='hl-marine-documents';panel.hidden=true;uiLocale.setHTML(panel, uiLocale.html`<style>
  #hl-marine-documents{margin:1rem 0;padding:1rem;border:1px solid rgba(120,191,224,.18);border-radius:20px;background:rgba(3,25,39,.92);color:#eaf5fa}#hl-marine-documents[hidden]{display:none}.hl-marine-head,.hl-marine-row,.hl-marine-actions{display:flex;gap:.65rem;align-items:center;justify-content:space-between;flex-wrap:wrap}.hl-marine-grid{display:grid;grid-template-columns:minmax(260px,.75fr) minmax(320px,1.25fr);gap:1rem}.hl-marine-card,.hl-marine-asset{border:1px solid rgba(120,191,224,.14);border-radius:16px;padding:.85rem;background:rgba(255,255,255,.025)}.hl-marine-form{display:grid;gap:.55rem}.hl-marine-form label{display:grid;gap:.25rem;font-weight:700}.hl-marine-form input,.hl-marine-form select{width:100%;box-sizing:border-box;border:1px solid rgba(120,191,224,.2);border-radius:10px;background:#0b293c;color:#fff;padding:.6rem}.hl-marine-actions{justify-content:flex-start;margin-top:.6rem}#hl-marine-documents button{border:1px solid rgba(120,191,224,.22);border-radius:10px;background:#12364b;color:#fff;padding:.55rem .75rem;font-weight:800;cursor:pointer}#hl-marine-documents button.primary{border:0;background:linear-gradient(135deg,#f4d18c,#e5b45f);color:#102131}.hl-marine-doc{display:flex;gap:.5rem;justify-content:space-between;align-items:center;padding:.45rem 0;border-bottom:1px solid rgba(120,191,224,.1)}.hl-marine-note{color:#9cb7c7}.hl-marine-state{font-size:.78rem;padding:.2rem .45rem;border-radius:999px;background:rgba(229,180,95,.14);color:#f3d496}@media(max-width:760px){.hl-marine-grid{grid-template-columns:1fr}}
  .hl-marine-slots{display:grid;gap:.8rem;margin-top:1rem}.hl-marine-slot{min-width:0;padding:.8rem;border:1px solid #365665;border-radius:12px}.hl-marine-slot h5{margin:0;font-size:1rem}.hl-marine-badge{border-radius:999px;padding:.18rem .68rem;font-weight:700;font-size:.85rem;background:#314452;color:#e8eff3}.hl-marine-badge[data-document-state="complete"]{background:#124835;color:#b7f6d0}.hl-marine-badge:is([data-document-state="pending"],[data-document-state="hold"],[data-document-state="incomplete"],[data-document-state="returned"]){background:#503b14;color:#ffdf99}.hl-marine-badge:is([data-document-state="expired"],[data-document-state="rejected"]){background:#562a31;color:#ffd6db}.hl-marine-record{margin:.6rem 0;padding:.5rem 0;border-top:1px solid #365665;overflow-wrap:anywhere}.hl-marine-record p{margin:.2rem 0}.hl-marine-slot summary{cursor:pointer;text-decoration:underline;text-underline-offset:.2em;padding:.45rem 0}.hl-marine-slot form{margin-block:.45rem}.hl-marine-slot input[type="file"]{min-width:0;max-width:100%}
  </style>
  <header class="hl-marine-head"><div><small>MARINE BROKERAGE DOCUMENTS · الوساطة البحرية</small><h3>الوثائق والتراخيص البحرية</h3><p class="hl-marine-note">إدارة وثائق التسجيل ورخصة الملاحة والسلامة والصيانة. ترفع الملفات إلى تخزين خاص وتُتاح للمصرح لهم فقط.</p></div><button type="button" data-marine-refresh>تحديث</button></header><div data-marine-content></div>`);
  host.insertAdjacentElement('afterend',panel);
  const content=panel.querySelector('[data-marine-content]');
  const state={role:'diver',memberships:[],assets:[],pending:[],pendingCrew:[],stageCrew:[],centers:[],crew:{}};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const request=async(path,options={})=>{const response=await window.HydrolandAuth.authorizedFetch(path,options);const body=await response.json().catch(()=>null);if(!response.ok)throw new Error(body?.message||`HTTP ${response.status}`);return body};
  const documentNames={
    REGISTRATION:'تسجيل القارب',
    NAVIGATION_LICENSE:'رخصة الملاحة',
    OPERATING_LICENSE:'رخصة تشغيل القارب',
    SAFETY_CERTIFICATE:'شهادة السلامة',
    PERIODIC_INSPECTION:'الفحص والصيانة الدورية',
    COMMUNICATIONS_LICENSE:'رخصة الاتصالات البحرية'
  };
  const docName=type=>documentNames[type]||type;
  const fmtDate=v=>v?new Date(v).toLocaleDateString('ar-SA'):uiLocale.t('بدون انتهاء');
  const statusNames={PENDING:'بانتظار تدقيق المركز',OPERATIONS_PENDING:'بانتظار توصية العمليات البحرية',PLATFORM_PENDING:'بانتظار الإدارة العليا',ON_HOLD:'معلق',RETURNED:'مُعاد للتعديل',VERIFIED:'معتمد',REJECTED:'مرفوض'};
  function centerPicker(asset){
    const membership=state.memberships.find(m=>m.organization.id===asset.organizationId);
    if(asset.reviewCenterId||membership?.organization.kind!=='MARINE_OPERATOR'||membership.role!=='OWNER')return '';
    return uiLocale.html`<form class="hl-marine-form" data-center-binding><label>المركز الذي يتبع له القارب<select required name="centerId"><option value="">اختر المركز</option>${state.centers.map(center=>uiLocale.html`<option value="${esc(center.id)}">${esc(center.displayName)}</option>`).join('')}</select></label><button>تحديد مركز التدقيق</button></form>`;
  }
  function canCorrect(doc) {
    return doc.status === 'RETURNED' || (doc.status === 'PENDING' && !doc.hasFile);
  }
  function correctionForm(d){
    if(!canCorrect(d))return '';
    return uiLocale.html`<details><summary>${uiLocale.label(d.status==='RETURNED'?'تعديل المستند وإعادة إرساله للمركز':'استكمال المرفق')}</summary>
      <form class="hl-marine-form" data-correct-doc="${esc(d.id)}" data-revision="${esc(d.reviewRevision)}">
      <label>الرقم المرجعي<input name="referenceNumber" maxlength="120" value="${esc(d.referenceNumber)}"></label>
      <label>تاريخ الانتهاء<input type="date" name="expiresAt" value="${esc((d.expiresAt||'').slice(0,10))}"></label>
      <label>الملف البديل<input type="file" name="file" accept="application/pdf,image/jpeg,image/png" ${d.hasFile?'':'required'}></label>
      <button type="submit">رفع وإرسال للمراجعة</button></form></details>`;
  }
  const slotLabels = {complete:'مكتمل',pending:'تحت الإجراء',expired:'منتهي',missing:'لم يُرفع',incomplete:'المرفق ناقص',returned:'مُعاد للتعديل',rejected:'مرفوض',hold:'معلق',unknown:'تحتاج مراجعة'};
  function documentState(doc, now) {
    if (!doc) return 'missing';
    if (doc.expiresAt && Date.parse(doc.expiresAt) <= now) return 'expired';
    if (doc.status === 'RETURNED') return 'returned';
    if (doc.status === 'REJECTED') return 'rejected';
    if (!doc.hasFile) return 'incomplete';
    if (doc.status === 'ON_HOLD') return 'hold';
    if (doc.status === 'VERIFIED' && (!doc.expiresAt || Number.isFinite(Date.parse(doc.expiresAt)))) return 'complete';
    if (['PENDING', 'OPERATIONS_PENDING', 'PLATFORM_PENDING'].includes(doc.status)) return 'pending';
    return 'unknown';
  }

  function documentRecord(doc, assetId, now) {
    const status = documentState(doc, now);
    return uiLocale.html`<div class="hl-marine-record">
      <p>${esc(doc.referenceNumber || uiLocale.t('بدون مرجع'))} · ${esc(fmtDate(doc.expiresAt))}${doc.originalName ? ' · '+esc(doc.originalName) : ''}</p>
      <p>${uiLocale.label(statusNames[doc.status] || doc.status)}${status === 'expired' || status === 'incomplete' ? ' · '+uiLocale.label(slotLabels[status]) : ''}</p>
      ${doc.reviewNote ? uiLocale.html`<p>${esc(doc.reviewNote)}</p>` : ''}
      ${doc.hasFile ? uiLocale.html`<button type="button" data-marine-doc-access="${esc(doc.id)}" data-marine-asset-id="${esc(assetId)}">عرض الملف</button>` : ''}
      ${correctionForm(doc)}
    </div>`;
  }

  function uploadForm(type, hasRecords) {
    return uiLocale.html`<details class="hl-marine-upload"><summary>${uiLocale.label(hasRecords ? 'رفع نسخة جديدة' : 'رفع الوثيقة')}</summary>
      <form class="hl-marine-form" data-marine-doc-form>
        <input type="hidden" name="documentType" value="${esc(type)}">
        <label>الرقم المرجعي<input name="referenceNumber" maxlength="120"></label>
        <label>تاريخ الانتهاء<input name="expiresAt" type="date"></label>
        <label>ملف الوثيقة (PDF/JPG/PNG حتى 10 ميجابايت)<input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required></label>
        <button type="submit">رفع وإرسال للمراجعة</button>
      </form></details>`;
  }

  function documentSlot(type, asset, now) {
    const records = (asset.documents || []).filter(doc => doc.documentType === type);
    // The API returns newest updates first. A valid approval still covers the slot while a renewal is reviewed.
    const valid = records.find(doc => documentState(doc, now) === 'complete');
    const status = documentState(valid || records[0], now);
    return uiLocale.html`<section class="hl-marine-slot" data-document-slot="${esc(type)}">
      <div class="hl-marine-row"><h5>${uiLocale.label(docName(type))}</h5>
        <span class="hl-marine-badge" data-document-state="${status}">${uiLocale.label(slotLabels[status])}</span></div>
      ${records.map(doc => documentRecord(doc, asset.id, now)).join('')}
      ${records.some(canCorrect) ? '' : uploadForm(type, records.length > 0)}
    </section>`;
  }

  const crewDocNames={CREW_LICENSE:'رخصة عضو الطاقم',QUALIFICATION:'مؤهلات عضو الطاقم',CONTRACT:'عقد عضو الطاقم'};
  function crewDocumentSlot(asset,member,type){
    const docs=(member.documents||[]).filter(doc=>doc.documentType===type);
    return uiLocale.html`<section class="hl-marine-slot" data-crew-doc-slot="${esc(type)}">
      <h5>${uiLocale.label(crewDocNames[type])}</h5>
      ${docs.map(doc=>uiLocale.html`<div class="hl-marine-record">
        <p>${esc(doc.originalName||'PDF')} · ${esc(doc.status)} · ${esc(doc.referenceNumber||'')}</p>
        ${doc.hasFile?uiLocale.html`<button type="button" data-crew-document-access="${esc(doc.id)}" data-crew-member="${esc(member.id)}" data-crew-asset="${esc(asset.id)}">${uiLocale.label('عرض المستند')}</button>`:''}
      </div>`).join('')}
      ${['DRAFT','RETURNED'].includes(member.status)?uiLocale.html`<details><summary>${uiLocale.label('رفع ملف الطاقم')}</summary>
        <form class="hl-marine-form" data-crew-doc-upload data-crew-member="${esc(member.id)}">
          <input name="documentType" type="hidden" value="${esc(type)}">
          <label>${uiLocale.label('الرقم المرجعي')}<input name="referenceNumber" maxlength="120"></label>
          <label>${uiLocale.label('تاريخ الانتهاء')}<input name="expiresAt" type="date"></label>
          <label>${uiLocale.label('مستند PDF للطاقم')}<input name="file" type="file" accept="application/pdf,.pdf" required></label>
          <button type="submit">${uiLocale.label('رفع ملف الطاقم')}</button>
        </form></details>`:''}
    </section>`;
  }
  function crewMemberCard(asset,member){
    return uiLocale.html`<article class="hl-marine-asset" data-crew-member-card="${esc(member.id)}">
      <strong>${esc(member.memberName||member.memberEmail||member.id)} · ${esc(member.duty)} · ${esc(member.status)}</strong><p class="hl-marine-note">${esc(member.memberEmail||'')}${member.memberPhone?' · '+esc(member.memberPhone):''}</p>
      <p class="hl-marine-note">${uiLocale.label('بانتظار استكمال المستندات والمراجعة')}</p>
      ${asset.status!=='RETIRED'&&['DRAFT','RETURNED'].includes(member.status)?uiLocale.html`<div class="hl-marine-actions">
        <form class="hl-marine-form" data-crew-correct data-crew-member="${esc(member.id)}" data-crew-revision="${esc(member.revision)}">
          <label>${uiLocale.label('تعديل مهمة عضو الطاقم')}<select name="duty">
            ${[['CAPTAIN','الربان'],['CREW','فرد طاقم'],['ENGINEER','المهندس'],['GUIDE','المرشد']].map(([key,label])=>uiLocale.html`<option value="${key}" ${member.duty===key?'selected':''}>${uiLocale.label(label)}</option>`).join('')}
          </select></label><button type="submit">${uiLocale.label('حفظ التعديل')}</button>
        </form>
        <form data-crew-remove data-crew-member="${esc(member.id)}" data-crew-revision="${esc(member.revision)}">
          <button type="submit">${uiLocale.label('إزالة عضو الطاقم')}</button>
        </form></div>`:''}
      <div class="hl-marine-slots">${Object.keys(crewDocNames).map(type=>crewDocumentSlot(asset,member,type)).join('')}</div>
      ${['DRAFT','RETURNED'].includes(member.status)&&asset.status!=='RETIRED'?uiLocale.html`<form class="hl-marine-form" data-crew-submit data-crew-member="${esc(member.id)}" data-crew-revision="${esc(member.revision)}">
        <p class="hl-marine-note">${uiLocale.label('يلزم رفع الرخصة والمؤهلات والعقد قبل الإرسال')}</p>
        <button type="submit" ${Object.keys(crewDocNames).every(kind=>{const latest=(member.documents||[]).filter(doc=>doc.documentType===kind).sort((a,b)=>Date.parse(b.createdAt||0)-Date.parse(a.createdAt||0)||String(b.id).localeCompare(String(a.id)))[0];return latest?.status==='PENDING'&&latest.hasFile&&(!latest.expiresAt||Date.parse(latest.expiresAt)>Date.now())})?'':'disabled'}>
          ${uiLocale.label('إرسال الطاقم للمراجعة')}</button>
      </form>`:''}
    </article>`;
  }
  function crewPanel(asset){
    const membership=state.memberships.find(m=>m.organization.id===asset.organizationId);
    if(membership?.organization.kind!=='MARINE_OPERATOR'||membership.role!=='OWNER')return '';
    const crew=state.crew[asset.id]||[];
    return uiLocale.html`<section class="hl-marine-card" data-boat-crew="${esc(asset.id)}">
      <h4>${uiLocale.label('طاقم القارب')}</h4>
      <p class="hl-marine-note">${uiLocale.label('مسودّة فقط — ليست تصريح تشغيل أو اعتماد طاقم')}</p>
      ${crew.length?crew.map(member=>crewMemberCard(asset,member)).join(''):
        uiLocale.html`<p class="hl-marine-note">${uiLocale.label('لا يوجد أفراد طاقم مسجلون لهذا القارب')}</p>`}
      <p class="hl-marine-note">${uiLocale.label('يلزم ربط حساب العضو بالجهة البحرية أولًا')}</p>
      ${asset.status==='RETIRED'||asset.status==='OUT_OF_SERVICE'?'':uiLocale.html`<form class="hl-marine-form" data-crew-register>
        <label>${uiLocale.label('البريد الإلكتروني لحساب العضو')}<input type="email" name="email" maxlength="254" required autocomplete="off"></label>
        <label>${uiLocale.label('المهمة على القارب')}<select name="duty">
          <option value="CAPTAIN">${uiLocale.label('الربان')}</option>
          <option value="CREW">${uiLocale.label('فرد طاقم')}</option>
          <option value="ENGINEER">${uiLocale.label('المهندس')}</option>
          <option value="GUIDE">${uiLocale.label('المرشد')}</option>
        </select></label>
        <button type="submit">${uiLocale.label('إضافة عضو طاقم')}</button>
      </form>`}
    </section>`;
  }
  function renderAsset(asset) {
    const now = Date.now();
    return uiLocale.html`<article class="hl-marine-asset" data-marine-asset="${esc(asset.id)}">
      <div class="hl-marine-row"><div><strong>${esc(asset.name)}</strong><small> · ${esc(asset.assetType)} · ${esc(asset.registrationNumber || uiLocale.t('بدون رقم'))}</small></div>
        <span class="hl-marine-state">${esc(asset.status)}</span></div>
      <p class="hl-marine-note" data-marine-hull>${uiLocale.label('رقم الهيكل: {0}', [asset.hullNumber || uiLocale.t('غير مسجل')])}</p>
      <button type="button" data-asset-passport-kind="MARINE" data-asset-passport-id="${esc(asset.id)}">${uiLocale.label("جواز الأصل")}</button>
      ${centerPicker(asset)}
      ${crewPanel(asset)}
      <div class="hl-marine-slots">${Object.keys(documentNames).map(type => documentSlot(type, asset, now)).join('')}</div>
    </article>`;
  }

  function renderBoat(){const orgOptions=state.memberships.map(m=>uiLocale.html`<option value="${esc(m.organization.id)}">${esc(m.organization.displayName)}</option>`).join('');uiLocale.setHTML(content, uiLocale.html`<div class="hl-marine-grid"><form class="hl-marine-card hl-marine-form" data-marine-asset-form><h4>إضافة قارب / أصل بحري</h4><label>الجهة<select name="organizationId" required>${orgOptions}</select></label><label>الاسم<input name="name" required maxlength="120"></label><label>النوع<select name="assetType"><option>DIVE_BOAT</option><option>YACHT</option><option>RIB</option><option>SUPPORT_VESSEL</option><option>OTHER</option></select></label><label>رقم التسجيل<input name="registrationNumber" maxlength="80"></label><label>رقم الهيكل<input name="hullNumber" maxlength="80" autocapitalize="characters" spellcheck="false"></label><label>سعة الركاب<input name="passengerCapacity" type="number" min="1"></label><button class="primary" type="submit" ${orgOptions?'':'disabled'}>حفظ الأصل البحري</button></form><section class="hl-marine-card"><h4>الأصول والوثائق</h4><div data-marine-assets>${state.assets.length?state.assets.map(renderAsset).join(''):uiLocale.html`<p class="hl-marine-note">لا توجد أصول بحرية مرتبطة بعضويتك بعد.</p>`}</div></section></div>`)}
  let generation=0;
  function centerCrewReviewPanel(){
    return uiLocale.html`<section class="hl-marine-card" data-center-crew-review><h4>${uiLocale.label('مراجعة طاقم القوارب')}</h4>
      ${state.pendingCrew.length?state.pendingCrew.map(member=>uiLocale.html`<article class="hl-marine-asset" data-center-crew-member="${esc(member.id)}">
        <strong>${esc(member.memberName)} · ${esc(member.duty)} · ${esc(member.boatName)}</strong>
        ${member.documents.map(doc=>uiLocale.html`<div class="hl-marine-doc">
          ${esc(crewDocNames[doc.documentType]||doc.documentType)} · ${esc(doc.originalName||'')}
          ${doc.hasFile?uiLocale.html`<button type="button" data-center-crew-doc-access="${esc(doc.id)}" data-center-crew-member="${esc(member.id)}">${uiLocale.label('عرض المستند')}</button>`:''}
        </div>`).join('')}
        <label>${uiLocale.label('سبب مراجعة الطاقم')}<textarea data-center-crew-note maxlength="1000" required></textarea></label>
        <div class="hl-marine-actions">
          <button type="button" data-center-crew-action="FORWARD">${uiLocale.label('الموافقة الأولية والإحالة')}</button>
          <button type="button" data-center-crew-action="RETURN">${uiLocale.label('إعادة الطاقم للتصحيح')}</button>
        </div>
      </article>`).join(''):uiLocale.html`<p class="hl-marine-note">${uiLocale.label('لا توجد وثائق بحرية بانتظار المراجعة.')}</p>`}
    </section>`;
  }
  function crewStagePanel(role){
    const options=role==='operations'?[['RECOMMEND','إحالة للإدارة العليا'],['RETURN','إعادة الطاقم للمركز']]:
      [['APPROVE','اعتماد الطاقم إداريًا'],['RETURN','إعادة الطاقم للمركز'],['REJECT','رفض طلب الطاقم']];
    return uiLocale.html`<section class="hl-marine-card" data-stage-crew-review>
      <h4>${uiLocale.label(role==='operations'?'توصية العمليات البحرية للطاقم':'مراجعة الإدارة العليا للطاقم')}</h4>
      ${state.stageCrew.length?state.stageCrew.map(member=>uiLocale.html`<article class="hl-marine-asset" data-stage-crew-member="${esc(member.id)}">
        <strong>${esc(member.memberName)} · ${esc(member.duty)} · ${esc(member.boatName)}</strong>
        <p>${esc(member.status)}</p>
        <h5>${uiLocale.label('مستندات الطاقم')}</h5>
        ${member.documents.map(doc=>uiLocale.html`<div class="hl-marine-doc">
          ${esc(crewDocNames[doc.documentType]||doc.documentType)} · ${esc(doc.originalName||'')}
          ${doc.hasFile?uiLocale.html`<button type="button" data-stage-crew-doc-access="${esc(doc.id)}" data-stage-crew-member="${esc(member.id)}">${uiLocale.label('عرض المستند')}</button>`:''}
        </div>`).join('')}
        <label>${uiLocale.label('سبب مراجعة الطاقم')}<textarea data-stage-crew-note maxlength="1000" required></textarea></label>
        ${role==='admin'?uiLocale.html`<p class="hl-marine-note">${uiLocale.label('اعتماد الطاقم ينتظر تحقق المؤهلات بحسب المهمة')}</p>`:''}
        <div class="hl-marine-actions">${options.map(([value,label])=>uiLocale.html`<button type="button" data-stage-crew-action="${value}" ${value==='APPROVE'?'disabled':''}>${uiLocale.label(label)}</button>`).join('')}</div>
      </article>`).join(''):uiLocale.html`<p class="hl-marine-note">${uiLocale.label('لا توجد وثائق بحرية بانتظار المراجعة.')}</p>`}
    </section>`;
  }
  function reviewPanel(role){
    const choices={
      center:[['FORWARD','الموافقة والإرسال للعمليات البحرية'],['RETURNED','إعادة للتعديل']],
      operations:[['RECOMMEND','توصية بالقبول والإرسال للإدارة العليا'],['RETURNED','إعادة للتعديل']],
      admin:[['VERIFIED','اعتماد'],['RETURNED','إعادة للتعديل'],['ON_HOLD','تعليق'],['REJECTED','رفض']]
    }[role];
    const headings={center:'تدقيق مستندات القوارب التابعة للمركز',operations:'توصيات العمليات البحرية',admin:'مراجعة وثائق الأصول البحرية'};
    return uiLocale.html`<section class="hl-marine-card"><h4>${uiLocale.label(headings[role])}</h4>
      ${state.pending.length?state.pending.map(d=>uiLocale.html`<article class="hl-marine-asset" data-marine-doc="${esc(d.id)}">
        <strong>${esc(d.marineAsset.name)} · ${esc(d.marineAsset.registrationNumber)}</strong>
        <p class="hl-marine-note">${uiLocale.label('رقم الهيكل: {0}', [d.marineAsset.hullNumber || uiLocale.t('غير مسجل')])}</p>
        <p>${uiLocale.label(docName(d.documentType))} · ${esc(d.referenceNumber)} · ${esc(fmtDate(d.expiresAt))}</p>
        <p>${uiLocale.label(statusNames[d.status]||d.status)} ${esc(d.reviewNote)}</p>
        ${d.hasFile?uiLocale.html`<button type="button" data-marine-review-access="${esc(d.id)}">عرض الملف</button>`:''}
        <label>سبب القرار أو التعديل المطلوب<textarea data-review-note maxlength="1000"></textarea></label>
        <div class="hl-marine-actions">${choices.filter(([choice])=>choice!=='ON_HOLD'||d.status!=='ON_HOLD').map(([choice,label])=>uiLocale.html`<button type="button" data-marine-decision="${choice}" ${(!d.hasFile&&['VERIFIED','FORWARD','RECOMMEND'].includes(choice))||!/^[a-f0-9]{64}$/.test(d.reviewRevision||'')?'disabled':''}>${uiLocale.label(label)}</button>`).join('')}</div></article>`).join(''):uiLocale.html`<p>لا توجد وثائق بحرية بانتظار المراجعة.</p>`}</section>`;
  }
  async function refresh(){
    const view=++generation,role=state.role;
    const current=()=>view===generation&&role===state.role&&window.HydrolandAuth?.isAuthenticated?.();
    if(!current()){clearView();return}
    try{
      if(role==='boat'||role==='center'){
        const [memberships,assets,centers,pending,pendingCrew]=await Promise.all([request('/organizations/mine'),request('/marine-operations/assets/mine'),
          request('/marine-operations/review-centers'),role==='center'?request('/marine-operations/center/documents/pending'):[],
          role==='center'?request('/marine-operations/center/crew/pending'):[]]);
        if(!current())return;
        state.memberships=(Array.isArray(memberships)?memberships:[]).filter(x=>x.status==='ACTIVE'&&['DIVE_CENTER','MARINE_OPERATOR'].includes(x.organization?.kind));
        state.assets=assets;state.centers=centers;state.pending=pending;state.pendingCrew=pendingCrew;
        const ownerMarineIds=new Set(state.memberships.filter(x=>x.role==='OWNER'&&x.organization.kind==='MARINE_OPERATOR').map(x=>x.organization.id));
        const registered=await Promise.all(assets.filter(x=>ownerMarineIds.has(x.organizationId)).map(async x=>({id:x.id,rows:await request('/marine-operations/assets/'+encodeURIComponent(x.id)+'/crew')})));
        if(!current())return;
        state.crew=Object.fromEntries(registered.map(x=>[x.id,x.rows]));renderBoat();
        if(role==='center')uiLocale.insertHTML(content,'afterbegin',reviewPanel('center')+centerCrewReviewPanel());
      }else if(role==='admin'||role==='operations'){
        const [pending,stageCrew]=await Promise.all([request('/marine-operations/'+role+'/documents/pending'),
          request('/marine-operations/'+role+'/crew/pending')]);
        if(!current())return;
        state.pending=pending;state.stageCrew=stageCrew;
        uiLocale.setHTML(content,reviewPanel(role)+crewStagePanel(role));
        if(role==='admin') uiLocale.insertHTML(content,'beforeend',uiLocale.html`<form class="hl-marine-card hl-marine-form" data-marine-delegate>
          <h4>${uiLocale.label('تفويض مراجعة مستندات القوارب')}</h4>
          <label>${uiLocale.label('بريد موظف العمليات البحرية')}<input type="email" name="email" required maxlength="254"></label>
          <div><button type="submit" value="grant">${uiLocale.label('منح التفويض')}</button>
          <button type="submit" value="revoke">${uiLocale.label('سحب التفويض')}</button></div><p role="status"></p></form>`);

      }
    }catch(error){if(current())uiLocale.setText(content,error.message)}
  }
  function open(role){clearView();state.role=role;if(role==='operations')panel.setAttribute('data-operations-review','');panel.hidden=false;refresh();panel.scrollIntoView({behavior:residualScrollBehavior(),block:'start'})}
  panel.querySelector('[data-marine-refresh]').addEventListener('click',refresh);
  async function attachment(file){
    if(!(file instanceof File)||!file.size||file.size>10_000_000)throw new Error(uiLocale.t('اختر ملفًا صالحًا لا يتجاوز 10 ميجابايت'));
    if(!['application/pdf','image/jpeg','image/png'].includes(file.type))throw new Error(uiLocale.t('الملفات المدعومة PDF وJPG وPNG'));
    const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error(uiLocale.t('تعذر قراءة الملف')));reader.readAsDataURL(file)});
    return {originalName:file.name,mimeType:file.type,base64};
  }
  content.addEventListener('submit',async event=>{
    event.preventDefault();const form=event.target,view=generation,button=event.submitter||form.querySelector('button'),fields=new FormData(form);
    const asset=form.closest('[data-marine-asset]'),root=asset&&'/marine-operations/assets/'+encodeURIComponent(asset.dataset.marineAsset);
    button.disabled=true;
    try{
      if(form.matches('[data-crew-submit]')){
        if(!root)throw new Error('Missing boat context');
        await request(root+'/crew/'+encodeURIComponent(form.dataset.crewMember)+'/submit',{method:'POST',body:JSON.stringify({expectedRevision:Number(form.dataset.crewRevision)})});
      }else if(form.matches('[data-crew-correct]')){
        if(!root)throw new Error('Missing boat context');
        await request(root+'/crew/'+encodeURIComponent(form.dataset.crewMember),{method:'PATCH',
          body:JSON.stringify({duty:fields.get('duty'),expectedRevision:Number(form.dataset.crewRevision)})});
      }else if(form.matches('[data-crew-remove]')){
        if(!root)throw new Error('Missing boat context');
        if(!window.confirm(uiLocale.t('هل تريد إزالة عضو الطاقم المسودّة من القارب؟ ستبقى وثائقه وسجلاته محفوظة.')))return;
        await request(root+'/crew/'+encodeURIComponent(form.dataset.crewMember)+'/remove',{method:'POST',
          body:JSON.stringify({expectedRevision:Number(form.dataset.crewRevision)})});
      }else if(form.matches('[data-crew-doc-upload]')){
        if(!root)throw new Error('Missing boat context');
        const file=fields.get('file');
        if(!(file instanceof File)||file.type!=='application/pdf'||!file.name.toLowerCase().endsWith('.pdf'))throw new Error(uiLocale.t('اختر ملف PDF فقط'));
        const data={documentType:fields.get('documentType'),referenceNumber:fields.get('referenceNumber'),expiresAt:fields.get('expiresAt'),...await attachment(file)};
        if(view!==generation)return;
        await request(root+'/crew/'+encodeURIComponent(form.dataset.crewMember)+'/documents',{method:'POST',body:JSON.stringify(data)});
      }else if(form.matches('[data-crew-register]')){
        if(!root)throw new Error('Missing boat context');
        await request(root+'/crew',{method:'POST',body:JSON.stringify({email:String(fields.get('email')||'').trim(),duty:fields.get('duty')})});
      }else if(form.matches('[data-marine-delegate]')){
        const enabled=button.value==='grant';
        await request('/marine-operations/admin/recommendation-delegates',{method:'POST',body:JSON.stringify({email:fields.get('email'),enabled})});
        if(view===generation)uiLocale.setText(form.querySelector('[role="status"]'),enabled?'تم منح تفويض التوصية':'تم سحب تفويض التوصية');
        return;
      }
      else if(form.matches('[data-marine-asset-form]')){
        const data=Object.fromEntries(fields);if(data.passengerCapacity)data.passengerCapacity=Number(data.passengerCapacity);else delete data.passengerCapacity;
        await request('/marine-operations/assets',{method:'POST',body:JSON.stringify(data)});
        document.dispatchEvent(new CustomEvent('hydroland:marine-assets-changed'));
      }else if(form.matches('[data-center-binding]')){
        await request(root+'/review-center',{method:'POST',body:JSON.stringify({centerId:fields.get('centerId')})});
      }else{
        const correction=form.hasAttribute('data-correct-doc');
        const data={referenceNumber:String(fields.get('referenceNumber')||'').trim(),expiresAt:String(fields.get('expiresAt')||'')};
        if(correction)data.expectedRevision=form.dataset.revision;else data.documentType=fields.get('documentType');
        const file=fields.get('file');if(!correction||file?.size)Object.assign(data,await attachment(file));
        if(view!==generation)return;
        await request(root+'/documents'+(correction?'/'+encodeURIComponent(form.dataset.correctDoc):''),{method:correction?'PATCH':'POST',body:JSON.stringify(data)});
      }
      if(view===generation)await refresh();
    }catch(error){if(view===generation)alert(error.message)}finally{button.disabled=false}
  });
  content.addEventListener('click',async event=>{
    const button=event.target.closest('[data-marine-doc-access],[data-marine-review-access],[data-marine-decision],[data-crew-document-access],[data-center-crew-action],[data-center-crew-doc-access],[data-stage-crew-action],[data-stage-crew-doc-access]');if(!button)return;
    const view=generation,queue='/marine-operations/'+state.role+'/documents/';
    const card=button.closest('[data-marine-doc]');button.disabled=true;
    try{
      if(button.hasAttribute('data-stage-crew-action')){
        const card=button.closest('[data-stage-crew-member]'),member=state.stageCrew.find(x=>x.id===card?.dataset.stageCrewMember);
        if(!member)throw new Error('Crew review changed');
        const note=card.querySelector('[data-stage-crew-note]').value.trim();
        if(!note)throw new Error(uiLocale.t('سبب القرار مطلوب'));
        await request('/marine-operations/'+state.role+'/crew/'+encodeURIComponent(member.id)+'/decision',
          {method:'POST',body:JSON.stringify({outcome:button.dataset.stageCrewAction,expectedRevision:member.revision,note})});
        if(view===generation)await refresh();
      }else if(button.dataset.stageCrewDocAccess){
        const path='/marine-operations/'+state.role+'/crew/'+encodeURIComponent(button.dataset.stageCrewMember)+'/documents/'+
          encodeURIComponent(button.dataset.stageCrewDocAccess)+'/access';
        const access=await request(path);if(view===generation)window.open(access.url,'_blank','noopener,noreferrer');
      }else if(button.hasAttribute('data-center-crew-action')){
        const card=button.closest('[data-center-crew-member]'),member=state.pendingCrew.find(x=>x.id===card.dataset.centerCrewMember);
        if(!member)throw new Error('Crew review changed');
        const note=card.querySelector('[data-center-crew-note]').value.trim();
        if(!note)throw new Error(uiLocale.t('سبب القرار مطلوب'));
        await request('/marine-operations/center/crew/'+encodeURIComponent(member.id)+'/decision',{method:'POST',body:JSON.stringify({outcome:button.dataset.centerCrewAction,expectedRevision:member.revision,note})});
        if(view===generation)await refresh();
      }else if(button.dataset.centerCrewDocAccess){
        const path='/marine-operations/center/crew/'+encodeURIComponent(button.dataset.centerCrewMember)+'/documents/'+encodeURIComponent(button.dataset.centerCrewDocAccess)+'/access';
        const access=await request(path);if(view===generation)window.open(access.url,'_blank','noopener,noreferrer');
      }else if(button.dataset.crewDocumentAccess){
        const path='/marine-operations/assets/'+encodeURIComponent(button.dataset.crewAsset)+'/crew/'+encodeURIComponent(button.dataset.crewMember)+'/documents/'+encodeURIComponent(button.dataset.crewDocumentAccess)+'/access';
        const access=await request(path);if(view===generation)window.open(access.url,'_blank','noopener,noreferrer');
      }else if(button.dataset.marineDecision){
        const outcome=button.dataset.marineDecision,note=card.querySelector('[data-review-note]').value.trim();
        if(['RECOMMEND','REJECTED','ON_HOLD','RETURNED'].includes(outcome)&&!note)throw new Error(uiLocale.t('سبب القرار مطلوب'));
        const doc=state.pending.find(d=>d.id===card.dataset.marineDoc);
        await request(queue+encodeURIComponent(doc.id)+'/decision',{method:'POST',body:JSON.stringify({outcome,expectedRevision:doc.reviewRevision,...(note?{note}:{})})});
        if(view===generation)await refresh();
      }else{
        const path=button.dataset.marineReviewAccess?queue+encodeURIComponent(button.dataset.marineReviewAccess)+'/access':
          '/marine-operations/assets/'+encodeURIComponent(button.dataset.marineAssetId)+'/documents/'+encodeURIComponent(button.dataset.marineDocAccess)+'/access';
        const access=await request(path);if(view===generation)window.open(access.url,'_blank','noopener,noreferrer');
      }
    }catch(error){if(view===generation)alert(error.message)}finally{button.disabled=false}
  });
  const connect=root=>root.querySelectorAll?.('button').forEach(button=>{if((button.dataset.actionLabel||button.dataset.portalLabel||button.textContent||'').trim()!=='الوثائق والتراخيص'||button.dataset.hlMarineConnected)return;button.dataset.hlMarineConnected='1';button.disabled=false;button.removeAttribute('aria-disabled');button.title='';button.addEventListener('click',()=>open('boat'))});
  const observer=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)connect(node)})));observer.observe(document.body,{childList:true,subtree:true});
  function clearView(){generation++;panel.removeAttribute('data-operations-review');panel.hidden=true;state.assets=[];state.memberships=[];state.centers=[];state.pending=[];state.pendingCrew=[];state.stageCrew=[];state.crew={};content.replaceChildren()}
  document.addEventListener('hydroland:role-changed',event=>{state.role=event.detail?.role;clearView()});
  document.addEventListener('hydroland:session-cleared',clearView);
  document.addEventListener('hydroland:auth-changed',()=>{if(!window.HydrolandAuth?.isAuthenticated?.())clearView()});
  let capabilityVersion=0;
  const removeReviewerEntry=()=>{++capabilityVersion;document.querySelector('[data-open-marine-recommendations]')?.remove()};
  async function refreshReviewerEntry(){
    const version=++capabilityVersion, auth=window.HydrolandAuth;
    if(!auth?.isAuthenticated?.()){removeReviewerEntry();return}
    const session=auth.getSessionVersion?.();
    let allowed=false;
    try{allowed=(await request('/marine-operations/operations/capability')).canRecommend===true}catch{}
    if(version!==capabilityVersion||session!==auth.getSessionVersion?.())return;
    const existing=document.querySelector('[data-open-marine-recommendations]');
    if(!allowed){existing?.remove();return}
    const host=document.querySelector('#profile-dialog .profile-list');
    if(existing||!host)return;
    const entry=document.createElement('button');entry.type='button';entry.dataset.openMarineRecommendations='';
    uiLocale.setText(entry,'توصيات العمليات البحرية');host.append(entry);
    entry.addEventListener('click',()=>{
      document.getElementById('profile-dialog')?.close();open('operations');
      window.HydrolandWorkspaceUI?.show?.(panel);
    });
  }
  document.addEventListener('hydroland:session-cleared',removeReviewerEntry);
  document.addEventListener('hydroland:auth-changed',()=>{removeReviewerEntry();void refreshReviewerEntry()});
  document.addEventListener('hydroland:profile-data-ready',refreshReviewerEntry);
  if(window.HydrolandAuth?.isAuthenticated?.())void refreshReviewerEntry();
  const initial=window.HydrolandPortalAccess?.getCurrentRole?.();if(initial==='boat'||initial==='admin')open(initial);
  window.HydrolandMarineDocuments={open,refresh};
})();
