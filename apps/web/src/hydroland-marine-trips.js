(()=>{
  // Only authored interface text is localized. Account and business values stay opaque.
  const uiLocale = window.HydrolandI18n?.createScope("marine-trips", {
  "تحديث الحجوزات": "Refresh bookings",
  "مؤكد": "Confirmed",
  "بانتظار التأكيد": "Awaiting confirmation",
  "مقعد ·": "seats ·",
  "{0} ر.س للمقعد": "SAR {0} per seat",
  "الدفع": "Payment",
  "ملغى": "Cancelled",
  "جارٍ تحميل الحجوزات…": "Loading bookings…",
  "تعذر تحميل الحجوزات.": "Could not load bookings.",
  "استجابة الحجوزات غير مكتملة.": "The booking response is incomplete.",
  "عدد الحجوزات المطابقة:": "Matching bookings:",
  "{0}: {1} حجز / {2} مقعد": "{0}: {1} bookings / {2} seats",
  "مقعد": "seats",
  "تفاصيل الحجز": "Booking details",
  "عميل": "Customer",
  "السابق": "Previous",
  "صفحة": "Page",
  "من": "of",
  "التالي": "Next",
  "إغلاق التفاصيل": "Close details",
  "تعذر تحميل تفاصيل الحجز.": "Could not load booking details.",
  "المشاركون": "Participants",
  "غير محدد": "Not specified",
  "الرحلة:": "Trip:",
  "عنوان الرحلة": "Trip title",
  "اسم الموقع": "Location name",
  "خط العرض": "Latitude",
  "خط الطول": "Longitude",
  "عرض الحجوزات": "View bookings",
  "فتح الحجز": "Open bookings",
  "الحالة": "Status",
  "{0} ر.س": "SAR {0}",
  "تحديث": "Refresh",
  "إغلاق": "Close",
  "MARINE OPERATIONS · الوسائط البحرية": "MARINE OPERATIONS",
  "الرحلات البحرية": "Marine trips",
  "يمكنك حفظ مسودة الرحلة. يفتح مركز الغوص الحجز ويصدر الفاتورة باسمه.": "Save a trip draft. The dive center opens bookings and issues the invoice in its name.",
  "انتهت صلاحية الجلسة أو الدور.": "The session or role has expired.",
  "تغيرت الجلسة أثناء تنفيذ الطلب.": "The session changed while the request was running.",
  "السعر غير متاح": "Price unavailable",
  "مجانًا": "Free",
  "كل الحالات": "All statuses",
  "حجوزات": "Bookings",
  "البحث برقم الحجز أو العميل": "Search by booking number or customer",
  "تطبيق": "Apply",
  "لا توجد حجوزات بهذه الحالة.": "No bookings with this status.",
  "الحالة:": "Status:",
  "· المبلغ المطلوب:": "· Required amount:",
  "عرض فقط؛ الإلغاء أو الاسترداد المالي غير متاح من هذه الشاشة.": "View only. Cancellation and refunds are unavailable from this screen.",
  "لم تُسجّل بيانات للمشاركين.": "No participant details recorded.",
  "استيفاء الدفع مسجل": "Payment satisfaction recorded",
  "لم يكتمل شرط الدفع المسجل": "The recorded payment requirement is not satisfied",
  "ملاحظات التأكيد": "Confirmation notes",
  "الجهة البحرية": "Marine organization",
  "تاريخ ووقت البداية (بتوقيت جهازك)": "Start date and time (device timezone)",
  "تاريخ ووقت النهاية": "End date and time",
  "سعة الركاب": "Passenger capacity",
  "السعر للمقعد (هللات)": "Price per seat (halalas)",
  "الرحلات المرتبطة بعضوياتك": "Trips linked to your memberships",
  "تعديل مسودة رحلة": "Edit trip draft",
  "إنشاء مسودة رحلة": "Create trip draft",
  "حفظ التعديلات": "Save changes",
  "حفظ المسودة": "Save draft",
  "إلغاء التعديل": "Cancel edit",
  "جهة بحرية": "Marine organization",
  "الموقع غير مكتمل": "Location incomplete",
  "تعديل المسودة": "Edit draft",
  "لا توجد رحلات مسجلة ضمن جهاتك البحرية.": "No trips are recorded within your marine organizations.",
  "تفاصيل الحجز غير مكتملة أو غير متاحة للعرض.": "Booking details are incomplete or unavailable to view.",
  "لا توجد لديك عضوية نشطة بصلاحية تشغيل في جهة بحرية.": "You have no active membership with operational authority in a marine organization.",
  "تعذر تحميل الرحلات البحرية.": "Could not load marine trips.",
  "أدخل تاريخ ووقت بداية ونهاية صالحين.": "Enter valid start and end dates and times.",
  "تعذر حفظ مسودة الرحلة": "Could not save the trip draft",
  "تعذر نشر الرحلة": "Could not publish the trip"
}) || {t:value=>value,message(source,values=[]){return this.format(source,values)},messageHTML:value=>String(value??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])),setMessage:(node,value)=>(node.textContent=value??''),label(value,values=[]){return this.format(String(value??''),values).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))},format:(text,values=[])=>text.replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]??''):token),html:(parts,...values)=>parts.map((part,i)=>part+(i<values.length?String(values[i]??''):'')).join(''),bind:()=>{},setHTML:(node,value)=>(node.innerHTML=value),insertHTML:(node,position,value)=>node.insertAdjacentHTML(position,value),setText(node,text,values=[]){return node.textContent=this.format(text,values)},setAttribute(node,name,text,values=[]){node.setAttribute(name,this.format(text,values))},attribute(name,text,values=[]){if(!['aria-label','aria-description','placeholder','title','alt'].includes(name))throw new TypeError('Invalid display attribute');return name+'="'+this.format(text,values).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'"'}};

  // Preserve provenance of local errors; provider and user messages remain opaque.
  const localErrors=new WeakMap();
  const localError=(source,values=[])=>{const error=new Error(uiLocale.format(source,values));localErrors.set(error,{source,values});return error;};
  const localErrorMessage=(error,fallback='')=>{const known=localErrors.get(error);return known?uiLocale.message(known.source,known.values):error?.message||uiLocale.message(fallback);};
  const localErrorHTML=(error,fallback='')=>{const known=localErrors.get(error);return known?uiLocale.label(known.source,known.values):error?.message?String(error.message).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])):uiLocale.label(fallback);};
  const setLocalErrorText=(node,error,fallback='')=>{const known=localErrors.get(error);return known?uiLocale.setText(node,known.source,known.values):error?.message?(node.textContent=error.message):uiLocale.setText(node,fallback);};

  // Read live preference per action; missing media support must not animate.
  const residualScrollBehavior=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===false?'smooth':'instant';
 if(document.getElementById('hl-marine-trips'))return;
 const host=document.getElementById('role-console');if(!host)return;
 const panel=document.createElement('section');panel.id='hl-marine-trips';panel.hidden=true;uiLocale.setHTML(panel, uiLocale.html`<style>
 #hl-marine-trips{margin:1rem 0;padding:1rem;border:1px solid rgba(120,191,224,.18);border-radius:20px;background:rgba(3,25,39,.94);color:#eaf5fa}#hl-marine-trips[hidden]{display:none}.hl-mt-head,.hl-mt-row,.hl-mt-actions{display:flex;gap:.65rem;align-items:center;justify-content:space-between;flex-wrap:wrap}.hl-mt-grid{display:grid;grid-template-columns:minmax(270px,.8fr) minmax(320px,1.2fr);gap:1rem}.hl-mt-card{border:1px solid rgba(120,191,224,.14);border-radius:16px;padding:.85rem;background:rgba(255,255,255,.025)}.hl-mt-form{display:grid;gap:.55rem}.hl-mt-form label{display:grid;gap:.25rem;font-weight:700}.hl-mt-form input,.hl-mt-form select{width:100%;box-sizing:border-box;border:1px solid rgba(120,191,224,.2);border-radius:10px;background:#0b293c;color:#fff;padding:.6rem}.hl-mt-actions{justify-content:flex-start;margin-top:.6rem}#hl-marine-trips button{border:1px solid rgba(120,191,224,.22);border-radius:10px;background:#12364b;color:#fff;padding:.55rem .75rem;font-weight:800;cursor:pointer}#hl-marine-trips button.primary{border:0;background:linear-gradient(135deg,#f4d18c,#e5b45f);color:#102131}.hl-mt-trip{margin:.6rem 0;padding:.75rem;border:1px solid rgba(120,191,224,.13);border-radius:13px}.hl-mt-note{color:#9cb7c7}.hl-mt-state{font-size:.78rem;padding:.2rem .45rem;border-radius:999px;background:rgba(229,180,95,.14);color:#f3d496}.hl-mt-price{font-weight:800;color:#f3d496}@media(max-width:760px){.hl-mt-grid{grid-template-columns:1fr}}</style>
 <header class="hl-mt-head"><div><small>MARINE OPERATIONS · الوسائط البحرية</small><h3>الرحلات البحرية</h3><p class="hl-mt-note">يمكنك حفظ مسودة الرحلة. يفتح مركز الغوص الحجز ويصدر الفاتورة باسمه.</p></div><button type="button" data-mt-refresh>تحديث</button></header><div data-mt-content></div>`);
 host.insertAdjacentElement('afterend',panel);const content=panel.querySelector('[data-mt-content]');
 const state={items:[],organizations:[],editing:null,version:0,createRequestId:null,createPayload:null,pendingSave:null,bookingView:null,bookingDetailVersion:0,bookingListVersion:0};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const current=(version,session)=>panel.isConnected&&state.version===version&&window.HydrolandAuth?.isAuthenticated?.()&&window.HydrolandAuth?.getSessionVersion?.()===session&&window.HydrolandPortalAccess?.getCurrentRole?.()==='boat'&&window.HydrolandPortalAccess?.roleAllowed?.('boat');
 const authorize=async(version,session)=>{const access=window.HydrolandPortalAccess;if(!current(version,session)||typeof access?.authorizeRole!=='function')return false;return await access.authorizeRole('boat',{sessionVersion:session,isCurrent:()=>current(version,session)})&&current(version,session)};
 const request=async(path,options,version,session)=>{if(!await authorize(version,session))throw localError('انتهت صلاحية الجلسة أو الدور.');const response=await window.HydrolandAuth.authorizedFetch(path,options);const body=await response.json().catch(()=>null);if(!current(version,session))throw localError('تغيرت الجلسة أثناء تنفيذ الطلب.');if(!response.ok)throw new Error(body?.message||`HTTP ${response.status}`);return body};
 const fmtDate=value=>value?new Intl.DateTimeFormat('ar-SA',{timeZone:'Asia/Riyadh',dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'—';
 const priceText=item=>{const amount=item.price?.pricePerSeatMinor;if(!Number.isSafeInteger(amount))return uiLocale.message('السعر غير متاح');return amount===0?uiLocale.message('مجانًا'):uiLocale.message("{0} ر.س للمقعد", [(amount/100).toFixed(2)])};
 const localDate=value=>{const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';date.setMinutes(date.getMinutes()-date.getTimezoneOffset());return date.toISOString().slice(0,16)};
 const clearPrivateState=()=>{state.items=[];state.organizations=[];state.editing=null;state.createRequestId=null;state.createPayload=null;state.pendingSave=null;state.bookingView=null;state.bookingDetailVersion++;state.bookingListVersion++;content.replaceChildren()};
 function bookingPanel(trip){const view=state.bookingView;if(view?.tripId!==trip.id)return '';const statusLabel={ALL:'كل الحالات',PENDING:'بانتظار التأكيد',CONFIRMED:'مؤكد',CANCELLED:'ملغى'};const detail=view.detail;return uiLocale.html`<section class="hl-mt-card" data-mt-bookings-view aria-live="polite"><div class="hl-mt-row"><h4>حجوزات ${esc(trip.title)}</h4><button type="button" data-mt-bookings-close>إغلاق</button></div>${(view.error?uiLocale.html`<p role="alert">${uiLocale.messageHTML(view.error)}</p>`:'')}<form data-mt-booking-filter class="hl-mt-actions"><label>البحث برقم الحجز أو العميل<input type="search" name="q" maxlength="120" value="${esc(view.q||'')}"></label><label>الحالة <select name="status" data-mt-booking-status>${Object.entries(statusLabel).map(([value,label])=>uiLocale.html`<option value="${value}" ${view.status===value?'selected':''}>${uiLocale.messageHTML(uiLocale.message(label))}</option>`).join('')}</select></label><button type="submit">تطبيق</button><button type="button" data-mt-bookings-refresh>تحديث الحجوزات</button></form><p>عدد الحجوزات المطابقة: ${view.total??0}</p><p>${(view.counts||[]).map(row=>uiLocale.messageHTML(uiLocale.message("{0}: {1} حجز / {2} مقعد", [((value=>value?uiLocale.message(value):value)(statusLabel[row.status]) || row.status), row.count, row.seats]))).join(' · ')}</p>${(view.loading?uiLocale.html`<p role="status">جارٍ تحميل الحجوزات…</p>`:((view.items||[]).length?view.items.map(row=>uiLocale.html`<article class="hl-mt-trip" data-mt-booking="${esc(row.id)}"><div class="hl-mt-row"><strong>${(value=>value?esc(value):uiLocale.messageHTML(uiLocale.message('عميل')))(row.customerName)}</strong><span class="hl-mt-state">${uiLocale.messageHTML(((value=>value?uiLocale.message(value):value)(statusLabel[row.status]) || row.status))}</span></div><p>${row.seats} مقعد · ${esc(fmtDate(row.createdAt))}</p><button type="button" data-mt-booking-open="${esc(row.id)}">تفاصيل الحجز</button></article>`).join(''):uiLocale.html`<p class="hl-mt-note">لا توجد حجوزات بهذه الحالة.</p>`))}${(view.totalPages>1?uiLocale.html`<div class="hl-mt-actions"><button type="button" data-mt-booking-page="${view.page-1}" ${view.page<=1?'disabled':''}>السابق</button><span>صفحة ${view.page} من ${view.totalPages}</span><button type="button" data-mt-booking-page="${view.page+1}" ${view.page>=view.totalPages?'disabled':''}>التالي</button></div>`:'')}${(detail?uiLocale.html`<section class="hl-mt-trip" data-mt-booking-detail><div class="hl-mt-row"><h4>تفاصيل الحجز</h4><button type="button" data-mt-booking-detail-close>إغلاق التفاصيل</button></div><p>الحالة: ${uiLocale.messageHTML((value=>value?uiLocale.message(value):value)(statusLabel[detail.booking?.status]) || detail.booking?.status || '—')} · ${detail.booking?.seats??0} مقعد</p><p>الرحلة: ${esc(detail.booking?.trip?.title||trip.title)} · ${esc(fmtDate(detail.booking?.trip?.startsAt))}</p><h5>المشاركون</h5>${(detail.participants?.length?uiLocale.html`<ul>${detail.participants.map(row=>uiLocale.html`<li>${esc(row.fullName)} · ${esc(row.eligibilityStatus)}</li>`).join('')}</ul>`:uiLocale.html`<p>لم تُسجّل بيانات للمشاركين.</p>`)}<h5>الدفع</h5><p>${uiLocale.messageHTML((detail.paymentSatisfied?uiLocale.message('استيفاء الدفع مسجل'):uiLocale.message('لم يكتمل شرط الدفع المسجل')))} · المبلغ المطلوب: ${(detail.requiredAmountMinor===null?uiLocale.messageHTML(uiLocale.message('غير محدد')):uiLocale.label("{0} ر.س", [(detail.requiredAmountMinor/100).toFixed(2)]))}</p>${(detail.blockers?.length?uiLocale.html`<h5>ملاحظات التأكيد</h5><ul>${detail.blockers.map(item=>uiLocale.html`<li>${esc(item)}</li>`).join('')}</ul>`:'')}${detail.booking?.status==='PENDING'&&state.organizations.some(org=>org.id===trip.organizationId&&org.role==='OWNER')&&detail.participants?.some(p=>/^مشارك \d+ - البيانات غير مكتملة$/.test(p.fullName)&&p.eligibilityStatus==='PENDING')?uiLocale.html`<form class="hl-mt-form" data-mt-passenger-add>
  <h5>إضافة راكب إلى مقعد محجوز</h5>
  <p class="hl-mt-note">الاسم يُسجل بانتظار موافقة الراكب وتحقق المركز من الأهلية. لا يتم إضافة مقعد أو تأكيد دفع.</p>
  <label>الاسم الكامل للراكب<input name="fullName" maxlength="160" minlength="3" required autocomplete="off"></label>
  <button type="submit">حفظ اسم الراكب بانتظار التحقق</button>
</form>`:''}<p class="hl-mt-note">بيانات الحجز للعرض؛ لا يُسمح هنا بتأكيد الحجز أو الإلغاء أو إجراء استرداد مالي.</p></section>`:'')}</section>`}
 function render(){const options=state.organizations.map(org=>uiLocale.html`<option value="${esc(org.id)}" ${state.editing?.organizationId===org.id?'selected':''}>${esc(org.displayName)}</option>`).join('');const item=state.editing;uiLocale.setHTML(content, uiLocale.html`<div class="hl-mt-grid"><form class="hl-mt-card hl-mt-form" data-mt-form><h4>${uiLocale.messageHTML((item?uiLocale.message('تعديل مسودة رحلة'):uiLocale.message('إنشاء مسودة رحلة')))}</h4><label>الجهة البحرية<select name="organizationId" required ${item?'disabled':''}>${options}</select></label><label>عنوان الرحلة<input name="title" maxlength="240" required value="${esc(item?.title||'')}"></label><label>تاريخ ووقت البداية (بتوقيت جهازك)<input name="startsAt" type="datetime-local" required value="${esc(item?localDate(item.startsAt):'')}"></label><label>تاريخ ووقت النهاية<input name="endsAt" type="datetime-local" required value="${esc(item?localDate(item.endsAt):'')}"></label><label>سعة الركاب<input name="capacity" type="number" min="1" step="1" required value="${esc(item?.capacity||'')}"></label><label>السعر للمقعد (هللات)<input name="pricePerSeatMinor" type="number" min="0" step="1" required value="${esc(item?.price?.pricePerSeatMinor??'')}"></label><label>اسم الموقع<input name="locationName" maxlength="240" required value="${esc(item?.location?.locationName||'')}"></label><label>خط العرض<input name="latitude" type="number" min="-90" max="90" step="any" required value="${esc(item?.location?.latitude??'')}"></label><label>خط الطول<input name="longitude" type="number" min="-180" max="180" step="any" required value="${esc(item?.location?.longitude??'')}"></label><div class="hl-mt-actions"><button class="primary" type="submit" ${state.organizations.length?'':'disabled'}>${uiLocale.messageHTML((item?uiLocale.message('حفظ التعديلات'):uiLocale.message('حفظ المسودة')))}</button>${(item?uiLocale.html`<button type="button" data-mt-cancel>إلغاء التعديل</button>`:'')}</div></form><section class="hl-mt-card"><h4>الرحلات المرتبطة بعضوياتك</h4><div>${(state.items.length?state.items.map(trip=>uiLocale.html`<article class="hl-mt-trip" data-mt-trip="${esc(trip.id)}"><div class="hl-mt-row"><strong>${esc(trip.title)}</strong><span class="hl-mt-state">${esc(trip.status)}</span></div><p>${(value=>value?esc(value):uiLocale.messageHTML(uiLocale.message('جهة بحرية')))(trip.organization?.displayName||state.organizations.find(org=>org.id===trip.organizationId)?.displayName)} · ${esc(fmtDate(trip.startsAt))}</p><p>${(value=>value?esc(value):uiLocale.messageHTML(uiLocale.message('الموقع غير مكتمل')))(trip.location?.locationName)} · <span class="hl-mt-price">${uiLocale.messageHTML(priceText(trip))}</span></p>${(trip.status==='DRAFT'?uiLocale.html`<div class="hl-mt-actions"><button type="button" data-mt-edit>تعديل المسودة</button></div>`:'')}${(trip.status!=='DRAFT'?uiLocale.html`<div class="hl-mt-actions"><button type="button" data-mt-bookings>عرض الحجوزات</button></div>${bookingPanel(trip)}`:'')}</article>`).join(''):uiLocale.html`<p class="hl-mt-note">لا توجد رحلات مسجلة ضمن جهاتك البحرية.</p>`)}</div></section></div>`)}
 async function openBookings(trip,page=1,status='ALL',q='') {const listVersion=++state.bookingListVersion;state.bookingDetailVersion++;const version=state.version,session=window.HydrolandAuth?.getSessionVersion?.();state.bookingView={tripId:trip.id,page,status,q,loading:true,items:[],counts:[]};render();try{const query=new URLSearchParams({page:String(page),pageSize:'20',status,q});const data=await request(`/marine-operations/trips/${encodeURIComponent(trip.id)}/bookings?${query}`,{},version,session);if(!current(version,session)||state.bookingView?.tripId!==trip.id||state.bookingListVersion!==listVersion)return;if(!data||!Array.isArray(data.items)||!Array.isArray(data.counts)||!Number.isSafeInteger(data.total)||!Number.isSafeInteger(data.page)||!Number.isSafeInteger(data.totalPages))throw localError('استجابة الحجوزات غير مكتملة.');state.bookingView={...state.bookingView,...data,loading:false};render()}catch(error){if(current(version,session)&&state.bookingView?.tripId===trip.id&&state.bookingListVersion===listVersion){state.bookingView={...state.bookingView,loading:false,error:localErrorMessage(error instanceof Error?error:undefined,'تعذر تحميل الحجوزات.')};render()}}}
 async function openBookingDetail(trip,bookingId){const detailVersion=++state.bookingDetailVersion,version=state.version,session=window.HydrolandAuth?.getSessionVersion?.();if(!state.bookingView||state.bookingView.tripId!==trip.id)return;state.bookingView={...state.bookingView,detail:null,loadingDetail:true};render();try{const data=await request(`/marine-operations/trips/${encodeURIComponent(trip.id)}/bookings/${encodeURIComponent(bookingId)}`,{},version,session);if(!current(version,session)||state.bookingView?.tripId!==trip.id||state.bookingDetailVersion!==detailVersion)return;if(data?.booking?.id!==bookingId||!Array.isArray(data.participants)||!Array.isArray(data.blockers)||'actions'in data||'stateToken'in data)throw localError('تفاصيل الحجز غير مكتملة أو غير متاحة للعرض.');state.bookingView={...state.bookingView,detail:data,loadingDetail:false};render()}catch(error){if(current(version,session)&&state.bookingView?.tripId===trip.id&&state.bookingDetailVersion===detailVersion){state.bookingView={...state.bookingView,loadingDetail:false,error:localErrorMessage(error instanceof Error?error:undefined,'تعذر تحميل تفاصيل الحجز.')};render()}}}
 async function refresh(){const version=++state.version,session=window.HydrolandAuth?.getSessionVersion?.();if(!window.HydrolandAuth?.isAuthenticated?.()||window.HydrolandPortalAccess?.getCurrentRole?.()!=='boat'){panel.hidden=true;return}panel.hidden=false;content.setAttribute('aria-busy','true');try{const memberships=await request('/organizations/mine',{},version,session);state.organizations=(Array.isArray(memberships)?memberships:[]).filter(row=>row.status==='ACTIVE'&&row.organization?.status==='ACTIVE'&&row.organization?.kind==='MARINE_OPERATOR'&&['OWNER','ADMIN','OPERATOR','STAFF'].includes(row.role)).map(row=>({id:row.organization.id,displayName:row.organization.displayName,role:row.role}));const items=await request('/marine-operations/trips/mine',{},version,session);if(!current(version,session))return;state.items=Array.isArray(items)?items:[];render();if(!state.organizations.length)uiLocale.insertHTML(content, 'afterbegin', uiLocale.html`<p class="hl-mt-note" role="status">لا توجد لديك عضوية نشطة بصلاحية تشغيل في جهة بحرية.</p>`)}catch(error){if(current(version,session))uiLocale.setHTML(content, uiLocale.html`<p class="hl-mt-note" role="alert">${localErrorHTML((error instanceof Error?error:undefined), 'تعذر تحميل الرحلات البحرية.')}</p>`)}finally{if(current(version,session))content.removeAttribute('aria-busy')}}
 function open(){const auth=window.HydrolandAuth,access=window.HydrolandPortalAccess;if(!auth?.isAuthenticated?.()||access?.getCurrentRole?.()!=='boat'||!access?.roleAllowed?.('boat'))return;panel.hidden=false;window.HydrolandWorkspaceUI?.show?.(panel);void refresh();panel.scrollIntoView({behavior: residualScrollBehavior(),block:'start'})}
 panel.querySelector('[data-mt-refresh]').addEventListener('click',refresh);
 content.addEventListener('submit',async event=>{
  if(event.target.matches('[data-mt-passenger-add]')){
    event.preventDefault();
    const form=event.target,view=state.bookingView,trip=state.items.find(row=>row.id===view?.tripId),detail=view?.detail;
    if(!trip||!detail||detail.booking?.status!=='PENDING')return;
    const version=state.version,session=window.HydrolandAuth?.getSessionVersion?.(),button=form.querySelector('button[type="submit"]');
    button.disabled=true;
    try{
      const fullName=String(new FormData(form).get('fullName')||'').trim();
      await request('/marine-operations/trips/'+encodeURIComponent(trip.id)+'/bookings/'+encodeURIComponent(detail.booking.id)+'/passengers',
        {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fullName,expectedBookingUpdatedAt:detail.booking.updatedAt})},version,session);
      if(current(version,session))await openBookingDetail(trip,detail.booking.id);
    }catch(error){if(current(version,session))alert(error instanceof Error?error.message:uiLocale.t('تعذر تسجيل اسم الراكب'))}
    finally{if(button.isConnected)button.disabled=false}
    return;
  }
  if(event.target.matches('[data-mt-booking-filter]')){event.preventDefault();const form=new FormData(event.target),trip=state.items.find(row=>row.id===state.bookingView?.tripId);if(trip)void openBookings(trip,1,String(form.get('status')||'ALL'),String(form.get('q')||'').trim());return}
  if(!event.target.matches('[data-mt-form]'))return;
  event.preventDefault();if(state.pendingSave)return;
  const form=event.target,version=state.version,session=window.HydrolandAuth?.getSessionVersion?.(),raw=Object.fromEntries(new FormData(form).entries()),editing=state.editing,organizationId=editing?.organizationId||raw.organizationId;
  const pending=Symbol('marine-save');state.pendingSave=pending;
  const button=form.querySelector('button[type="submit"]');button.disabled=true;
  try{
   const startsAt=new Date(raw.startsAt),endsAt=new Date(raw.endsAt);
   if(!Number.isFinite(startsAt.getTime())||!Number.isFinite(endsAt.getTime()))throw localError('أدخل تاريخ ووقت بداية ونهاية صالحين.');
   const body={organizationId,title:raw.title,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),capacity:Number(raw.capacity),pricePerSeatMinor:Number(raw.pricePerSeatMinor),locationName:raw.locationName,latitude:Number(raw.latitude),longitude:Number(raw.longitude)};
   if(editing)body.expectedUpdatedAt=editing.updatedAt;
   else{
    const payload=JSON.stringify(body);
    if(!state.createRequestId||state.createPayload!==payload){state.createRequestId=crypto.randomUUID();state.createPayload=payload}
    body.requestId=state.createRequestId;
   }
   await request(editing?`/marine-operations/trips/${encodeURIComponent(editing.id)}`:'/marine-operations/trips',{method:editing?'PATCH':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},version,session);
   state.editing=null;state.createRequestId=null;state.createPayload=null;
   document.dispatchEvent(new CustomEvent('hydroland:marine-trips-changed'));await refresh();
  }catch(error){if(current(version,session))alert(error instanceof Error?error.message:uiLocale.t('تعذر حفظ مسودة الرحلة'))}
  finally{if(state.pendingSave===pending){state.pendingSave=null;if(button.isConnected)button.disabled=false}}
 });
 content.addEventListener('click',async event=>{if(event.target.closest('[data-mt-cancel]')){state.editing=null;render();return}const tripNode=event.target.closest('[data-mt-trip]');if(!tripNode)return;const trip=state.items.find(row=>row.id===tripNode.dataset.mtTrip);if(!trip)return;if(event.target.closest('[data-mt-bookings]')){void openBookings(trip);return}if(event.target.closest('[data-mt-bookings-close]')){state.bookingDetailVersion++;state.bookingListVersion++;state.bookingView=null;render();return}if(event.target.closest('[data-mt-bookings-refresh]')){void openBookings(trip,state.bookingView?.page||1,state.bookingView?.status||'ALL',state.bookingView?.q||'');return}if(event.target.closest('[data-mt-booking-page]')){const page=Number(event.target.closest('[data-mt-booking-page]').dataset.mtBookingPage);if(Number.isSafeInteger(page)&&page>0)void openBookings(trip,page,state.bookingView?.status||'ALL',state.bookingView?.q||'');return}if(event.target.closest('[data-mt-booking-open]')){void openBookingDetail(trip,event.target.closest('[data-mt-booking-open]').dataset.mtBookingOpen);return}if(event.target.closest('[data-mt-booking-detail-close]')){state.bookingDetailVersion++;state.bookingView={...state.bookingView,detail:null};render();return}if(event.target.closest('[data-mt-edit]')){state.editing=trip;render();return}});
 document.addEventListener('hydroland:role-changed',event=>{if(event.detail?.role!=='boat'){state.version++;clearPrivateState();panel.hidden=true;panel.classList.remove('hl-workspace-selected')}});document.addEventListener('hydroland:auth-changed',()=>{state.version++;clearPrivateState();if(!window.HydrolandAuth?.isAuthenticated?.()){panel.hidden=true;panel.classList.remove('hl-workspace-selected')}else if(window.HydrolandPortalAccess?.getCurrentRole?.()==='boat')void refresh()});
 window.HydrolandMarineTrips={open,refresh};
})();
