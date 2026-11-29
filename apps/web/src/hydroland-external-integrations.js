(() => {
  'use strict';
  const host = document.getElementById('main') || document.querySelector('main');
  if (!host) return;
  const panel = document.createElement('section');
  panel.className = 'hl-external-integrations';
  panel.id = 'external-integrations';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'إدارة الربط والتكاملات الخارجية');
  panel.innerHTML = `
    <div class="hl-external-header">
      <div><p class="eyebrow">HYDROLAND · ADMIN</p><h2>إدارة الربط والتكاملات الخارجية</h2>
      <p>سجّل الجهات القادمة كمسودات آمنة. لا يؤدي تسجيل الجهة إلى اتصال فعلي أو تفعيل خدماتها.</p></div>
      <button type="button" class="btn" data-integrations-refresh>تحديث السجل</button>
    </div>
    <div class="hl-external-warning" role="note">مفاتيح API وBearer تُرسل إلى الخادم لحفظها مشفّرة فقط عند تهيئة مفتاح التشفير الآمن. لا يُعرض السر لاحقًا. اختبار الاتصال والتفعيل يحتاجان موائمًا واعتمادًا منفصلًا؛ لا تضع الأسرار في خانة الرابط.</div>
    <form data-integrations-form>
      <h3>إضافة جهة جديدة (مسودة غير مفعّلة)</h3>
      <div class="hl-external-fields">
        <label>اسم الجهة<input name="name" maxlength="120" minlength="2" autocomplete="off" required placeholder="اسم الجهة الحكومية أو التدريبية"></label>
        <label>تصنيف الجهة<select name="category"><option value="GOVERNMENT">حكومية وتنظيمية</option><option value="CERTIFICATION">اعتماد وتدريب</option><option value="MARINE">بحرية وطقس</option><option value="PAYMENTS">دفع وتسوية</option><option value="MESSAGING">رسائل وإشعارات</option><option value="OTHER">أخرى</option></select></label>
        <label>رابط API (HTTPS عام فقط)<input name="baseUrl" type="url" maxlength="500" required placeholder="https://api.example.com/v1"></label>
        <label>نوع المصادقة<select name="authMode"><option value="NONE">بدون مصادقة</option><option value="API_KEY">API Key</option><option value="BEARER">Bearer Token</option><option value="OAUTH2">OAuth 2.0</option><option value="MTLS">mTLS</option></select></label>
        <label>بيئة الربط<select name="environment"><option value="SANDBOX">اختبار Sandbox</option><option value="PRODUCTION">إنتاج (مسودة فقط)</option></select></label>
      </div>
      <button type="submit" class="btn btn-primary">حفظ المسودة</button>
    </form>
    <div data-integrations-message role="status" aria-live="polite"></div>
    <h3>جهات الربط المسجلة</h3>
    <div data-integrations-list>جارٍ تحميل السجل…</div>`;
  const styles = document.createElement('style');
  styles.textContent = `.hl-external-integrations{padding:24px;max-width:1100px;margin:0 auto;color:inherit}
.hl-external-header{display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:space-between}
.hl-external-integrations form,.hl-external-card{border:1px solid rgba(133,164,182,.38);border-radius:14px;padding:18px;margin:16px 0;background:rgba(13,47,74,.18)}
.hl-external-warning{padding:14px;margin:16px 0;border-inline-start:3px solid #bca35c;background:rgba(151,126,42,.1)}
.hl-external-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin:14px 0}
.hl-external-fields label{display:grid;gap:7px;font-weight:600}
.hl-external-fields input,.hl-external-fields select{min-width:0;width:100%;padding:11px;border:1px solid #8599ae;border-radius:8px;background:var(--hl-surface,#fff);color:var(--hl-text,#152c43)}
.hl-external-card{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;overflow-wrap:anywhere}
.hl-external-card small{display:block;opacity:.83;margin-top:6px}
.hl-external-card button{margin-inline-start:auto}
[data-integrations-message]:not(:empty){padding:10px 0}`;
  document.head.appendChild(styles);
  host.appendChild(panel);
  const base = () => (window.HydrolandAuth?.apiBase || window.HYDROLAND_API_BASE || 'http://localhost:3001/api/v1').replace(/\/$/, '');
  const authorized = () => Boolean(window.HydrolandAuth?.isAuthenticated?.()
    && window.HydrolandPortalAccess?.getCurrentRole?.() === 'admin'
    && window.HydrolandPortalAccess?.roleAllowed?.('admin'));
  const message = panel.querySelector('[data-integrations-message]');
  const list = panel.querySelector('[data-integrations-list]');
  const request = async (path, options = {}) => {
    if (!authorized()) throw new Error('يلزم تسجيل الدخول بحساب الإدارة الرئيسية.');
    const token = window.HydrolandAuth?.getAccessToken?.();
    if (!token) throw new Error('الجلسة غير متاحة.');
    const response = await fetch(base() + '/integrations/external' + path, {
      ...options, headers: { Authorization: 'Bearer ' + token, ...(options.body ? {'Content-Type':'application/json'} : {}) },
    });
    if (!response.ok) throw new Error('تعذر تنفيذ الطلب (' + response.status + '). راجع صلاحيات الإدارة والمدخلات.');
    return response.json();
  };
  const control = (text, onClick) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'btn'; button.textContent = text;
    button.addEventListener('click', onClick); return button;
  };
  const refresh = async () => {
    list.textContent = 'جارٍ تحميل سجل الجهات…';
    try {
      const data = await request('');
      list.replaceChildren();
      if (!data.items?.length) { list.textContent = 'لا توجد جهات مسجلة بعد.'; return; }
      for (const item of data.items) {
        const card = document.createElement('article');card.className = 'hl-external-card';
        const copy = document.createElement('div');
        const heading = document.createElement('strong');heading.textContent = item.name || 'جهة غير مسماة';
        const detail = document.createElement('small');
        detail.textContent = [item.category, item.environment, item.status, item.adapterStatus, item.baseUrl].filter(Boolean).join(' · ');
        copy.append(heading, detail);card.appendChild(copy);
        if (item.status === 'DRAFT' && ['API_KEY','BEARER'].includes(item.authMode) && data.capabilities?.credentialStorage) {
          const credentialForm = document.createElement('form');
          credentialForm.autocomplete = 'off';
          const field = document.createElement('input');
          field.type = 'password';field.required = true;field.minLength = 8;field.maxLength = 4096;
          field.autocomplete = 'new-password';field.setAttribute('aria-label','المفتاح السري للجهة');
          field.placeholder = 'مفتاح API أو Bearer — لا يُعرض بعد الحفظ';
          const save = control(item.credentialConfigured ? 'تدوير المفتاح المشفّر' : 'حفظ مفتاح مشفّر', () => {});
          save.type = 'submit';
          credentialForm.append(field, save);
          credentialForm.addEventListener('submit', async event => {
            event.preventDefault();
            if (!authorized()) return;
            save.disabled = true;
            message.textContent = 'جارٍ حفظ المفتاح مشفّرًا على الخادم…';
            try {
              await request('/' + encodeURIComponent(item.id) + '/credential', {
                method: 'POST', body: JSON.stringify({secret: field.value}),
              });
              message.textContent = 'تم تدوير أو حفظ المفتاح بشكل مشفّر. الربط ما زال غير مفعّل.';
              field.value = '';
              await refresh();
            } catch (error) {
              message.textContent = error.message;
            } finally {
              field.value = '';save.disabled = false;
            }
          });
          card.appendChild(credentialForm);
        }
        if (item.status !== 'DISABLED') card.appendChild(control('تعطيل المسودة', async () => {
          if (!authorized()) return;
          message.textContent = 'جارٍ تعطيل المسودة…';
          try { await request('/' + encodeURIComponent(item.id) + '/disable', { method:'POST' });message.textContent='تم تعطيل المسودة مع تسجيل الأثر.';await refresh(); }
          catch (error) { message.textContent = error.message; }
        }));
        list.appendChild(card);
      }
    } catch (error) { list.textContent = 'تعذر تحميل السجل. ' + error.message; }
  };
  panel.querySelector('[data-integrations-refresh]').addEventListener('click', refresh);
  panel.querySelector('[data-integrations-form]').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget, submit = form.querySelector('button[type=submit]');
    const values = Object.fromEntries(new FormData(form));
    submit.disabled = true;message.textContent = 'جارٍ حفظ مسودة الجهة…';
    try {
      await request('', { method:'POST', body:JSON.stringify(values) });
      form.reset();message.textContent = 'تم حفظ المسودة. الربط غير مفعل ولم تُجرَ أي مكالمة إلى الجهة.';await refresh();
    } catch(error) {message.textContent = error.message;} finally {submit.disabled = false;}
  });
  const hide = () => { panel.hidden = true; };
  document.addEventListener('hydroland:role-changed', event => { if(event.detail?.role !== 'admin')hide(); });
  document.addEventListener('hydroland:session-cleared', hide);
  document.addEventListener('hydroland:auth-changed', () => { if (!authorized()) hide(); });
  window.HydrolandExternalIntegrations = {
    open() {
      if (!authorized()) {message.textContent='تتطلب هذه الصفحة صلاحية الإدارة الرئيسية.';return;}
      panel.hidden = false;
      window.HydrolandWorkspaceUI?.show?.(panel);
      panel.scrollIntoView({block:'start'});
      void refresh();
    },
  };
})();
