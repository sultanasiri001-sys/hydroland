(()=>{
  const i18n=window.HydrolandI18n,auth=window.HydrolandAuth;
  if(!i18n?.createScope||!auth)return;
  const ui=i18n.createScope('academy-learning',{
    'التعلم والاختبارات':'Learning and assessments','تقدم التعلم':'Learning progress','الدروس المقروءة':'Lessons acknowledged','نتائج الاختبارات':'Exam results','التقييم العملي':'Practical assessment','التقييم العملي والتوقيع متاحان للمدرب المكلّف فقط.':'Practical assessment and sign-off are available only to the assigned instructor.','فتح تقييم المهارات':'Open skill assessments',
    'تقدم التعلم لا يستبدل أدلة المهارة والحضور والمراجعة المستقلة للشهادة.':'Learning progress does not replace skill evidence, attendance or independent certificate review.','الاختبارات':'Exams','الجلسات المباشرة':'Live sessions','تحديث':'Refresh','جارٍ التحميل…':'Loading…','تعذر تحميل البيانات الحالية. حدّث الصفحة للمحاولة مجددًا.':'Current records could not be loaded. Refresh to try again.','لا توجد اختبارات منشورة لهذا التسجيل.':'No published exams are available for this enrollment.','لا توجد جلسات إلكترونية مرتبطة بهذا التسجيل.':'No online sessions are linked to this enrollment.','لا توجد تقييمات عملية مرتبطة بعد.':'No practical assessments are linked yet.',
    'نسبة الاجتياز':'Pass threshold','المحاولات المتبقية':'Attempts remaining','المدة بالدقائق':'Time limit in minutes','بدء الاختبار':'Start exam','استئناف المحاولة':'Resume attempt','راجعت شروط الاختبار وأفهم أن البدء يحتسب محاولة.':'I reviewed the exam rules and understand that starting uses an attempt.','راجع إقرارات الدروس والتقييمات العملية وحدود المحاولات قبل البدء.':'Review lesson acknowledgements, practical assessments and attempt limits before starting.','النتيجة':'Result','اجتاز':'Passed','لم يجتز':'Not passed','انتهى الوقت':'Time expired','إرسال الإجابات':'Submit answers','راجعت الإجابات وأطلب تصحيح هذه المحاولة.':'I reviewed my answers and request grading of this attempt.','الوقت المتبقي':'Time remaining','موعد انتهاء المحاولة':'Attempt expires','العودة إلى الاختبارات':'Back to exams','العودة لا تلغي المحاولة المفتوحة أو توقف وقتها.':'Going back does not cancel the open attempt or stop its timer.','النتيجة التعليمية لا تصدر شهادة أو تمنح أهلية تشغيل.':'An assessment result does not issue a certificate or operational clearance.','اختر إجابة لكل سؤال قبل الإرسال.':'Choose one answer for every question before submitting.','تعذر تأكيد العملية. حدّث السجل قبل أي إجراء جديد.':'The operation could not be confirmed. Refresh the record before another action.','عرض المحاولة':'View attempt',
    'لم يبدأ':'Not started','قيد التقييم':'In progress','متقن':'Competent','يحتاج مراجعة':'Needs review','إقرار موثق':'Recorded acknowledgement',
    'البداية':'Start','النهاية':'End','المنطقة الزمنية':'Time zone','الحالة':'State','غير مخطط':'Unplanned','مخطط داخليًا':'Internally planned','مجهز لدى المزود':'Provisioned with provider','ملغي':'Cancelled','بحاجة إلى تحقق':'Needs verification','ربط Zoom غير مكتمل؛ لا يوجد فصل مباشر جاهز من هذه الخطوة.':'Zoom connection is incomplete; this step does not provide a ready live classroom.','عنوان الجلسة':'Session topic','حفظ خطة الجلسة':'Save session plan','تجهيز الفصل لدى Zoom':'Provision Zoom classroom','مطابقة موعد الجلسة':'Sync session schedule','إلغاء الفصل لدى Zoom':'Cancel Zoom classroom','راجعت الجلسة الحالية وأطلب هذا الإجراء.':'I reviewed the current session and request this action.','طلب رابط الدخول':'Request join link','دخول الجلسة الآن':'Join session now','انتهت صلاحية الرابط؛ اطلب رابطًا جديدًا.':'The link expired; request a new link.','أحداث حضور موثقة':'Recorded attendance events','الطالب':'Student','المدرب':'Instructor',
    'الدورات المتاحة في الأكاديمية':'Available academy courses','لا توجد دورات منشورة متاحة حاليًا.':'No published courses are currently available.','طلب التسجيل':'Request enrollment','التسجيل لا يعني التفعيل؛ راجع حالة الطلب والشروط في دوراتي.':'Enrollment is not activation; review its status and terms in My courses.','أرغب في التسجيل ومراجعة شروط هذه الدورة.':'I want to enroll and review this course’s terms.','المتطلبات الحالية غير مستوفاة.':'Current prerequisites are not satisfied.'
    ,'انتهت مدة العرض؛ اطلب رابط الدخول مجددًا.':'The display window ended; request the join link again.','الدخول يخضع للتحقق لدى Zoom وغرفة الانتظار.':'Admission is controlled by Zoom authentication and the waiting room.'
    ,'تحتاج هذه الجلسة إلى مراجعة الإدارة ومطابقة الاجتماع لدى المزود قبل أي إجراء جديد.':'This session requires administrator review and provider reconciliation before another action.'
    ,'مطلوب لإتمام الدورة':'Required for course completion','يلزم اجتياز هذا الاختبار قبل إتمام سجل الدورة ومراجعة الشهادة؛ الاجتياز وحده لا يثبت الإتقان ولا يصدر شهادة.':'This exam must be passed before training record completion and certificate review; passing alone does not establish competence or issue a certificate.','اختبار للتعلّم':'Formative exam','هذا الاختبار للتعلّم ولا يُشترط لإتمام سجل الدورة.':'This exam supports learning and is not required for training record completion.'
    ,'اختبارات الإتمام المطلوبة':'Required completion exams','لم تُسجّل نتيجة اجتياز حالية لهذا الاختبار.':'No current passing result is recorded for this exam.','هناك اختبارات إلزامية لم تُنشر بعد؛ راجع المركز قبل إتمام الدورة.':'Some required exams have not been published; contact the center before course completion.'
  });
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list=value=>Array.isArray(value)?value:[];
  const key=value=>typeof value==='string'&&value.length>0&&value.length<=200;
  const requestId=()=>crypto.randomUUID();
  const instances=new Set();
  const date=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString(document.documentElement.lang==='en'?'en-GB':'ar-SA',{timeZone:'Asia/Riyadh'}):'—'};
  const status=value=>({NOT_STARTED:'لم يبدأ',IN_PROGRESS:'قيد التقييم',COMPETENT:'متقن',NEEDS_REVIEW:'يحتاج مراجعة',UNPLANNED:'غير مخطط',PLANNED:'مخطط داخليًا',PROVISIONED:'مجهز لدى المزود',CANCELLED:'ملغي',UNCERTAIN:'بحاجة إلى تحقق'}[value]||String(value||'—'));
  const liveRequiresReview=row=>Boolean(row.pendingOperationState)||row.reconciliationRequired===true||row.state==='UNCERTAIN'||row.providerState==='RECONCILIATION_REQUIRED';
  const requirementHtml=exam=>exam?.requiredForCompletion===true?ui.html`<p><strong data-academy-exam-requirement="required">مطلوب لإتمام الدورة</strong></p><p>يلزم اجتياز هذا الاختبار قبل إتمام سجل الدورة ومراجعة الشهادة؛ الاجتياز وحده لا يثبت الإتقان ولا يصدر شهادة.</p>`:exam?.requiredForCompletion===false?ui.html`<p><strong data-academy-exam-requirement="formative">اختبار للتعلّم</strong></p><p>هذا الاختبار للتعلّم ولا يُشترط لإتمام سجل الدورة.</p>`:'';
  const safeZoom=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='zoom.us'||u.hostname.endsWith('.zoom.us'))?u.href:null}catch{return null}};
  async function json(path,options={}){const response=await auth.authorizedFetch(path,{cache:'no-store',...options});if(!response.ok)throw Error('ACADEMY_CURRENT_ACCESS_FAILED');return response.json()}
  function create(host,context,professional=false){
    const root=document.createElement('section');root.className='hl-academy-learning';root.dataset.academyLearning='';host.append(root);
    const timers=new Set(),urls=new Set(),commands=new Map();let disposed=false,ticket=0,revision=0,manifest=context.manifest||null;
    const current=()=>!disposed&&root.isConnected&&context.current()&&auth.isAuthenticated();
    function dispose(){if(disposed)return;disposed=true;ticket++;for(const timer of timers){clearInterval(timer);clearTimeout(timer)}for(const url of urls)URL.revokeObjectURL(url);urls.clear();root.remove();instances.delete(dispose)}
    instances.add(dispose);
    const errors=()=>ui.html`<p role="alert">تعذر تحميل البيانات الحالية. حدّث الصفحة للمحاولة مجددًا.</p><button type="button" data-learning-refresh>تحديث</button>`;
    function error(host){if(current()){ticket++;ui.setHTML(host,errors());host.querySelector('[data-learning-refresh]')?.addEventListener('click',()=>void refresh())}}
    const examBase='/training/academy/assessments/'+(professional?'professional':'mine')+'/enrollments/'+encodeURIComponent(context.enrollmentId);
    const liveBase='/training/academy/live';
    let examData=null,liveData=null,config=null;
    const command=(name,body)=>{const fingerprint=JSON.stringify(body),old=commands.get(name);if(old?.fingerprint===fingerprint)return old.id;const id=requestId();commands.set(name,{fingerprint,id});return id};
    async function refresh(){
      const turn=++ticket;revision++;for(const timer of timers){clearInterval(timer);clearTimeout(timer)}timers.clear();
      ui.setHTML(root,ui.html`<h4>التعلم والاختبارات</h4><p role="status">جارٍ التحميل…</p>`);
      try{
        const data=await json(examBase+(professional?'/progress':'/exams'));
        if(!current()||ticket!==turn)return;
        if(data?.enrollmentId!==context.enrollmentId||!Array.isArray(data.exams)||!Array.isArray(data.practicals))throw Error('INVALID_ACADEMY_RESPONSE');
        examData=data;render();
      }catch{if(current()&&ticket===turn)error(root)}
    }
    function progressHtml(){
      const from=examData?.lessonProgress,lessons=list(manifest?.lessons),total=Number.isSafeInteger(from?.total)?from.total:lessons.length,ack=Number.isSafeInteger(from?.acknowledged)?from.acknowledged:lessons.filter(x=>x.acknowledgedAt).length;
      return ui.html`<section class="hl-academy-box"><h5>تقدم التعلم</h5><p>${ui.label('الدروس المقروءة')}: ${escape(ack)} / ${escape(total)}</p><p>تقدم التعلم لا يستبدل أدلة المهارة والحضور والمراجعة المستقلة للشهادة.</p><h5>التقييم العملي</h5>${list(examData?.practicals).length?list(examData.practicals).map(p=>ui.html`<p>${escape(p.title||p.code)} · ${ui.label(status(p.status))}${p.signedOffAt?' · '+escape(date(p.signedOffAt)):''}</p>`).join(''):ui.html`<p>لا توجد تقييمات عملية مرتبطة بعد.</p>`}${professional?ui.html`<p>التقييم العملي والتوقيع متاحان للمدرب المكلّف فقط.</p><button type="button" data-learning-skills>فتح تقييم المهارات</button>`:''}</section>`;
    }
    const resultHtml=result=>ui.html`<div data-academy-exam-result><h5>النتيجة</h5><p>${result.status==='EXPIRED'?ui.label('انتهى الوقت'):ui.label(result.passed===true?'اجتاز':'لم يجتز')}${Number.isFinite(result.percent)?' · '+escape(result.percent)+'%':''}</p><p>النتيجة التعليمية لا تصدر شهادة أو تمنح أهلية تشغيل.</p></div>`;
    function requiredExamsHtml(){
      const published=professional?list(examData.requiredExams):examData.exams.filter(exam=>exam.requiredForCompletion===true),keys=new Set(published.map(exam=>exam.examKey));
      const missing=list(examData.requiredExamKeys).some(key=>!keys.has(key));
      return (missing?ui.html`<p data-required-exam-missing>هناك اختبارات إلزامية لم تُنشر بعد؛ راجع المركز قبل إتمام الدورة.</p>`:'')+(professional&&published.length?ui.html`<section class="hl-academy-box"><h5>اختبارات الإتمام المطلوبة</h5>${published.map(exam=>ui.html`<article class="hl-course" data-required-completion-exam="${escape(exam.id)}"><h5>${escape(exam.title)}</h5>${requirementHtml(exam)}${examData.exams.some(result=>result.examId===exam.id&&result.status==='SUBMITTED'&&result.passed===true)?ui.html`<p>اجتاز</p>`:ui.html`<p>لم تُسجّل نتيجة اجتياز حالية لهذا الاختبار.</p>`}</article>`).join('')}</section>`:'');
    }
    function render(){
      if(!current())return;
      ui.setHTML(root,ui.html`<header><h4>التعلم والاختبارات</h4><button type="button" data-learning-refresh>تحديث</button></header>${progressHtml()}${requiredExamsHtml()}<section class="hl-academy-box" data-learning-exams><h5>الاختبارات</h5>${examData.exams.length?examData.exams.map(exam=>{
        if(professional)return ui.html`<article class="hl-course"><h5>${escape(exam.title||exam.examId)}</h5>${requirementHtml(exam)}${resultHtml(exam)}</article>`;
        const result=exam.lastResult,active=exam.activeAttempt;
        return ui.html`<article class="hl-course" data-learning-exam="${escape(exam.id)}"><h5>${escape(exam.title)}</h5>${requirementHtml(exam)}<div class="hl-academy-facts"><span>${ui.label('نسبة الاجتياز')}: ${escape(exam.passPercent)}%</span><span>${ui.label('المحاولات المتبقية')}: ${escape(exam.attemptsRemaining)}</span><span>${ui.label('المدة بالدقائق')}: ${escape(exam.timeLimitMinutes)}</span></div>${result?resultHtml(result):''}${!professional?active?ui.html`<button type="button" data-exam-resume="${escape(active.id)}" data-exam-id="${escape(exam.id)}">استئناف المحاولة</button>`:exam.canStart===true?ui.html`<label><input type="checkbox" data-exam-confirm="${escape(exam.id)}">راجعت شروط الاختبار وأفهم أن البدء يحتسب محاولة.</label><button type="button" data-exam-start="${escape(exam.id)}" disabled>بدء الاختبار</button>`:ui.html`<p>راجع إقرارات الدروس والتقييمات العملية وحدود المحاولات قبل البدء.</p>`:''}</article>`;
      }).join(''):ui.html`<p>لا توجد اختبارات منشورة لهذا التسجيل.</p>`}</section><section class="hl-academy-box" data-learning-live><h5>الجلسات المباشرة</h5><p role="status">جارٍ التحميل…</p></section>`);
      root.querySelector('[data-learning-refresh]').addEventListener('click',()=>void refresh());
      root.querySelector('[data-learning-skills]')?.addEventListener('click',()=>{if(current())void window.HydrolandTraining?.reload?.('instructor-skills')});
      for(const box of root.querySelectorAll('[data-exam-confirm]'))box.addEventListener('change',()=>{const button=root.querySelector('[data-exam-start="'+CSS.escape(box.dataset.examConfirm)+'"]');if(button)button.disabled=!box.checked});
      for(const button of root.querySelectorAll('[data-exam-start]'))button.addEventListener('click',()=>{const exam=examData.exams.find(x=>x.id===button.dataset.examStart);if(exam&&current())void start(exam,button)});
      for(const button of root.querySelectorAll('[data-exam-resume]'))button.addEventListener('click',()=>{if(current())void resume(button.dataset.examResume,button.dataset.examId)});
      void loadLive();
    }
    function validAttempt(data,examId){
      if(!key(data?.id)||data.enrollmentId!==context.enrollmentId||data.examId!==examId||!key(data.examHash)||data.examHash!==examData?.exams.find(exam=>exam.id===examId)?.contentHash)return false;
      if(data.status!=='IN_PROGRESS')return ['SUBMITTED','EXPIRED'].includes(data.status);
      const questions=list(data.questions);return questions.length>0&&questions.length<=100&&new Set(questions.map(q=>q.id)).size===questions.length&&questions.every(q=>key(q.id)&&typeof q.prompt==='string'&&['SINGLE_CHOICE','TRUE_FALSE'].includes(q.type)&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=20&&new Set(q.options.map(o=>o.id)).size===q.options.length&&q.options.every(o=>key(o.id)&&typeof o.text==='string'))&&Number.isFinite(Date.parse(data.expiresAt));
    }
    async function start(exam,button){
      const form=root.querySelector('[data-exam-confirm="'+CSS.escape(exam.id)+'"]');if(!current()||button.disabled||!form?.checked)return;
      button.disabled=true;const turn=++ticket;
      const body={expectedContentHash:exam.contentHash};body.requestId=command('start:'+exam.id,body);
      try{const data=await json(examBase+'/exams/'+encodeURIComponent(exam.id)+'/attempts',{method:'POST',body:JSON.stringify(body)});if(!current()||ticket!==turn)return;if(!validAttempt(data,exam.id))throw Error('INVALID_EXAM_ATTEMPT');commands.delete('start:'+exam.id);renderAttempt(data,exam.id)}catch{if(current()&&ticket===turn)error(root)}
    }
    async function resume(attemptId,examId){
      if(!key(attemptId)||!current())return;const turn=++ticket;
      ui.setHTML(root,ui.html`<p role="status">جارٍ التحميل…</p>`);
      try{const data=await json(examBase+'/attempts/'+encodeURIComponent(attemptId));if(!current()||ticket!==turn)return;if(!validAttempt(data,examId))throw Error('INVALID_EXAM_ATTEMPT');renderAttempt(data,examId)}catch{if(current()&&ticket===turn)error(root)}
    }
    function renderAttempt(attempt,examId){
      if(!current())return;const turn=++ticket;
      if(attempt.status!=='IN_PROGRESS'){ui.setHTML(root,ui.html`${resultHtml(attempt)}<button type="button" data-attempt-back>العودة إلى الاختبارات</button>`);root.querySelector('[data-attempt-back]').addEventListener('click',()=>void refresh());return}
      ui.setHTML(root,ui.html`<section class="hl-academy-box">${requirementHtml(attempt.requiredForCompletion===undefined?examData.exams.find(exam=>exam.id===examId):attempt)}<p>${ui.label('موعد انتهاء المحاولة')}: ${escape(date(attempt.expiresAt))}</p><p data-academy-timer aria-live="off"></p><p>العودة لا تلغي المحاولة المفتوحة أو توقف وقتها.</p><form data-academy-exam-form>${attempt.questions.map((question,index)=>ui.html`<fieldset data-academy-question="${escape(question.id)}"><legend>${escape(index+1)}. ${escape(question.prompt)}</legend>${question.options.map(option=>ui.html`<label><input required type="radio" name="answer-${escape(question.id)}" value="${escape(option.id)}">${escape(option.text)}</label>`).join('')}</fieldset>`).join('')}<label><input type="checkbox" name="reviewed" required>راجعت الإجابات وأطلب تصحيح هذه المحاولة.</label><button type="submit" data-exam-submit>إرسال الإجابات</button></form><button type="button" data-attempt-back>العودة إلى الاختبارات</button><p role="status" data-exam-message></p></section>`);
      root.querySelector('[data-attempt-back]').addEventListener('click',()=>void refresh());
      const form=root.querySelector('[data-academy-exam-form]'),submit=root.querySelector('[data-exam-submit]'),timer=root.querySelector('[data-academy-timer]');
      const alive=()=>current()&&ticket===turn&&form.isConnected;
      const tick=()=>{if(!alive()){clearInterval(interval);timers.delete(interval);return}const seconds=Math.max(0,Math.ceil((Date.parse(attempt.expiresAt)-Date.now())/1000));ui.setText(timer,'الوقت المتبقي');timer.append(document.createTextNode(': '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')));if(!seconds){submit.disabled=true;clearInterval(interval);timers.delete(interval);ui.setText(root.querySelector('[data-exam-message]'),'انتهى الوقت');void resume(attempt.id,examId)}};
      const interval=setInterval(tick,1000);timers.add(interval);tick();
      form.addEventListener('submit',async event=>{
        event.preventDefault();if(!alive()||submit.disabled)return;
        const values=new FormData(form),answers=attempt.questions.map(q=>({questionId:q.id,optionId:values.get('answer-'+q.id)}));
        if(values.get('reviewed')!=='on'||answers.some(a=>typeof a.optionId!=='string')){ui.setText(root.querySelector('[data-exam-message]'),'اختر إجابة لكل سؤال قبل الإرسال.');return}
        submit.disabled=true;const body={expectedExamHash:attempt.examHash,answers};body.requestId=command('submit:'+attempt.id,body);
        try{const result=await json(examBase+'/attempts/'+encodeURIComponent(attempt.id)+'/submit',{method:'POST',body:JSON.stringify(body)});if(!alive())return;if(result?.id!==attempt.id||!['SUBMITTED','EXPIRED'].includes(result.status))throw Error('INVALID_EXAM_RESULT');clearInterval(interval);timers.delete(interval);ui.setHTML(root,ui.html`${resultHtml(result)}<button type="button" data-attempt-back>العودة إلى الاختبارات</button>`);root.querySelector('[data-attempt-back]').addEventListener('click',()=>void refresh())}catch{if(alive())error(root)}
      });
    }
    async function loadLive(){
      const box=root.querySelector('[data-learning-live]'),turn=revision;if(!box||!current())return;
      try{
        const [records,settings]=await Promise.all([json(liveBase+'/enrollments/'+encodeURIComponent(context.enrollmentId)+'/sessions'),json(liveBase+'/configuration')]);
        if(!current()||revision!==turn||!box.isConnected)return;
        if(records?.enrollmentId!==context.enrollmentId||!Array.isArray(records.sessions))throw Error('INVALID_LIVE_CLASS');
        liveData=records;config=settings;renderLive(box);
      }catch{if(current()&&box.isConnected)ui.setHTML(box,ui.html`<h5>الجلسات المباشرة</h5><p>تعذر تحميل البيانات الحالية. حدّث الصفحة للمحاولة مجددًا.</p>`)}
    }
    function renderLive(box){
      const connected=config?.configured===true&&config?.operationallyAuthorized===true;
      ui.setHTML(box,ui.html`<h5>الجلسات المباشرة</h5>${!connected?ui.html`<p>ربط Zoom غير مكتمل؛ لا يوجد فصل مباشر جاهز من هذه الخطوة.</p>`:''}${liveData.sessions.length?liveData.sessions.map(row=>ui.html`<article class="hl-course" data-live-session="${escape(row.trainingSessionId)}"><h5>${escape(row.topic)}</h5><p>${ui.label('البداية')}: ${escape(date(row.startsAt))} · ${ui.label('النهاية')}: ${escape(date(row.endsAt))}</p><p>${ui.label('المنطقة الزمنية')}: ${escape(row.timezone)} · ${ui.label('الحالة')}: ${ui.label(status(row.state))}</p><p>${ui.label('أحداث حضور موثقة')}: ${escape(list(row.attendance).length)}</p>${row.canJoin===true?ui.html`<button type="button" data-live-join="${escape(row.id)}">طلب رابط الدخول</button><span data-live-link></span>`:''}${liveRequiresReview(row)?ui.html`<p data-live-reconciliation>تحتاج هذه الجلسة إلى مراجعة الإدارة ومطابقة الاجتماع لدى المزود قبل أي إجراء جديد.</p>`:''}${professional&&row.canManage===true&&!liveRequiresReview(row)?row.state==='UNPLANNED'?ui.html`<form data-live-plan><label>عنوان الجلسة<input name="topic" required maxlength="200" value="${escape(row.topic)}"></label><label>المنطقة الزمنية<input name="timezone" required maxlength="100" value="${escape(row.timezone||'UTC')}"></label><label><input type="checkbox" name="reviewed" required>راجعت الجلسة الحالية وأطلب هذا الإجراء.</label><button type="submit">حفظ خطة الجلسة</button></form>`:ui.html`<label><input type="checkbox" data-live-confirm>راجعت الجلسة الحالية وأطلب هذا الإجراء.</label><div class="hl-academy-actions">${row.state==='PLANNED'?ui.html`<button type="button" data-live-operation="provision" disabled>تجهيز الفصل لدى Zoom</button>`:''}${row.state==='PROVISIONED'?ui.html`<button type="button" data-live-operation="sync" disabled>مطابقة موعد الجلسة</button><button type="button" data-live-operation="cancel" disabled>إلغاء الفصل لدى Zoom</button>`:''}</div>`:''}<p role="status" data-live-message></p></article>`).join(''):ui.html`<p>لا توجد جلسات إلكترونية مرتبطة بهذا التسجيل.</p>`}`);
      for(const article of box.querySelectorAll('[data-live-session]')){
        const row=liveData.sessions.find(x=>x.trainingSessionId===article.dataset.liveSession);if(!row)continue;
        article.querySelector('[data-live-join]')?.addEventListener('click',event=>void join(row,article,event.currentTarget));
        article.querySelector('[data-live-confirm]')?.addEventListener('change',event=>{for(const button of article.querySelectorAll('[data-live-operation]'))button.disabled=!event.target.checked||!connected});
        article.querySelector('[data-live-plan]')?.addEventListener('submit',event=>{event.preventDefault();const f=event.currentTarget,values=new FormData(f);if(values.get('reviewed')!=='on')return;void liveCommand(row,article,'plan',{expectedSessionRevision:row.expectedSessionRevision,topic:values.get('topic'),timezone:values.get('timezone')})});
        for(const button of article.querySelectorAll('[data-live-operation]'))button.addEventListener('click',()=>{if(article.querySelector('[data-live-confirm]')?.checked&&connected)void liveCommand(row,article,button.dataset.liveOperation,{expectedRevision:row.revision})});
      }
    }
    async function liveCommand(row,article,operation,body){
      if(!current()||article.dataset.busy==='true'||liveRequiresReview(row))return;article.dataset.busy='true';for(const button of article.querySelectorAll('button'))button.disabled=true;
      const payload={...body,requestId:command('live:'+row.trainingSessionId+':'+operation+':'+row.revision,body)};
      const path=operation==='plan'?liveBase+'/sessions/'+encodeURIComponent(row.trainingSessionId)+'/plan':liveBase+'/classes/'+encodeURIComponent(row.id)+'/'+operation;
      try{await json(path,{method:'POST',body:JSON.stringify(payload)});if(current())await loadLive()}catch{if(current()&&article.isConnected)ui.setText(article.querySelector('[data-live-message]'),'تعذر تأكيد العملية. حدّث السجل قبل أي إجراء جديد.')}
    }
    async function join(row,article,button){
      if(!current()||button.disabled)return;button.disabled=true;const host=article.querySelector('[data-live-link]');
      try{const data=await json(liveBase+'/classes/'+encodeURIComponent(row.id)+'/join');if(!current()||!article.isConnected)return;const url=safeZoom(data?.url);if(!url||data.expiresAt!==null||data.providerControlsAdmission!==true||data.urlExpiryEnforcedByProvider!==false)throw Error('UNSAFE_JOIN_LINK');const displayUntil=Date.now()+60000;
        const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';ui.setText(link,'دخول الجلسة الآن');link.addEventListener('click',event=>{if(!current()||Date.now()>=displayUntil){event.preventDefault();host.replaceChildren();ui.setText(host,'انتهت مدة العرض؛ اطلب رابط الدخول مجددًا.')}});host.replaceChildren(link);ui.setText(article.querySelector('[data-live-message]'),'الدخول يخضع للتحقق لدى Zoom وغرفة الانتظار.');const id=setTimeout(()=>{if(host.isConnected){host.replaceChildren();ui.setText(host,'انتهت مدة العرض؛ اطلب رابط الدخول مجددًا.')}timers.delete(id)},displayUntil-Date.now());timers.add(id);
      }catch{if(current()&&article.isConnected)error(root)}finally{if(current()&&button.isConnected)button.disabled=false}
    }
    void refresh();return {dispose,refresh};
  }
  function mount(host,context){if(!host?.isConnected||!key(context?.enrollmentId)||typeof context.current!=='function')return null;return create(host,context,false)}
  function mountProfessional(host,context){if(!host?.isConnected||!key(context?.enrollmentId)||typeof context.current!=='function')return null;return create(host,context,true)}
  function mountHistory(host,context){
    if(!host?.isConnected||!key(context?.enrollmentId)||typeof context.current!=='function')return null;
    const root=document.createElement('section');root.dataset.academyHistory='';root.className='hl-academy-learning';host.append(root);let disposed=false;
    const current=()=>!disposed&&root.isConnected&&context.current()&&auth.isAuthenticated();
    const dispose=()=>{disposed=true;root.remove();instances.delete(dispose)};instances.add(dispose);
    ui.setHTML(root,ui.html`<h4>نتائج الاختبارات</h4><p role="status">جارٍ التحميل…</p>`);
    void json('/training/academy/assessments/mine/enrollments/'+encodeURIComponent(context.enrollmentId)+'/results').then(data=>{if(!current())return;if(data.enrollmentId!==context.enrollmentId||data.historyOnly!==true||!Array.isArray(data.results))throw Error('INVALID_HISTORY');ui.setHTML(root,ui.html`<h4>نتائج الاختبارات</h4><p>النتيجة التعليمية لا تصدر شهادة أو تمنح أهلية تشغيل.</p>${data.results.map(result=>ui.html`<article class="hl-course"><p>${escape(result.examId)} · ${escape(date(result.submittedAt))}</p><p>${ui.label(result.status==='EXPIRED'?'انتهى الوقت':result.passed===true?'اجتاز':'لم يجتز')} · ${escape(result.percent)}%</p></article>`).join('')}`)}).catch(()=>{if(current())ui.setHTML(root,ui.html`<p>تعذر تحميل البيانات الحالية. حدّث الصفحة للمحاولة مجددًا.</p>`)});return {dispose};
  }
  function mountCatalog(host,context){
    if(!host?.isConnected||typeof context?.current!=='function')return null;
    const root=document.createElement('section');root.className='hl-academy-learning hl-academy-catalog';root.dataset.academyCatalog='';host.append(root);let disposed=false;
    const current=()=>!disposed&&root.isConnected&&context.current()&&auth.isAuthenticated();
    const dispose=()=>{disposed=true;root.remove();instances.delete(dispose)};instances.add(dispose);
    ui.setHTML(root,ui.html`<h4>الدورات المتاحة في الأكاديمية</h4><p role="status">جارٍ التحميل…</p>`);
    void(async()=>{try{const data=await json('/training/academy/mine/catalog');if(!current())return;if(!Array.isArray(data?.courses))throw Error('INVALID_CATALOG');
      ui.setHTML(root,ui.html`<h4>الدورات المتاحة في الأكاديمية</h4><p>التسجيل لا يعني التفعيل؛ راجع حالة الطلب والشروط في دوراتي.</p>${data.courses.length?data.courses.map(course=>ui.html`<article class="hl-course" data-academy-course="${escape(course.id)}"><h5>${escape(course.title)}</h5><p>${escape(course.courseCode)}</p>${course.eligible===true&&key(course.offerId)?ui.html`<label><input type="checkbox" data-catalog-confirm>أرغب في التسجيل ومراجعة شروط هذه الدورة.</label><button type="button" data-catalog-enroll disabled>طلب التسجيل</button>`:ui.html`<p>المتطلبات الحالية غير مستوفاة.</p>`}<p data-catalog-message role="status"></p></article>`).join(''):ui.html`<p>لا توجد دورات منشورة متاحة حاليًا.</p>`}`);
      for(const article of root.querySelectorAll('[data-academy-course]')){const course=data.courses.find(x=>x.id===article.dataset.academyCourse),button=article.querySelector('[data-catalog-enroll]'),confirm=article.querySelector('[data-catalog-confirm]');
        confirm?.addEventListener('change',()=>{button.disabled=!confirm.checked});button?.addEventListener('click',async()=>{if(!current()||button.disabled||!confirm.checked)return;button.disabled=true;confirm.disabled=true;try{await json('/store/courses/'+encodeURIComponent(course.offerId)+'/enroll',{method:'POST',body:'{}'});if(current())context.onEnrolled?.()}catch{if(current()&&article.isConnected)ui.setText(article.querySelector('[data-catalog-message]'),'تعذر تأكيد العملية. حدّث السجل قبل أي إجراء جديد.')}})
      }
    }catch{if(current())ui.setHTML(root,ui.html`<h4>الدورات المتاحة في الأكاديمية</h4><p>تعذر تحميل البيانات الحالية. حدّث الصفحة للمحاولة مجددًا.</p>`)}})();return {dispose};
  }
  function clear(){for(const dispose of [...instances])dispose()}
  for(const event of ['hydroland:session-cleared','hydroland:portal-cleared','hydroland:role-changed','hydroland:auth-changed','hydroland:session-refreshed'])document.addEventListener(event,clear);
  document.addEventListener('hydroland:workspace-selected',event=>{const target=event.detail?.target,training=document.querySelector('.hl-training');const within=target instanceof Element&&training&&(target===training||training.contains(target)||target.matches('#training')||target.classList.contains('hl-managed-service-root')&&target.contains(training));if(!within)clear()});
  window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  window.HydrolandAcademyLearning={mount,mountProfessional,mountCatalog,mountHistory,clear};
})();
