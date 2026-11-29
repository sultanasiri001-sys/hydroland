(()=>{
  'use strict';
  const catalog={
    'إدارة أكاديمية التدريب':'Training Academy management','المجالات والمنظمات والمسارات':'Fields, agencies and pathways','المناهج والدروس':'Curricula and lessons','المكتبة الخاصة':'Private library','بنك الأسئلة والاختبارات':'Question bank and exams','المراجعة المستقلة':'Independent review','ربط المتدربين والنتائج':'Learner assignment and results','الفصول المباشرة':'Live classes','تحديث':'Refresh','إغلاق':'Close','اختر المركز':'Choose a center','اختر الدورة':'Choose a course','اختر المنهج':'Choose a curriculum','اختر':'Choose','المركز':'Center','الدورة':'Course','المنهج':'Curriculum','العنوان':'Title','الوصف':'Description','الرمز':'Code','النوع':'Type','العنصر الأب':'Parent entry','المجال':'Field','المنظمة التدريبية':'Training agency','المسار':'Pathway','المستوى':'Level','التخصص':'Specialty','لا يوجد':'None','إنشاء عنصر':'Create entry','حفظ إصدار جديد':'Save new version','إلغاء التعديل':'Cancel editing','تعديل':'Edit','إرسال للمراجعة':'Submit for review','نشر':'Publish','إيقاف':'Suspend','أرشفة':'Archive','سحب النشر':'Withdraw publication','السبب أو مرجع المراجعة':'Reason or review reference','راجعت هذا الإصدار وأؤكد الإجراء':'I reviewed this version and confirm the action','يتطلب النشر مراجعًا مستقلًا':'Publication requires an independent reviewer','مسودة':'Draft','بانتظار المراجعة':'Awaiting review','منشور':'Published','موقوف':'Suspended','مؤرشف':'Archived','مسحوب':'Withdrawn','إصدار سابق':'Previous version','الإصدار':'Version','لا توجد سجلات في هذا النطاق.':'There are no records in this scope.','تحميل البيانات…':'Loading data…','تم حفظ الإجراء.':'The action was saved.','تعذر تحميل بيانات الأكاديمية.':'Could not load academy data.','تعذر حفظ الإجراء.':'Could not save the action.','تغيرت البيانات. حدّث السجل وراجع الإصدار قبل المحاولة مجددًا.':'The data changed. Refresh and review the version before trying again.','الصلاحية غير متاحة.':'Access is unavailable.','تاريخ البدء':'Start date','تاريخ الانتهاء':'End date','السعة':'Capacity','الموقع':'Location','السعر بالوحدة الصغرى للعملة':'Price in currency minor units','إنشاء عرض الدورة الأصلي':'Create original course listing','إعداد عرض الدورة':'Set up course listing','مرجع حقوق المحتوى':'Content rights reference','صلاحية الحقوق حتى':'Rights valid until','عنوان المنهج':'Curriculum title','درس':'Lesson','عنوان الدرس':'Lesson title','نص الدرس':'Lesson text','ملف PDF خاص اختياري':'Optional private PDF','مادة من المكتبة':'Library material','إضافة درس':'Add lesson','حذف الدرس':'Remove lesson','لأعلى':'Move up','لأسفل':'Move down','حفظ مسودة المنهج':'Save curriculum draft','عرض المنهج':'Review curriculum','اختيار المنهج':'Select curriculum','نسخ إلى إصدار جديد':'Copy into new version','مرجع سلامة الملفات':'File safety review reference','راجعت المحتوى والحقوق لهذا الإصدار':'I reviewed the content and rights for this version','المراجعة والنشر لا يغيران الشهادات أو الحضور أو الدفتر المالي.':'Review and publication do not change certificates, attendance or the financial ledger.','اسم المادة':'Material title','رفع مادة خاصة':'Upload private material','اختر ملف PDF أو MP4 أو WebM':'Choose a PDF, MP4 or WebM file','تنزيل للمراجعة':'Download for review','حجم الملف يتجاوز الحد المسموح.':'The file exceeds the allowed size.','أكمل الحقول المطلوبة.':'Complete the required fields.','اختر ملفًا للمادة.':'Choose a material file.','إنشاء سؤال':'Create question','رمز السؤال في البنك':'Question bank key','نص السؤال':'Question prompt','اختيار واحد':'Single choice','صح أو خطأ':'True or false','صح':'True','خطأ':'False','الخيار':'Option','الإجابة الصحيحة':'Correct answer','شرح الإجابة':'Answer explanation','حفظ إصدار السؤال':'Save question version','إضافة خيار':'Add option','حذف خيار':'Remove option','إنشاء اختبار':'Create exam','رمز الاختبار':'Exam key','عنوان الاختبار':'Exam title','نسبة الاجتياز':'Passing percentage','عدد المحاولات':'Maximum attempts','مدة الاختبار بالدقائق':'Time limit in minutes','يتطلب إقرار قراءة الدروس':'Requires lesson reading acknowledgement','رموز التقييم العملي المطلوبة، رمز في كل سطر':'Required practical assessment codes, one per line','أسئلة الاختبار':'Exam questions','النقاط':'Points','حفظ مسودة الاختبار':'Save exam draft','لا توجد أسئلة منشورة متاحة لهذا المنهج.':'No published questions are available for this curriculum.','معاينة':'Preview','الأسئلة':'Questions','الاختبارات':'Exams','النتائج':'Results','إجمالي النقاط':'Total points','الحالة':'Status','المتدرب':'Learner','ربط المنهج':'Assign curriculum','اختر التسجيل':'Choose enrollment','لا يوجد متدرب نشط لهذا العرض.':'There is no active learner enrollment for this listing.','الربط الحالي ثابت ويحفظ تاريخ التعلم.':'The existing assignment is fixed and preserves learning history.','الحد الأدنى للعمر':'Minimum age','رموز الدورات السابقة، رمز في كل سطر':'Prerequisite course codes, one per line','المؤهلات المطلوبة، مؤهل في كل سطر':'Required credentials, one per line','متطلبات التقييم العملي، متطلب في كل سطر':'Practical requirements, one per line','تسجيل أهلية الدراسة لا يصدر اعتمادًا خارجيًا.':'Learning eligibility does not issue an external qualification.','إدارة المركز':'Center management','لوحة الإدارة العليا':'Platform administration','مرجع التسجيل':'Enrollment reference','الدرجة':'Score','اجتاز':'Passed','لم يجتز':'Not passed','وقت الإرسال':'Submitted at','لا توجد نتائج محفوظة.':'There are no saved results.','حالة Zoom':'Zoom status','غير متصل':'Not connected','إعداد موجود، لم يتحقق الاتصال':'Configured; connection not verified','الفصول تتبع جدول التدريب الحالي.':'Classes follow the existing training schedule.','اختر الجلسة':'Choose a session','المنطقة الزمنية':'Time zone','موضوع الفصل':'Class topic','حفظ خطة الفصل':'Save class plan','تجهيز الاجتماع':'Provision meeting','مطابقة الموعد':'Sync schedule','إلغاء الاجتماع':'Cancel meeting','دخول الفصل':'Join class','لا توجد جلسات افتراضية مخولة.':'No authorized virtual sessions are available.','لا توجد بيانات لهذا الاختيار.':'No data is available for this selection.','قد يكون الحفظ قد وصل؛ حدّث البيانات قبل إجراء جديد.':'The save may have reached the server; refresh before another action.','اختيار نسخة حالية':'Choose current version','المراجعة الخاصة':'Private review','قواعد الدورة':'Course requirements','التاريخ غير صالح.':'Invalid date.','المحتوى الخاص يُحمّل بعد التحقق من صلاحيتك الحالية.':'Private content loads after checking your current access.','نشر عرض الدورة':'Publish course listing','إيقاف عرض الدورة':'Stop course listing','عرض الدورة':'Course listing','السعر بالوحدة الصغرى للعملة':'Price in currency minor units','اختر منظمة تدريبية منشورة':'Choose a published training agency','اختر سؤالًا واحدًا على الأقل.':'Choose at least one question.','تعذر تنزيل المادة الخاصة.':'Could not download private material.','تعذر قراءة الملف.':'Could not read the file.','اختر دورة أولًا.':'Choose a course first.','اختر منهجًا أولًا.':'Choose a curriculum first.','اختر جلسة أولًا.':'Choose a session first.','اكتب رقمًا صحيحًا.':'Enter a whole number.','نشط':'Active','غير نشط':'Inactive','مفتوح':'Open','سجل الإصدارات والقرارات':'Version and decision history','المؤلف':'Author','المراجع':'Reviewer','التاريخ':'Date','القرار':'Decision','معرف المحتوى':'Content digest','حدود الصلاحية الحالية':'Current access scope','إدارة عامة ومراجعة مستقلة وفق الصلاحية الحالية؛ نشر المحتوى يتطلب شخصًا آخر.':'Platform management and independent review use current access; publishing content requires another person.','تأليف محتوى المراكز المرتبطة فقط؛ مراجعة النشر للإدارة المستقلة.':'Author content for linked centers only; publication is reviewed by independent administration.','تحميل مواد إضافية':'Load more materials','مطابقة اجتماع لدى Zoom':'Reconcile a Zoom meeting','معرف الاجتماع لدى Zoom':'Zoom meeting ID','مرجع تحقق الاجتماع لدى المزود':'Provider meeting verification reference','تحققت من الاجتماع المطابق لدى المزود':'I verified the matching provider meeting','مصدر المؤهل':'Credential issuer','اسم المؤهل':'Credential title','إضافة مؤهل مطلوب':'Add required credential','حذف المؤهل':'Remove credential','نسخ السؤال إلى إصدار جديد':'Copy question into new version','نسخ الاختبار إلى إصدار جديد':'Copy exam into new version','اختر أسئلة منشورة لإصدار الاختبار الجديد.':'Select published questions for the new exam version.','نعم':'Yes','لا':'No','المؤهلات المطلوبة':'Required credentials'
  };
  const locale=window.HydrolandI18n?.createScope('academy-admin',catalog);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const L=(source,values=[])=>locale?.label(source,values)??esc(source);
  const setHTML=(node,value)=>locale?locale.setHTML(node,value):(node.innerHTML=value);
  const setText=(node,source)=>locale?locale.setText(node,source):(node.textContent=source);
  const auth=()=>window.HydrolandAuth,access=()=>window.HydrolandPortalAccess,profile=()=>window.HydrolandProfileData?.profile;
  const base='/training/academy';
  const labels={DOMAIN:'المجال',AGENCY:'المنظمة التدريبية',TRACK:'المسار',LEVEL:'المستوى',SPECIALTY:'التخصص',COURSE:'الدورة',DRAFT:'مسودة',REVIEW:'بانتظار المراجعة',PUBLISHED:'منشور',SUSPENDED:'موقوف',ARCHIVED:'مؤرشف',REVOKED:'مسحوب',SUPERSEDED:'إصدار سابق',ACTIVE:'نشط',INACTIVE:'غير نشط'};
  const errorLabels={ACADEMY_FIELDS_REQUIRED:'أكمل الحقول المطلوبة.',ACADEMY_FILE_TOO_LARGE:'حجم الملف يتجاوز الحد المسموح.',ACADEMY_FILE_REQUIRED:'اختر ملفًا للمادة.',ACADEMY_INVALID_DATE:'التاريخ غير صالح.',ACADEMY_INVALID_NUMBER:'اكتب رقمًا صحيحًا.',ACADEMY_QUESTIONS_REQUIRED:'اختر سؤالًا واحدًا على الأقل.',ACADEMY_COURSE_REQUIRED:'اختر دورة أولًا.',ACADEMY_CURRICULUM_REQUIRED:'اختر منهجًا أولًا.',ACADEMY_SESSION_REQUIRED:'اختر جلسة أولًا.',ACADEMY_FILE_READ_FAILED:'تعذر قراءة الملف.',ACADEMY_PRIVATE_DOWNLOAD_FAILED:'تعذر تنزيل المادة الخاصة.',ACADEMY_INVALID_RESPONSE:'تعذر تحميل بيانات الأكاديمية.',ACADEMY_REQUEST_FAILED:'تعذر حفظ الإجراء.',ACADEMY_INVALID_JOIN_URL:'تعذر حفظ الإجراء.'};
  function reportError(error,fallback='تعذر حفظ الإجراء.'){const source=errorLabels[error?.message];if(source)notify(source,true);else if(/^ACADEMY_/.test(error?.message||''))notify(fallback,true);else notify(error?.message||fallback,true,true);}
  const tabs=[['catalog','المجالات والمنظمات والمسارات'],['curricula','المناهج والدروس'],['library','المكتبة الخاصة'],['exams','بنك الأسئلة والاختبارات'],['review','المراجعة المستقلة'],['enrollments','ربط المتدربين والنتائج'],['live','الفصول المباشرة']];
  const state={generation:0,load:0,role:null,tab:'catalog',busy:false,nodes:[],centers:[],offers:[],curricula:[],media:[],mediaNextCursor:null,questions:[],exams:[],review:{curricula:[],questions:[],exams:[]},enrollments:[],results:[],sessions:[],configuration:null,centerId:'',offerId:'',curriculumId:'',selectedVersion:null,history:null,editingNode:null,offerNode:null,nodeReason:'',lessons:[{}],questionOptions:4,selectedSession:null,liveClass:null,sessionId:'',visible:false};
  let panel=null,content=null,feedback=null;
  const urls=new Set();
  const eligible=()=>Boolean(state.visible&&auth()?.isAuthenticated?.()&&['admin','center'].includes(state.role)&&access()?.getCurrentRole?.()===state.role&&access()?.roleAllowed?.(state.role));
  const current=(generation,session)=>generation===state.generation&&session===auth()?.getSessionVersion?.()&&eligible();
  function clear(){state.generation++;state.load++;state.visible=false;state.busy=false;for(const url of urls)URL.revokeObjectURL(url);urls.clear();for(const key of ['nodes','centers','offers','curricula','media','questions','exams','enrollments','results','sessions'])state[key]=[];state.mediaNextCursor=null;state.review={curricula:[],questions:[],exams:[]};state.selectedVersion=null;state.history=null;state.editingNode=null;state.lessons=[{}];panel?.remove();panel=content=feedback=null;}
  async function authorized(generation,session){
    if(!current(generation,session))return false;
    const allowed=await access()?.authorizeRole?.(state.role,{sessionVersion:session,isCurrent:()=>current(generation,session)});
    if(!allowed||!current(generation,session)){if(generation===state.generation)clear();return false;}return true;
  }
  async function api(path,options={}){
    const generation=state.generation,session=auth()?.getSessionVersion?.(),loadToken=state.load;
    const requestCurrent=()=>current(generation,session)&&loadToken===state.load;
    if(!await authorized(generation,session))throw Error('ACADEMY_AUTH_REVOKED');
    if(!requestCurrent())throw Error('ACADEMY_STALE_RESPONSE');
    const {binary=false,external=false,...requestOptions}=options;
    const response=await auth().authorizedFetch(external?path:base+path,requestOptions);
    if(!requestCurrent())throw Error('ACADEMY_STALE_RESPONSE');
    if(response.status===401||response.status===403){clear();throw Error('ACADEMY_AUTH_REVOKED');}
    if(binary){if(!response.ok)throw Error('ACADEMY_PRIVATE_DOWNLOAD_FAILED');const blob=await response.blob();if(!requestCurrent())throw Error('ACADEMY_STALE_RESPONSE');return blob;}
    const body=await response.json().catch(()=>null);
    if(!requestCurrent())throw Error('ACADEMY_STALE_RESPONSE');
    if(!response.ok){const error=new Error(typeof body?.message==='string'?body.message:(Array.isArray(body?.message)?body.message.join(' · '):'ACADEMY_REQUEST_FAILED'));error.status=response.status;throw error;}
    if(body===null)throw Error('ACADEMY_INVALID_RESPONSE');return body;
  }
  const rows=(body,key)=>{const values=Array.isArray(body)?body:body?.[key];if(!Array.isArray(values))throw Error('ACADEMY_INVALID_RESPONSE');return values;};
  function notify(source,error=false,opaque=false){if(!feedback)return;if(opaque)feedback.textContent=String(source??'');else setText(feedback,source);feedback.setAttribute('role',error?'alert':'status');}
  function ensure(){
    if(panel?.isConnected)return;
    panel=document.createElement('section');panel.id='hl-academy-management';panel.className='hl-academy-management';panel.hidden=false;
    setHTML(panel,'<header class="hl-academy-heading"><div><small>'+L(state.role==='admin'?'لوحة الإدارة العليا':'إدارة المركز')+'</small><h2>'+L('إدارة أكاديمية التدريب')+'</h2></div><div><button type="button" data-academy-action="refresh">'+L('تحديث')+'</button><button type="button" data-academy-action="close">'+L('إغلاق')+'</button></div></header><aside><strong>'+L('حدود الصلاحية الحالية')+'</strong><p>'+L(state.role==='admin'?'إدارة عامة ومراجعة مستقلة وفق الصلاحية الحالية؛ نشر المحتوى يتطلب شخصًا آخر.':'تأليف محتوى المراكز المرتبطة فقط؛ مراجعة النشر للإدارة المستقلة.')+'</p></aside><nav class="hl-academy-tabs" '+(locale?.attribute('aria-label','إدارة أكاديمية التدريب')||'aria-label="Training Academy management"')+'></nav><p data-academy-feedback role="status"></p><div data-academy-management-content></div>');
    content=panel.querySelector('[data-academy-management-content]');feedback=panel.querySelector('[data-academy-feedback]');
    panel.addEventListener('click',event=>{const button=event.target.closest('button');if(button&&panel?.contains(button))void action(button);});
    panel.addEventListener('submit',event=>{const form=event.target.closest('[data-academy-form]');if(form){event.preventDefault();void submit(form,event.submitter);}});
    panel.addEventListener('change',event=>{const node=event.target;if(node.matches('[data-academy-center],[data-academy-offer],[data-academy-curriculum],[data-academy-session]'))void changeSelection(node);if(node.matches('[name="kind"]'))syncKind(node.form);if(node.matches('[name="questionType"]'))renderQuestionOptions(node.form);});
    document.getElementById('main')?.append(panel);
  }
  function nav(){
    const visibleTabs=tabs.filter(([id])=>state.role==='admin'||!['catalog','review'].includes(id));
    setHTML(panel.querySelector('.hl-academy-tabs'),visibleTabs.map(([id,label])=>'<button type="button" data-academy-tab="'+id+'" aria-pressed="'+String(state.tab===id)+'">'+L(label)+'</button>').join(''));
  }
  const options=(values,selected,label,first='اختر')=>'<option value="">'+L(first)+'</option>'+values.map(row=>'<option value="'+esc(row.id)+'"'+(row.id===selected?' selected':'')+'>'+esc(label(row))+'</option>').join('');
  function field(name,label,type='text',value='',extra=''){return '<label>'+L(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';}
  function textarea(name,label,value='',extra=''){return '<label>'+L(label)+'<textarea name="'+name+'" '+extra+'>'+esc(value)+'</textarea></label>';}
  function select(name,label,html,extra=''){return '<label>'+L(label)+'<select name="'+name+'" '+extra+'>'+html+'</select></label>';}
  const button=(action,label,id='',extra='')=>'<button type="button" data-academy-action="'+action+'"'+(id?' data-id="'+esc(id)+'"':'')+' '+extra+'>'+L(label)+'</button>';
  const status=value=>labels[value]?L(labels[value]):esc(value);
  const heading=row=>'<div class="hl-academy-record-heading"><strong>'+esc(row.title||row.question?.prompt||row.courseCode||row.id)+'</strong><span>'+status(row.state)+' · '+L('الإصدار')+' '+esc(row.version??row.revision??'—')+'</span></div>';
  function scopeSelectors({curriculum=false}={}){
    let html='<div class="hl-academy-scope">';
    html+=select('centerOrganizationId','المركز',options(state.centers,state.centerId,row=>row.displayName||row.id,'اختر المركز'),'data-academy-center');
    html+=select('offerId','الدورة',options(state.offers.filter(o=>!state.centerId||o.organizationId===state.centerId),state.offerId,row=>row.title||row.courseCode,'اختر الدورة'),'data-academy-offer');
    if(curriculum)html+=select('curriculumVersionId','المنهج',options(state.curricula,state.curriculumId,row=>(row.title||'')+' · '+row.version+' · '+(locale?.t(labels[row.state]||row.state)||row.state),'اختر المنهج'),'data-academy-curriculum');
    return html+'</div>';
  }
  function reviewForm(kind,row,actions){
    return '<form data-academy-form="decision" data-kind="'+kind+'" data-id="'+esc(row.id)+'" data-hash="'+esc(row.contentHash||row.hash||'')+'" data-revision="'+esc(row.revision??'')+'">'+textarea('reviewReference','السبب أو مرجع المراجعة','','required minlength="5" maxlength="1000"')+(kind==='curriculum'||kind==='media'?field('fileSafetyReference','مرجع سلامة الملفات','text','','maxlength="1000"'):'')+'<label class="hl-academy-check"><input type="checkbox" name="reviewed" required>'+L('راجعت هذا الإصدار وأؤكد الإجراء')+'</label><div class="hl-academy-actions">'+actions.map(([outcome,label])=>'<button type="submit" name="outcome" value="'+outcome+'">'+L(label)+'</button>').join('')+'</div></form>';
  }
  function credentialMarkup(value={}){return '<div data-academy-credential class="hl-academy-form-grid">'+field('credentialIssuer','مصدر المؤهل','text',value.issuer||'','maxlength="80"')+field('credentialTitle','اسم المؤهل','text',value.title||'','maxlength="200"')+button('credential-remove','حذف المؤهل')+'</div>';}
  function definitionFields(value={}){
    return '<details data-course-definition><summary>'+L('قواعد الدورة')+'</summary><div class="hl-academy-form-grid">'+field('minimumAge','الحد الأدنى للعمر','number',value.minimumAge??'','min="0" max="120"')+field('passingPercent','نسبة الاجتياز','number',value.passingPercent??'','min="1" max="100"')+field('maximumAttempts','عدد المحاولات','number',value.maximumAttempts??'','min="1" max="20"')+field('timeLimitMinutes','مدة الاختبار بالدقائق','number',value.timeLimitMinutes??'','min="1" max="240"')+textarea('prerequisiteCourseCodes','رموز الدورات السابقة، رمز في كل سطر',(value.prerequisiteCourseCodes||[]).join('\n'),'maxlength="6000"')+'<fieldset><legend>'+L('المؤهلات المطلوبة')+'</legend><div data-academy-credentials>'+(value.requiredCredentials?.length?value.requiredCredentials:[{}]).map(credentialMarkup).join('')+'</div>'+button('credential-add','إضافة مؤهل مطلوب')+(value.requiredCredentialTitles?.length?'<p>'+esc(value.requiredCredentialTitles.join(' · '))+'</p>':'')+'</fieldset>'+textarea('practicalRequirements','متطلبات التقييم العملي، متطلب في كل سطر',(value.practicalRequirements||[]).join('\n'),'maxlength="6000"')+'</div><p>'+L('تسجيل أهلية الدراسة لا يصدر اعتمادًا خارجيًا.')+'</p></details>';
  }
  const auditLabels={'academy.catalog_created':'إنشاء عنصر','academy.catalog_revision_created':'حفظ إصدار جديد','academy.catalog_submitted':'إرسال للمراجعة','academy.catalog_published':'نشر','academy.catalog_archived':'أرشفة','academy.catalog_suspended':'إيقاف'};
  function historyMarkup(){if(!state.history)return '';const data=state.history;return '<article data-academy-history="'+esc(data.id)+'"><h3>'+L('سجل الإصدارات والقرارات')+'</h3><div class="hl-academy-table-wrap"><table><thead><tr>'+['الإصدار','العنوان','الحالة','المؤلف','المراجع','التاريخ'].map(v=>'<th>'+L(v)+'</th>').join('')+'</tr></thead><tbody>'+data.revisions.map(r=>'<tr><td>'+esc(r.revision)+'</td><td>'+esc(r.title)+'</td><td>'+status(r.state)+'</td><td>'+esc(r.createdByAccountId)+'</td><td>'+esc(r.reviewedByAccountId||'—')+'</td><td>'+esc(r.createdAt)+'</td></tr>').join('')+'</tbody></table></div><ol>'+data.actions.map(a=>'<li>'+(auditLabels[a.action]?L(auditLabels[a.action]):L('القرار'))+' · '+esc(a.occurredAt)+' · '+esc(a.actorId)+(a.metadata?.reason?' · '+esc(a.metadata.reason):'')+'</li>').join('')+'</ol></article>';}
  function renderCatalog(){
    const edit=state.editingNode,kind=edit?.kind||'DOMAIN';
    const allowedParents=state.nodes.filter(n=>n.kind!=='COURSE'&&n.state!=='ARCHIVED');
    let html='<form data-academy-form="catalog" data-request-id="'+crypto.randomUUID()+'"'+(edit?' data-id="'+esc(edit.id)+'" data-revision="'+esc(edit.revision)+'"':'')+'><h3>'+L(edit?'تعديل':'إنشاء عنصر')+'</h3><div class="hl-academy-form-grid">'+select('kind','النوع',Object.keys(labels).filter(k=>['DOMAIN','AGENCY','TRACK','LEVEL','SPECIALTY','COURSE'].includes(k)).map(k=>'<option value="'+k+'"'+(kind===k?' selected':'')+'>'+status(k)+'</option>').join(''),edit?'disabled':'')+field('code','الرمز','text',edit?.code||'','required maxlength="80"'+(edit?' readonly':''))+field('title','العنوان','text',edit?.title||'','required maxlength="200"')+select('parentId','العنصر الأب',options(allowedParents,edit?.parentId,row=>(locale?.t(labels[row.kind])||row.kind)+' · '+row.title,'لا يوجد'),edit?'disabled':'')+select('centerOrganizationId','المركز',options(state.centers,edit?.centerOrganizationId,row=>row.displayName||row.id,'اختر المركز'),'data-course-center'+(edit?' disabled':''))+textarea('description','الوصف',edit?.description||'','maxlength="4000"')+'</div>'+definitionFields(edit?.definition||{})+'<div class="hl-academy-actions"><button type="submit">'+L(edit?'حفظ إصدار جديد':'إنشاء عنصر')+'</button>'+(edit?button('cancel-node-edit','إلغاء التعديل'):'')+'</div></form>';
    html+='<div class="hl-academy-records">'+state.nodes.map(row=>{
      const actions=[button('node-history','سجل الإصدارات والقرارات',row.id)];
      if(row.state!=='ARCHIVED'){actions.push(button('edit-node','تعديل',row.id));if(row.draftState==='DRAFT')actions.push(button('submit-node','إرسال للمراجعة',row.id));if(row.draftState==='REVIEW')actions.push(button('publish-node','نشر',row.id));if(row.state==='PUBLISHED')actions.push(button('suspend-node','إيقاف',row.id));actions.push(button('archive-node','أرشفة',row.id));}
      if(row.kind==='COURSE'&&row.state==='PUBLISHED'&&!row.offerId)actions.push(button('offer-node','إعداد عرض الدورة',row.id));
      const offer=state.offers.find(o=>o.catalogCourseId===row.id);if(row.kind==='COURSE'&&row.offerId&&offer)actions.push(button(offer.status==='ACTIVE'?'stop-offer':'publish-offer',offer.status==='ACTIVE'?'إيقاف عرض الدورة':'نشر عرض الدورة',row.id,'data-updated-at="'+esc(offer.updatedAt)+'"'));
      return '<article data-academy-node="'+esc(row.id)+'">'+heading(row)+'<p>'+status(row.kind)+' · '+esc(row.code)+(row.parentId?' · '+esc(state.nodes.find(n=>n.id===row.parentId)?.title||row.parentId):'')+'</p><p>'+esc(row.description||'')+'</p><div class="hl-academy-actions">'+actions.join('')+'</div></article>';
    }).join('')+'</div>';
    if(state.offerNode){const n=state.nodes.find(row=>row.id===state.offerNode);if(n)html+='<form data-academy-form="offer" data-id="'+esc(n.id)+'" data-revision="'+esc(n.revision)+'" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('إعداد عرض الدورة')+' · '+esc(n.title)+'</h3><div class="hl-academy-form-grid">'+textarea('description','الوصف',n.description||'','required maxlength="4000"')+field('locationName','الموقع','text','','required maxlength="200"')+field('startsAt','تاريخ البدء','datetime-local','','required')+field('endsAt','تاريخ الانتهاء','datetime-local','','required')+field('capacity','السعة','number','12','required min="1" max="10000"')+field('priceMinor','السعر بالوحدة الصغرى للعملة','number','0','required min="0" step="1"')+'</div><button type="submit">'+L('إنشاء عرض الدورة الأصلي')+'</button></form>';}
    html+=historyMarkup();setHTML(content,html);syncKind(content.querySelector('[data-academy-form="catalog"]'));
  }
  function courseAgencyId(){let node=state.nodes.find(n=>n.id===(state.offers.find(o=>o.id===state.offerId)?.catalogCourseId));const seen=new Set();while(node&&!seen.has(node.id)){if(node.kind==='AGENCY')return node.id;seen.add(node.id);node=state.nodes.find(n=>n.id===node.parentId);}return null;}
  function lessonMarkup(lesson,index){
    return '<fieldset data-academy-lesson-editor="'+index+'"><legend>'+L('درس')+' '+(index+1)+'</legend>'+field('lessonTitle','عنوان الدرس','text',lesson.title||'','required maxlength="200"')+textarea('lessonText','نص الدرس',lesson.text||'','maxlength="16000"')+field('lessonPdf','ملف PDF خاص اختياري','file','','accept="application/pdf"')+select('lessonMedia','مادة من المكتبة',options(state.media.filter(m=>m.state==='PUBLISHED'&&m.catalogAgencyId===courseAgencyId()),lesson.mediaAssetId,row=>row.title,'لا يوجد'))+'<div class="hl-academy-actions">'+button('lesson-up','لأعلى',String(index),index===0?'disabled':'')+button('lesson-down','لأسفل',String(index),index===state.lessons.length-1?'disabled':'')+button('lesson-remove','حذف الدرس',String(index),state.lessons.length===1?'disabled':'')+'</div></fieldset>';
  }
  function curriculumForm(){
    return '<form data-academy-form="curriculum" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('المناهج والدروس')+'</h3><div class="hl-academy-form-grid">'+field('title','عنوان المنهج','text','','required maxlength="200"')+field('rightsReference','مرجع حقوق المحتوى','text','','required maxlength="1000"')+field('rightsValidUntil','صلاحية الحقوق حتى','datetime-local','','required')+'</div><div data-academy-lessons>'+state.lessons.map(lessonMarkup).join('')+'</div><div class="hl-academy-actions">'+button('lesson-add','إضافة درس','',state.lessons.length>=20?'disabled':'')+'<button type="submit"'+(!state.offerId?' disabled':'')+'>'+L('حفظ مسودة المنهج')+'</button></div></form>';
  }
  function renderCurricula(){
    let html=scopeSelectors()+curriculumForm()+(state.mediaNextCursor?button('more-media','تحميل مواد إضافية'):'');
    html+='<div class="hl-academy-records">'+state.curricula.map(row=>'<article data-academy-curriculum="'+esc(row.id)+'">'+heading(row)+'<p>'+esc(row.rightsReference||'')+'</p><div class="hl-academy-actions">'+button('preview-curriculum','عرض المنهج',row.id)+button('select-curriculum','اختيار المنهج',row.id)+button('copy-curriculum','نسخ إلى إصدار جديد',row.id)+'</div>'+(state.role==='admin'&&row.state!=='ARCHIVED'?reviewForm('curriculum',row,row.state==='PUBLISHED'?[['REVOKE','سحب النشر'],['ARCHIVE','أرشفة']]:[['ARCHIVE','أرشفة']]):'')+'</article>').join('')+'</div>';
    if(state.selectedVersion)html+=versionPreview(state.selectedVersion);
    setHTML(content,html);
  }
  function versionPreview(row){
    return '<article data-academy-version-preview="'+esc(row.id)+'">'+heading(row)+'<p>'+esc(row.rightsReference||'')+'</p><p>'+L('معرف المحتوى')+': '+esc(row.contentHash)+'</p><ol>'+ (row.lessons||[]).map(l=>'<li>'+esc(l.title)+' '+button('preview-lesson','معاينة',l.id,'data-version="'+esc(row.id)+'"')+'</li>').join('')+'</ol><div data-academy-lesson-preview></div></article>';
  }
  function renderLibrary(){
    let html='<div class="hl-academy-scope">'+select('centerOrganizationId','المركز',options(state.centers,state.centerId,row=>row.displayName||row.id,'اختر المركز'),'data-academy-center')+'</div>';
    html+='<form data-academy-form="media" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('رفع مادة خاصة')+'</h3><div class="hl-academy-form-grid">'+select('catalogAgencyId','المنظمة التدريبية',options(state.nodes.filter(n=>n.kind==='AGENCY'&&n.state==='PUBLISHED'),'',n=>n.title,'اختر منظمة تدريبية منشورة'),'required')+field('title','اسم المادة','text','','required maxlength="200"')+field('file','اختر ملف PDF أو MP4 أو WebM','file','','required accept="application/pdf,video/mp4,video/webm"')+field('rightsReference','مرجع حقوق المحتوى','text','','required maxlength="1000"')+field('rightsValidUntil','صلاحية الحقوق حتى','datetime-local','','required')+'</div><button type="submit"'+(!state.centerId?' disabled':'')+'>'+L('رفع مادة خاصة')+'</button></form><div class="hl-academy-records">'+state.media.map(row=>'<article data-academy-media="'+esc(row.id)+'">'+heading(row)+'<p>'+esc(row.mimeType)+' · '+esc(row.byteSize)+' B</p><p>'+esc(row.rightsReference||'')+'</p>'+button('preview-media','تنزيل للمراجعة',row.id)+(state.role==='admin'?reviewForm('media',row,row.state==='DRAFT'?[['PUBLISH','نشر'],['ARCHIVE','أرشفة']]:row.state==='PUBLISHED'?[['REVOKE','سحب النشر'],['ARCHIVE','أرشفة']]:row.state!=='ARCHIVED'?[['ARCHIVE','أرشفة']]:[]):'')+'</article>').join('')+'</div>';
    if(state.mediaNextCursor)html+=button('more-media','تحميل مواد إضافية');setHTML(content,html);
  }
  function renderQuestionOptions(form){
    const type=form.querySelector('[name="questionType"]').value,host=form.querySelector('[data-question-options]');
    const existing=[...host.querySelectorAll('[name="optionText"]')].map(n=>n.value),selected=form.querySelector('[name="correctOptionId"]')?.value;
    const opts=type==='TRUE_FALSE'?[['true','صح'],['false','خطأ']]:Array.from({length:state.questionOptions},(_,i)=>[String.fromCharCode(97+i),'الخيار']);
    setHTML(host,opts.map(([id,label],i)=>field('optionText',label,'text',type==='TRUE_FALSE'?(locale?.t(label)||label):(existing[i]||''),'required maxlength="1000" data-option-id="'+id+'"'+(type==='TRUE_FALSE'?' readonly':''))).join(''));
    setHTML(form.querySelector('[name="correctOptionId"]'),opts.map(([id,label],i)=>'<option value="'+id+'"'+(selected===id?' selected':'')+'>'+L(label)+(type==='TRUE_FALSE'?'':' '+(i+1))+'</option>').join(''));
  }
  function questionForm(){
    const course=state.offers.find(row=>row.id===state.offerId);
    return '<form data-academy-form="question" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('إنشاء سؤال')+'</h3><div class="hl-academy-form-grid">'+field('bankKey','رمز السؤال في البنك','text','','required maxlength="120"')+select('questionType','النوع','<option value="SINGLE_CHOICE">'+L('اختيار واحد')+'</option><option value="TRUE_FALSE">'+L('صح أو خطأ')+'</option>')+textarea('prompt','نص السؤال','','required maxlength="4000"')+'</div><div data-question-options></div>'+select('correctOptionId','الإجابة الصحيحة','')+textarea('explanation','شرح الإجابة','','maxlength="4000"')+'<div class="hl-academy-actions">'+button('question-add-option','إضافة خيار','',state.questionOptions>=8?'disabled':'')+button('question-remove-option','حذف خيار','',state.questionOptions<=2?'disabled':'')+'<button type="submit"'+(!course||!state.centerId?' disabled':'')+'>'+L('حفظ إصدار السؤال')+'</button></div></form>';
  }
  function examForm(){
    const policy=state.nodes.find(n=>n.id===state.offers.find(o=>o.id===state.offerId)?.catalogCourseId)?.definition||{};
    const eligibleQuestions=state.questions.filter(q=>q.state==='PUBLISHED');
    return '<form data-academy-form="exam" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('إنشاء اختبار')+'</h3><div class="hl-academy-form-grid">'+field('examKey','رمز الاختبار','text','','required maxlength="120"')+field('title','عنوان الاختبار','text','','required maxlength="200"')+field('passPercent','نسبة الاجتياز','number',policy.passingPercent??'70','required min="1" max="100"')+field('maxAttempts','عدد المحاولات','number',policy.maximumAttempts??'3','required min="1" max="20"')+field('timeLimitMinutes','مدة الاختبار بالدقائق','number',policy.timeLimitMinutes??'30','required min="1" max="240"')+textarea('requiredPracticalCodes','رموز التقييم العملي المطلوبة، رمز في كل سطر',(policy.practicalRequirements||[]).join('\n'),'maxlength="6000"')+'</div><label class="hl-academy-check"><input name="requireLessonAcknowledgements" type="checkbox" checked>'+L('يتطلب إقرار قراءة الدروس')+'</label><fieldset><legend>'+L('أسئلة الاختبار')+'</legend>'+ (eligibleQuestions.length?eligibleQuestions.map(q=>'<div class="hl-academy-exam-question"><label class="hl-academy-check"><input name="questionVersionId" type="checkbox" value="'+esc(q.id)+'">'+esc(q.question?.prompt||q.title||q.bankKey)+'</label>'+field('points','النقاط','number','1','min="1" max="100" data-question="'+esc(q.id)+'"')+'</div>').join(''):'<p>'+L('لا توجد أسئلة منشورة متاحة لهذا المنهج.')+'</p>')+'</fieldset><button type="submit"'+(!state.curriculumId||!eligibleQuestions.length?' disabled':'')+'>'+L('حفظ مسودة الاختبار')+'</button></form>';
  }
  function assessmentRecord(kind,row,review=false){
    const question=row.question;
    let body='<article data-academy-'+kind+'="'+esc(row.id)+'">'+heading(row);
    if(question)body+='<p>'+esc(question.prompt)+'</p><ul>'+(question.options||[]).map(o=>'<li>'+esc(o.text)+(o.id===question.correctOptionId?' · '+L('الإجابة الصحيحة'):'')+'</li>').join('')+'</ul>';
    if(row.questions)body+='<ol>'+row.questions.map(q=>'<li><strong>'+esc(q.question?.prompt)+'</strong> · '+L('النقاط')+': '+esc(q.points)+'<ul>'+(q.question?.options||[]).map(o=>'<li>'+esc(o.text)+(o.id===q.question.correctOptionId?' · '+L('الإجابة الصحيحة'):'')+'</li>').join('')+'</ul></li>').join('')+'</ol>';
    if(row.config)body+='<p>'+L('نسبة الاجتياز')+': '+esc(row.config.passPercent)+' · '+L('عدد المحاولات')+': '+esc(row.config.maxAttempts)+' · '+L('مدة الاختبار بالدقائق')+': '+esc(row.config.timeLimitMinutes)+'</p>';
    if(row.config)body+='<p>'+L('يتطلب إقرار قراءة الدروس')+': '+L(row.config.requireLessonAcknowledgements?'نعم':'لا')+'</p><p>'+L('متطلبات التقييم العملي، متطلب في كل سطر')+': '+esc((row.config.requiredPracticalCodes||[]).join(' · '))+'</p>';
    if(!review)body+=button(kind==='question'?'copy-question':'copy-exam',kind==='question'?'نسخ السؤال إلى إصدار جديد':'نسخ الاختبار إلى إصدار جديد',row.id);
    if(state.role==='admin'&&(review||row.state!=='ARCHIVED'))body+=reviewForm(kind,row,row.state==='DRAFT'?[['PUBLISH','نشر'],['ARCHIVE','أرشفة']]:row.state==='PUBLISHED'?[['REVOKE','سحب النشر'],['ARCHIVE','أرشفة']]:row.state!=='ARCHIVED'?[['ARCHIVE','أرشفة']]:[]);
    return body+'</article>';
  }
  function renderExams(){
    setHTML(content,scopeSelectors({curriculum:true})+questionForm()+examForm()+'<h3>'+L('الأسئلة')+'</h3><div class="hl-academy-records">'+state.questions.map(row=>assessmentRecord('question',row)).join('')+'</div><h3>'+L('الاختبارات')+'</h3><div class="hl-academy-records">'+state.exams.map(row=>assessmentRecord('exam',row)).join('')+'</div>');
    renderQuestionOptions(content.querySelector('[data-academy-form="question"]'));
  }
  function renderReview(){
    let html='<p>'+L('المراجعة والنشر لا يغيران الشهادات أو الحضور أو الدفتر المالي.')+'</p>';
    html+='<h3>'+L('المناهج والدروس')+'</h3><div class="hl-academy-records">'+state.review.curricula.map(row=>'<article data-academy-review-curriculum="'+esc(row.id)+'">'+heading(row)+'<p>'+esc(row.rightsReference)+'</p>'+button('review-curriculum','عرض المنهج',row.id)+reviewForm('curriculum',row,[['PUBLISH','نشر'],['ARCHIVE','أرشفة']])+'</article>').join('')+'</div>';
    if(state.selectedVersion)html+=versionPreview(state.selectedVersion);
    html+='<h3>'+L('الأسئلة')+'</h3><div class="hl-academy-records">'+state.review.questions.map(row=>assessmentRecord('question',row,true)).join('')+'</div><h3>'+L('الاختبارات')+'</h3><div class="hl-academy-records">'+state.review.exams.map(row=>assessmentRecord('exam',row,true)).join('')+'</div>';
    setHTML(content,html);
  }
  function renderEnrollments(){
    let html=scopeSelectors({curriculum:true})+'<form data-academy-form="binding">'+select('enrollmentId','المتدرب',options(state.enrollments.filter(e=>e.status==='ACTIVE'),'',e=>e.studentDisplayName||e.studentAccountId||e.id,'اختر التسجيل'),'required')+'<p>'+L('الربط الحالي ثابت ويحفظ تاريخ التعلم.')+'</p><button type="submit"'+(!state.curriculumId?' disabled':'')+'>'+L('ربط المنهج')+'</button></form><h3>'+L('النتائج')+'</h3>';
    html+='<div class="hl-academy-table-wrap"><table><thead><tr><th>'+L('المتدرب')+'</th><th>'+L('الاختبارات')+'</th><th>'+L('الدرجة')+'</th><th>'+L('الحالة')+'</th></tr></thead><tbody>'+state.results.map(row=>'<tr><td>'+esc(row.studentDisplayName||row.studentAccountId||row.enrollmentId)+'</td><td>'+esc(row.title||row.examKey||row.examVersionId)+'</td><td>'+esc(row.scorePercent??row.score??'—')+'</td><td>'+ (typeof row.passed==='boolean'?L(row.passed?'اجتاز':'لم يجتز'):esc(row.status||row.state||'—'))+'</td></tr>').join('')+'</tbody></table></div>';
    if(!state.results.length)html+='<p>'+L('لا توجد نتائج محفوظة.')+'</p>';setHTML(content,html);
  }
  function renderLive(){
    const config=state.configuration,c=state.liveClass,s=state.sessions.find(row=>row.trainingSessionId===state.sessionId);
    let html='<p>'+L('الفصول تتبع جدول التدريب الحالي.')+'</p><p>'+L('حالة Zoom')+': '+L(config?.connectionState==='NOT_CONNECTED'?'غير متصل':'إعداد موجود، لم يتحقق الاتصال')+'</p>';
    html+=select('sessionId','اختر الجلسة','<option value="">'+L('اختر الجلسة')+'</option>'+state.sessions.map(row=>'<option value="'+esc(row.trainingSessionId)+'"'+(state.sessionId===row.trainingSessionId?' selected':'')+'>'+esc(row.courseCode)+' · '+esc(row.startsAt)+'</option>').join(''),'data-academy-session');
    if(!state.sessions.length)html+='<p>'+L('لا توجد جلسات افتراضية مخولة.')+'</p>';
    if(s&&!c?.id)html+='<form data-academy-form="live-plan" data-request-id="'+crypto.randomUUID()+'">'+field('topic','موضوع الفصل','text',s.topic||s.courseCode,'required maxlength="200"')+field('timezone','المنطقة الزمنية','text','Asia/Riyadh','required maxlength="80"')+'<button type="submit">'+L('حفظ خطة الفصل')+'</button></form>';
    const connected=config?.configured===true&&config?.operationallyAuthorized===true,operations=c?.pendingOperationState||c?.reconciliationRequired?[]:c?.state==='PLANNED'?[['live-provision','تجهيز الاجتماع']]:c?.state==='PROVISIONED'?[['live-sync','مطابقة الموعد'],['live-cancel','إلغاء الاجتماع']]:[];
    if(c?.id)html+='<article data-academy-live-class="'+esc(c.id)+'">'+heading({title:c.topic,state:c.state,revision:c.revision})+'<p>'+esc(c.startsAt)+' — '+esc(c.endsAt)+' · '+esc(c.timezone)+'</p><div class="hl-academy-actions">'+(c.canManage?operations.map(([action,label])=>button(action,label,c.id,connected?'':'disabled')).join(''):'')+(c.canJoin?button('live-join','دخول الفصل',c.id):'')+'</div></article>';
    if(c?.id&&c.canManage&&state.role==='admin'&&(c.reconciliationRequired||c.state==='UNCERTAIN'||c.providerState==='RECONCILIATION_REQUIRED'))html+='<form data-academy-form="live-reconcile" data-id="'+esc(c.id)+'" data-revision="'+esc(c.revision)+'" data-request-id="'+crypto.randomUUID()+'"><h3>'+L('مطابقة اجتماع لدى Zoom')+'</h3>'+field('meetingId','معرف الاجتماع لدى Zoom','text','','inputmode="numeric" pattern="[0-9]+" maxlength="30"')+textarea('reviewReference','مرجع تحقق الاجتماع لدى المزود','','required minlength="10" maxlength="300"')+'<label class="hl-academy-check"><input type="checkbox" name="reviewed" required>'+L('تحققت من الاجتماع المطابق لدى المزود')+'</label><button type="submit"'+(!config?.configured||!config?.operationallyAuthorized?' disabled':'')+'>'+L('مطابقة اجتماع لدى Zoom')+'</button></form>';
    setHTML(content,html);
  }
  function render(){if(!panel||!eligible())return;nav();({catalog:renderCatalog,curricula:renderCurricula,library:renderLibrary,exams:renderExams,review:renderReview,enrollments:renderEnrollments,live:renderLive}[state.tab]||renderCatalog)();}
  async function loadBase(){
    const generation=state.generation,session=auth()?.getSessionVersion?.();
    if(state.role==='admin'){
      const [c,o,n]=await Promise.all([api('/admin/centers'),api('/admin/offers'),api('/admin/catalog')]);if(!current(generation,session))throw Error('ACADEMY_STALE_RESPONSE');state.centers=rows(c,'centers');state.offers=rows(o,'offers');state.nodes=rows(n,'nodes');
    }else{
      const [memberships,catalogue,taxonomy]=await Promise.all([api('/organizations/mine',{external:true}),api('/store/provider/catalog',{external:true}),api('/center/catalog')]);
      if(!current(generation,session))throw Error('ACADEMY_STALE_RESPONSE');
      state.centers=rows(memberships,'memberships').filter(m=>m.status==='ACTIVE'&&m.organization?.status==='ACTIVE'&&['OWNER','ADMIN','OPERATOR'].includes(m.role)).map(m=>({id:m.organizationId,displayName:m.organization.displayName}));
      state.offers=rows(catalogue,'courses');state.nodes=rows(taxonomy,'nodes');
    }
    if(!state.centers.some(c=>c.id===state.centerId))state.centerId=state.centers[0]?.id||'';
    if(!state.offers.some(o=>o.id===state.offerId&&(!state.centerId||o.organizationId===state.centerId)))state.offerId=state.offers.find(o=>o.organizationId===state.centerId)?.id||'';
  }
  async function loadTab(){
    state.selectedVersion=null;
    if(['curricula','exams','enrollments'].includes(state.tab)){
      state.curricula=state.offerId?rows(await api('/center/offers/'+encodeURIComponent(state.offerId)+'/curricula'),'curricula'):[];
      if(!state.curricula.some(c=>c.id===state.curriculumId))state.curriculumId=state.curricula.find(c=>c.state==='PUBLISHED')?.id||state.curricula[0]?.id||'';
    }
    if(['curricula','library'].includes(state.tab)){const media=state.centerId?await api('/media?centerOrganizationId='+encodeURIComponent(state.centerId)):{items:[],nextCursor:null};state.media=rows(media,'items');state.mediaNextCursor=media.nextCursor||null;}
    if(state.tab==='exams'){
      const offer=state.offers.find(o=>o.id===state.offerId);
      state.questions=state.centerId&&offer?rows(await api('/assessments/centers/'+encodeURIComponent(state.centerId)+'/questions?courseCode='+encodeURIComponent(offer.courseCode)),'questions'):[];
      state.exams=state.curriculumId?rows(await api('/assessments/curricula/'+encodeURIComponent(state.curriculumId)+'/exams'),'exams'):[];
    }
    if(state.tab==='review'){
      const [c,a]=await Promise.all([api('/review/queue'),api('/assessments/review/queue')]);state.review={curricula:rows(c,'curricula'),questions:rows(a,'questions'),exams:rows(a,'exams')};
    }
    if(state.tab==='enrollments'){
      state.enrollments=state.offerId?rows(await api((state.role==='admin'?'/admin/enrollments':'/center/enrollments')+'?offerId='+encodeURIComponent(state.offerId)),'enrollments'):[];
      state.results=state.centerId&&state.curriculumId?rows(await api('/assessments/centers/'+encodeURIComponent(state.centerId)+'/results?curriculumVersionId='+encodeURIComponent(state.curriculumId)),'results'):[];
    }
    if(state.tab==='live'){
      state.configuration=await api('/live/configuration');state.sessions=rows(await api('/live/manageable-sessions'),'sessions');state.liveClass=state.sessionId?await api('/live/sessions/'+encodeURIComponent(state.sessionId)):null;
    }
  }
  async function reload({baseData=true}={}){
    if(!eligible())return;const generation=state.generation,session=auth()?.getSessionVersion?.(),load=++state.load;
    notify('تحميل البيانات…');content?.setAttribute('aria-busy','true');
    try{if(baseData)await loadBase();await loadTab();if(!current(generation,session)||load!==state.load)return;render();notify(state.tab==='review'?'المراجعة الخاصة':'');}
    catch(error){if(current(generation,session)&&load===state.load){content?.replaceChildren();reportError(error,'تعذر تحميل بيانات الأكاديمية.');}}
    finally{if(current(generation,session)&&load===state.load)content?.removeAttribute('aria-busy');}
  }
  function syncKind(form){if(!form)return;const kind=form.querySelector('[name="kind"]').value,center=form.querySelector('[data-course-center]');center.closest('label').hidden=kind!=='COURSE';center.required=kind==='COURSE';const parent=form.querySelector('[name="parentId"]'),parentKind={AGENCY:['DOMAIN'],TRACK:['AGENCY'],LEVEL:['TRACK'],SPECIALTY:['LEVEL'],COURSE:['AGENCY','TRACK','LEVEL','SPECIALTY']}[kind]||[],selected=parent.value;if(!form.dataset.id)setHTML(parent,options(state.nodes.filter(n=>parentKind.includes(n.kind)&&n.state!=='ARCHIVED'),selected,n=>n.title,'لا يوجد'));parent.required=kind!=='DOMAIN';parent.closest('label').hidden=kind==='DOMAIN';const policy=form.querySelector('[data-course-definition]');if(policy){policy.hidden=kind!=='COURSE';for(const field of policy.querySelectorAll('input,textarea,select,button'))field.disabled=kind!=='COURSE';}}
  function captureLessons(){if(!content)return;state.lessons=[...content.querySelectorAll('[data-academy-lesson-editor]')].map((f,i)=>({...state.lessons[i],title:f.querySelector('[name="lessonTitle"]').value,text:f.querySelector('[name="lessonText"]').value,mediaAssetId:f.querySelector('[name="lessonMedia"]').value||undefined,file:f.querySelector('[name="lessonPdf"]').files[0]||state.lessons[i]?.file}));}
  function saveCurriculumFields(){const f=content?.querySelector('[data-academy-form="curriculum"]');return f?{title:f.elements.title.value,rightsReference:f.elements.rightsReference.value,rightsValidUntil:f.elements.rightsValidUntil.value}:null;}
  function restoreCurriculumFields(values){const f=content?.querySelector('[data-academy-form="curriculum"]');if(f&&values)for(const [key,value]of Object.entries(values))f.elements[key].value=value;}
  async function changeSelection(node){
    if(state.busy||!eligible())return;
    if(node.matches('[data-academy-center]')){state.centerId=node.value;state.offerId='';state.curriculumId='';}
    if(node.matches('[data-academy-offer]')){state.offerId=node.value;state.curriculumId='';}
    if(node.matches('[data-academy-curriculum]'))state.curriculumId=node.value;
    if(node.matches('[data-academy-session]'))state.sessionId=node.value;
    state.lessons=[{}];await reload();
  }
  const safeZoom=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(url.hostname==='zoom.us'||url.hostname.endsWith('.zoom.us'))?url.href:null;}catch{return null;}};
  async function download(path,filename){
    const generation=state.generation,session=auth()?.getSessionVersion?.(),loadToken=state.load,blob=await api(path,{binary:true});if(!current(generation,session)||loadToken!==state.load)return;
    const url=URL.createObjectURL(blob);urls.add(url);const a=document.createElement('a');a.href=url;a.download=filename;a.rel='noopener';a.click();setTimeout(()=>{URL.revokeObjectURL(url);urls.delete(url);},30000);
  }
  async function action(el){
    if(!el.isConnected||!panel?.contains(el))return;
    const tab=el.dataset.academyTab;if(tab){if(state.busy)return;state.tab=tab;state.lessons=[{}];await reload();return;}
    const name=el.dataset.academyAction,id=el.dataset.id;
    if(name==='close'){clear();return;}if(name==='refresh'){if(!state.busy)await reload();return;}if(state.busy||!eligible())return;
    if(name==='credential-add'){const host=el.form?.querySelector('[data-academy-credentials]');if(host&&host.children.length<40){const node=document.createElement('div');setHTML(node,credentialMarkup());host.append(...node.children);}return;}if(name==='credential-remove'){el.closest('[data-academy-credential]')?.remove();return;}
    if(name==='more-media'){try{const values=saveCurriculumFields();if(state.tab==='curricula')captureLessons();const data=await api('/media?centerOrganizationId='+encodeURIComponent(state.centerId)+'&beforeId='+encodeURIComponent(state.mediaNextCursor));state.media.push(...rows(data,'items'));state.mediaNextCursor=data.nextCursor||null;render();restoreCurriculumFields(values);}catch(error){if(eligible())reportError(error);}return;}
    if(name==='node-history'){try{const data=await api('/admin/catalog/'+encodeURIComponent(id)+'/history');state.history={id,revisions:rows(data,'revisions'),actions:rows(data,'actions')};renderCatalog();}catch(error){if(eligible())reportError(error);}return;}
    if(name==='edit-node'){state.editingNode=state.nodes.find(n=>n.id===id);renderCatalog();return;}
    if(name==='cancel-node-edit'){state.editingNode=null;renderCatalog();return;}
    if(name==='offer-node'){state.offerNode=id;renderCatalog();return;}
    if(['publish-offer','stop-offer'].includes(name)){const host=content.querySelector('[data-academy-node="'+CSS.escape(id)+'"]');setHTML(host.querySelector('.hl-academy-actions'),'<form data-academy-form="offer-status" data-id="'+esc(id)+'" data-updated-at="'+esc(el.dataset.updatedAt)+'" data-status="'+(name==='publish-offer'?'ACTIVE':'INACTIVE')+'">'+textarea('reason','السبب أو مرجع المراجعة','','required minlength="5" maxlength="1000"')+'<button type="submit">'+L(name==='publish-offer'?'نشر عرض الدورة':'إيقاف عرض الدورة')+'</button></form>');return;}
    if(['submit-node','publish-node','suspend-node','archive-node'].includes(name)){
      const row=state.nodes.find(n=>n.id===id);if(!row)return;
      const outcome={'submit-node':'SUBMIT','publish-node':'PUBLISH','suspend-node':'SUSPEND','archive-node':'ARCHIVE'}[name];
      const existing=content.querySelector('[data-academy-node="'+CSS.escape(id)+'"]');let form=existing.querySelector('[data-academy-form="node-decision"]');
      if(!form){setHTML(existing.querySelector('.hl-academy-actions'),reviewForm('node',row,[[outcome,{SUBMIT:'إرسال للمراجعة',PUBLISH:'نشر',SUSPEND:'إيقاف',ARCHIVE:'أرشفة'}[outcome]]]));form=existing.querySelector('form');form.dataset.academyForm='node-decision';}return;
    }
    if(['lesson-add','lesson-up','lesson-down','lesson-remove'].includes(name)){
      const values=saveCurriculumFields();captureLessons();const index=Number(id);
      if(name==='lesson-add'&&state.lessons.length<20)state.lessons.push({});
      if(name==='lesson-remove'&&state.lessons.length>1)state.lessons.splice(index,1);
      if(name==='lesson-up'&&index>0)[state.lessons[index-1],state.lessons[index]]=[state.lessons[index],state.lessons[index-1]];
      if(name==='lesson-down'&&index<state.lessons.length-1)[state.lessons[index+1],state.lessons[index]]=[state.lessons[index],state.lessons[index+1]];
      renderCurricula();restoreCurriculumFields(values);return;
    }
    if(name==='copy-question'){const row=state.questions.find(q=>q.id===id),form=content.querySelector('[data-academy-form="question"]');if(!row?.question||!form)return;const q=row.question;form.dataset.requestId=crypto.randomUUID();form.elements.bankKey.value=row.bankKey;form.elements.prompt.value=q.prompt;form.elements.explanation.value=q.explanation||'';form.elements.questionType.value=q.type;state.questionOptions=q.options.length;renderQuestionOptions(form);if(q.type==='SINGLE_CHOICE')[...form.querySelectorAll('[name="optionText"]')].forEach((input,i)=>input.value=q.options[i]?.text||'');const correctIndex=q.options.findIndex(o=>o.id===q.correctOptionId);form.elements.correctOptionId.selectedIndex=Math.max(0,correctIndex);form.elements.prompt.focus();return;}
    if(name==='copy-exam'){const row=state.exams.find(e=>e.id===id),form=content.querySelector('[data-academy-form="exam"]');if(!row?.config||!form)return;form.dataset.requestId=crypto.randomUUID();for(const key of ['examKey','title'])form.elements[key].value=row[key]||'';for(const key of ['passPercent','maxAttempts','timeLimitMinutes'])form.elements[key].value=row.config[key];form.elements.requiredPracticalCodes.value=(row.config.requiredPracticalCodes||[]).join('\n');form.elements.requireLessonAcknowledgements.checked=row.config.requireLessonAcknowledgements;for(const input of form.querySelectorAll('[name="questionVersionId"]')){const selected=row.questions?.find(q=>q.id===input.value);input.checked=Boolean(selected);if(selected)form.querySelector('[data-question="'+CSS.escape(input.value)+'"]').value=selected.points;}notify('اختر أسئلة منشورة لإصدار الاختبار الجديد.');form.elements.title.focus();return;}
    if(name==='question-add-option'||name==='question-remove-option'){const f=el.form;state.questionOptions=Math.max(2,Math.min(8,state.questionOptions+(name==='question-add-option'?1:-1)));renderQuestionOptions(f);f.querySelector('[data-academy-action="question-add-option"]').disabled=state.questionOptions>=8;f.querySelector('[data-academy-action="question-remove-option"]').disabled=state.questionOptions<=2;return;}
    try{
      if(['preview-curriculum','review-curriculum','copy-curriculum'].includes(name)){
        const prefix=state.role==='admin'&&state.tab==='review'?'/review/curricula/':'/center/curricula/';
        const row=await api(prefix+encodeURIComponent(id));state.selectedVersion=row;
        if(name==='copy-curriculum'){
          const details=await Promise.all((row.lessons||[]).map(l=>api(prefix+encodeURIComponent(id)+'/lessons/'+encodeURIComponent(l.id))));
          state.lessons=await Promise.all(details.map(async l=>({title:l.title,text:l.text||'',mediaAssetId:l.mediaAssetId,...(l.hasPdf?{file:new File([await api(prefix+encodeURIComponent(id)+'/lessons/'+encodeURIComponent(l.id)+'/pdf',{binary:true})],'academy-lesson.pdf',{type:'application/pdf'})}:{})})));if(!eligible())return;
          state.tab='curricula';render();restoreCurriculumFields({title:row.title,rightsReference:row.rightsReference,rightsValidUntil:toLocal(row.rightsValidUntil)});
        }else render();
      }
      if(name==='select-curriculum'){state.curriculumId=id;state.tab='exams';await reload();return;}
      if(name==='preview-lesson'){
        const prefix=state.role==='admin'&&state.tab==='review'?'/review/curricula/':'/center/curricula/',row=await api(prefix+encodeURIComponent(el.dataset.version)+'/lessons/'+encodeURIComponent(id));
        const host=content.querySelector('[data-academy-lesson-preview]');if(host){setHTML(host,'<h4>'+esc(row.title)+'</h4><p class="hl-academy-plain">'+esc(row.text||'')+'</p>'+(row.hasPdf?button('download-lesson','تنزيل للمراجعة',id,'data-version="'+esc(el.dataset.version)+'"'):''));}
      }
      if(name==='download-lesson'){const prefix=state.role==='admin'&&state.tab==='review'?'/review/curricula/':'/center/curricula/';await download(prefix+encodeURIComponent(el.dataset.version)+'/lessons/'+encodeURIComponent(id)+'/pdf','academy-lesson.pdf');}
      if(name==='preview-media'){const row=state.media.find(m=>m.id===id);await download('/media/'+encodeURIComponent(id)+'/preview',row?.originalName||'academy-material');}
      if(['live-provision','live-sync','live-cancel'].includes(name)){const operation=name.slice(5),generation=state.generation,session=auth()?.getSessionVersion?.(),host=panel;state.busy=true;el.disabled=true;try{await write('/live/classes/'+encodeURIComponent(id)+'/'+operation,{expectedRevision:state.liveClass.revision,requestId:crypto.randomUUID()});}finally{if(current(generation,session)&&panel===host){state.busy=false;if(el.isConnected)el.disabled=false;}}}
      if(name==='live-join'){const row=await api('/live/classes/'+encodeURIComponent(id)+'/join');const url=safeZoom(row.url);if(url&&row.expiresAt===null&&row.providerControlsAdmission===true&&row.urlExpiryEnforcedByProvider===false){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();}else throw Error('ACADEMY_INVALID_JOIN_URL');}
    }catch(error){if(eligible())reportError(error);}
  }
  function number(form,name){const text=form.elements[name]?.value;if(text===''||text===undefined)return undefined;const value=Number(text);if(!Number.isSafeInteger(value))throw Error('ACADEMY_INVALID_NUMBER');return value;}
  const lines=value=>String(value||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  function definition(form){const value={};for(const key of ['minimumAge','passingPercent','maximumAttempts','timeLimitMinutes']){const n=number(form,key);if(n!==undefined)value[key]=n;}for(const key of ['prerequisiteCourseCodes','practicalRequirements']){const a=lines(form.elements[key]?.value);if(a.length)value[key]=a;}const credentials=[...form.querySelectorAll('[data-academy-credential]')].map(row=>({issuer:row.querySelector('[name="credentialIssuer"]').value.trim(),title:row.querySelector('[name="credentialTitle"]').value.trim()})).filter(row=>row.issuer||row.title);if(credentials.some(row=>!row.issuer||!row.title))throw Error('ACADEMY_FIELDS_REQUIRED');if(credentials.length)value.requiredCredentials=credentials;if(state.editingNode?.definition?.requiredCredentialTitles?.length)value.requiredCredentialTitles=state.editingNode.definition.requiredCredentialTitles;return value;}
  const toIso=value=>{const d=new Date(value);if(!value||!Number.isFinite(d.getTime()))throw Error('ACADEMY_INVALID_DATE');return d.toISOString();};
  const toLocal=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16):'';};
  async function fileBase64(file,limit){if(!file||file.size>limit)throw Error('ACADEMY_FILE_TOO_LARGE');return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('ACADEMY_FILE_READ_FAILED'));r.readAsDataURL(file);});}
  async function write(path,body,method='POST'){
    await api(path,{method,body:JSON.stringify(body)});
    if(eligible()){state.editingNode=null;state.offerNode=null;state.lessons=[{}];await reload();notify('تم حفظ الإجراء.');}
  }
  async function submit(form,submitter){
    if(state.busy||!eligible()||!form.isConnected||!panel.contains(form))return;
    if(!form.reportValidity())return;
    const generation=state.generation,session=auth()?.getSessionVersion?.(),kind=form.dataset.academyForm,loadToken=state.load,host=panel,role=state.role;
    const scope={centerId:state.centerId,offerId:state.offerId,curriculumId:state.curriculumId,sessionId:state.sessionId},offer=state.offers.find(o=>o.id===state.offerId),curriculum=state.curricula.find(c=>c.id===state.curriculumId),scheduled=state.sessions.find(s=>s.trainingSessionId===state.sessionId),media=new Map(state.media.map(row=>[row.id,row.contentHash]));
    const canSubmit=()=>current(generation,session)&&state.load===loadToken&&state.role===role&&panel===host&&form.isConnected&&host.contains(form)&&Object.entries(scope).every(([key,value])=>state[key]===value);
    if(!await authorized(generation,session)||!canSubmit()||state.busy)return;
    state.busy=true;const submitButtons=[...panel.querySelectorAll('button[type="submit"]')].map(node=>({node,disabled:node.disabled}));submitButtons.forEach(({node})=>node.disabled=true);
    try{
      const data=Object.fromEntries(new FormData(form)),requestId=form.dataset.requestId;
      if(kind==='catalog'){
        const body={title:data.title,description:data.description||'',definition:form.elements.kind.value==='COURSE'?definition(form):{}};
        if(form.dataset.id)await write('/admin/catalog/'+encodeURIComponent(form.dataset.id),{...body,expectedRevision:Number(form.dataset.revision)},'PATCH');
        else await write('/admin/catalog',{...body,requestId,kind:data.kind,code:data.code,...(data.parentId?{parentId:data.parentId}:{}),...(data.kind==='COURSE'?{centerOrganizationId:data.centerOrganizationId}:{})});
      }
      if(kind==='node-decision')await write('/admin/catalog/'+encodeURIComponent(form.dataset.id)+'/decision',{expectedRevision:Number(form.dataset.revision),outcome:submitter?.value,reason:data.reviewReference,reviewed:data.reviewed==='on'});
      if(kind==='offer-status')await write('/admin/catalog/'+encodeURIComponent(form.dataset.id)+'/offer-status',{expectedUpdatedAt:form.dataset.updatedAt,status:form.dataset.status,reason:data.reason});
      if(kind==='offer')await write('/admin/catalog/'+encodeURIComponent(form.dataset.id)+'/offer',{requestId,expectedRevision:Number(form.dataset.revision),description:data.description,locationName:data.locationName,startsAt:toIso(data.startsAt),endsAt:toIso(data.endsAt),capacity:number(form,'capacity'),priceMinor:number(form,'priceMinor')});
      if(kind==='curriculum'){
        captureLessons();let total=0;const lessons=[];
        for(const [index,row]of state.lessons.entries()){
          const file=form.querySelectorAll('[name="lessonPdf"]')[index]?.files[0]||row.file;let pdfBase64;
          if(file){total+=file.size;if(total>5*1024*1024)throw Error('ACADEMY_FILE_TOO_LARGE');pdfBase64=await fileBase64(file,2*1024*1024);}
          lessons.push({title:row.title,...(row.text?{text:row.text}:{}),...(pdfBase64?{pdfBase64}:{}),...(row.mediaAssetId?{mediaAssetId:row.mediaAssetId,mediaHash:media.get(row.mediaAssetId)}:{})});
        }
        if(!canSubmit())return;
        await write('/center/offers/'+encodeURIComponent(scope.offerId)+'/curricula',{requestId,title:data.title,rightsReference:data.rightsReference,rightsValidUntil:toIso(data.rightsValidUntil),lessons});
      }
      if(kind==='media'){
        const file=form.elements.file.files[0];if(!file)throw Error('ACADEMY_FILE_REQUIRED');const base64=await fileBase64(file,8*1024*1024);if(!canSubmit())return;
        await write('/media',{requestId,centerOrganizationId:scope.centerId,catalogAgencyId:data.catalogAgencyId,title:data.title,originalName:file.name,mimeType:file.type,base64,rightsReference:data.rightsReference,rightsValidUntil:toIso(data.rightsValidUntil)});
      }
      if(kind==='question'){
        if(!offer)throw Error('ACADEMY_COURSE_REQUIRED');
        const question={type:data.questionType,prompt:data.prompt,options:[...form.querySelectorAll('[name="optionText"]')].map(input=>({id:input.dataset.optionId,text:input.value})),correctOptionId:data.correctOptionId,...(data.explanation?{explanation:data.explanation}:{})};
        await write('/assessments/centers/'+encodeURIComponent(scope.centerId)+'/questions',{requestId,bankKey:data.bankKey,courseCode:offer.courseCode,question});
      }
      if(kind==='exam'){
        const questions=[...form.querySelectorAll('[name="questionVersionId"]:checked')].map(input=>({questionVersionId:input.value,points:Number(form.querySelector('[data-question="'+CSS.escape(input.value)+'"]').value)}));
        if(!questions.length)throw Error('ACADEMY_QUESTIONS_REQUIRED');
        await write('/assessments/curricula/'+encodeURIComponent(scope.curriculumId)+'/exams',{requestId,examKey:data.examKey,title:data.title,passPercent:number(form,'passPercent'),maxAttempts:number(form,'maxAttempts'),timeLimitMinutes:number(form,'timeLimitMinutes'),requireLessonAcknowledgements:data.requireLessonAcknowledgements==='on',requiredPracticalCodes:lines(data.requiredPracticalCodes),questions});
      }
      if(kind==='decision'){
        const type=form.dataset.kind,id=encodeURIComponent(form.dataset.id),outcome=submitter?.value;
        const body={outcome,expectedContentHash:form.dataset.hash,reviewed:data.reviewed==='on',reviewReference:data.reviewReference};
        if(type==='media')body.expectedRevision=Number(form.dataset.revision);
        if((type==='curriculum'||type==='media')&&outcome==='PUBLISH'&&data.fileSafetyReference)body.fileSafetyReference=data.fileSafetyReference;
        const path=type==='curriculum'?'/review/curricula/'+id+'/decision':type==='media'?'/media/'+id+'/decision':'/assessments/'+(type==='question'?'questions/':'exams/')+id+'/decision';
        await write(path,body);
      }
      if(kind==='binding'){
        if(!curriculum)throw Error('ACADEMY_CURRICULUM_REQUIRED');
        await write('/center/enrollments/'+encodeURIComponent(data.enrollmentId)+'/binding',{curriculumVersionId:curriculum.id,expectedContentHash:curriculum.contentHash});
      }
      if(kind==='live-reconcile')await write('/live/classes/'+encodeURIComponent(form.dataset.id)+'/reconcile',{requestId,expectedRevision:Number(form.dataset.revision),...(data.meetingId?{meetingId:data.meetingId}:{}),reviewed:data.reviewed==='on',reviewReference:data.reviewReference});
      if(kind==='live-plan'){
        const s=scheduled;if(!s)throw Error('ACADEMY_SESSION_REQUIRED');
        await write('/live/sessions/'+encodeURIComponent(scope.sessionId)+'/plan',{requestId,topic:data.topic,timezone:data.timezone,expectedSessionRevision:s.updatedAt});
      }
    }catch(error){
      if(current(generation,session)&&form.isConnected){
        if(error.status===409){form.dataset.stale='true';notify('تغيرت البيانات. حدّث السجل وراجع الإصدار قبل المحاولة مجددًا.',true);}
        else if(error.message==='ACADEMY_FILE_TOO_LARGE')notify('حجم الملف يتجاوز الحد المسموح.',true);
        else if(error.message==='ACADEMY_FILE_REQUIRED')notify('اختر ملفًا للمادة.',true);
        else if(error.message==='ACADEMY_INVALID_DATE')notify('التاريخ غير صالح.',true);
        else reportError(error);
      }
    }finally{if(current(generation,session)){state.busy=false;submitButtons.forEach(({node,disabled})=>{if(node.isConnected&&!node.closest('[data-stale="true"]'))node.disabled=disabled;});}}
  }
  async function open(role='admin',options={}){
    clear();state.role=role;state.visible=true;state.tab=role==='admin'?(options.tab||'catalog'):(options.tab||'curricula');state.centerId=options.centerId||'';state.offerId=options.offerId||'';state.curriculumId='';state.sessionId='';state.configuration=null;
    if(!eligible()){clear();return;}
    const generation=state.generation,session=auth()?.getSessionVersion?.();if(!await authorized(generation,session))return;ensure();window.HydrolandWorkspaceUI?.show?.(panel);await reload();
  }
  document.addEventListener('hydroland:workspace-selected',event=>{if(state.visible&&event.detail?.target!==panel)clear();});
  window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  for(const event of ['hydroland:session-cleared','hydroland:portal-cleared','hydroland:session-refreshed','hydroland:auth-changed'])document.addEventListener(event,clear);
  for(const event of ['hydroland:role-changed','hydroland:profile-data-ready'])document.addEventListener(event,()=>{if(state.visible)clear();});
  window.HydrolandAcademyAdmin=Object.freeze({open,refresh:()=>reload()});
  window.HydrolandRoleDashboards?.refreshControls?.();
})();
