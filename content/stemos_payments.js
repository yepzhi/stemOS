/**
 * stemOS — Universal Online Payments & Subscriptions Engine (v2.0.0 — Phase P0 Hardened)
 * Implements:
 * 1. Unified Student Plans: Cuatrimestral ($69 MXN / 120 días) & Anual ($199 MXN / 365 días)
 * 2. Online Payment Gateway (Stripe Checkout + Server-Side Session Verification)
 * 3. Server-Side Fail-Closed Institutional Scholarship / Voucher Redemption (/api/vouchers/redeem)
 * 4. Inline accessible UI feedback (zero native alert()/prompt()) and 44px+ touch targets
 */

(function () {
  'use strict';

  const PLANS = {
    quarterly: { id: 'individual_quarterly', priceMxn: 69, days: 120, label: 'Cuatrimestral (4 meses)' },
    annual: { id: 'individual_annual', priceMxn: 199, days: 365, label: 'Anual (12 meses)' }
  };

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isLocalDevHost() {
    return ['localhost', '127.0.0.1'].includes(window.location.hostname);
  }

  function resolvePlan(amountMxn) {
    return Number(amountMxn) >= PLANS.annual.priceMxn ? PLANS.annual : PLANS.quarterly;
  }

  async function getAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        const token = await firebase.auth().currentUser.getIdToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
    } catch (_) {}
    return headers;
  }

  // --- 1. Subscription State Management ---
  const SUBSCRIPTION_STORAGE_KEY = 'stemos_subscription';

  function getSubscription() {
    try {
      const raw = localStorage.getItem(SUBSCRIPTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
          return { ...parsed, status: 'EXPIRED', active: false };
        }
        return parsed;
      }
    } catch (_) {}
    return {
      status: 'FREE_TRIAL',
      plan: 'free',
      amount: 0,
      active: false
    };
  }

  function setSubscription(subData) {
    try {
      const record = { ...subData, active: subData.status === 'ACTIVE' };
      localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(record));
      const profRaw = localStorage.getItem('stemos_student_profile');
      if (profRaw) {
        const prof = JSON.parse(profRaw);
        prof.hasActiveSubscription = record.active;
        prof.subscriptionPlan = record.plan || PLANS.quarterly.id;
        prof.subscriptionPaidAt = record.paidAt || new Date().toISOString();
        prof.subscriptionExpiresAt = record.expiresAt || null;
        localStorage.setItem('stemos_student_profile', JSON.stringify(prof));
      }
      // Update header pill if present
      const subText = document.getElementById('header-subscription-text');
      if (subText && record.active) {
        subText.textContent = record.isVoucher ? 'Beca Institucional Activa' : 'Plan Pro Activo';
      }
    } catch (e) {
      console.warn('[stemOS Payments] Storage write failed:', e);
    }
  }

  // --- 2. Payment Modal Controller (Clean White Theme, Zero alert/prompt) ---
  function openPaymentModal(initialAmount = PLANS.quarterly.priceMxn) {
    let modal = document.getElementById('stemos-payment-modal') || document.getElementById('spei-checkout-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'stemos-payment-modal';
      modal.className = 'modal-overlay stemos-payment-modal-overlay';
      document.body.appendChild(modal);
    }

    let userId = 'student_' + Math.floor(1000 + Math.random() * 9000);
    let userEmail = '';

    try {
      const profRaw = localStorage.getItem('stemos_student_profile');
      if (profRaw) {
        const p = JSON.parse(profRaw);
        if (p.email) userEmail = p.email;
        if (p.folio || p.matricula || p.uid) userId = p.uid || p.folio || p.matricula;
      }
    } catch (_) {}

    const minPrice = PLANS.quarterly.priceMxn;
    const currencyLabel = 'MXN';
    let selectedAmount = Math.max(minPrice, Number(initialAmount) || minPrice);
    let voucherDrawerOpen = false;
    let feedbackMessage = '';
    let feedbackType = 'info'; // 'info' | 'error' | 'success'

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    renderCheckoutStep();

    function showFeedback(msg, type = 'error') {
      feedbackMessage = msg;
      feedbackType = type;
      const box = modal.querySelector('#stemos-payment-feedback');
      if (!box) return;
      if (!msg) {
        box.style.display = 'none';
        box.textContent = '';
        return;
      }
      const styles = type === 'success'
        ? { bg: '#ecfdf5', border: '#a7f3d0', color: '#065f46' }
        : type === 'info'
          ? { bg: '#eff6ff', border: '#bfdbfe', color: '#1e40af' }
          : { bg: '#fef2f2', border: '#fecaca', color: '#991b1b' };
      box.style.display = 'block';
      box.style.background = styles.bg;
      box.style.borderColor = styles.border;
      box.style.color = styles.color;
      box.textContent = msg;
    }

    function renderCheckoutStep() {
      const pill1 = PLANS.quarterly.priceMxn;
      const pill2 = PLANS.annual.priceMxn;
      const activePlan = resolvePlan(selectedAmount);

      modal.innerHTML = `
        <div class="stemos-payment-dialog" role="dialog" aria-modal="true" aria-labelledby="stemos-payment-title" style="background:#ffffff; border:1px solid #e2e8f0; border-radius:24px; width:100%; max-width:540px; padding:28px; box-shadow:0 25px 70px rgba(15,23,42,0.18), 0 4px 16px rgba(15,23,42,0.06); position:relative; max-height:92vh; overflow-y:auto; color:#0f172a; font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;">

          <!-- Close Button (44x44px touch target) -->
          <button type="button" onclick="window.closeStemosPaymentModal()" aria-label="Cerrar ventana de suscripción" style="position:absolute; top:16px; right:16px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569; cursor:pointer; width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; transition:all 0.2s;" title="Cerrar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>

          <!-- Modal Header -->
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:16px; padding-right:44px;">
            <div style="background:linear-gradient(135deg, #0284c7, #2563eb); color:#ffffff; width:48px; height:48px; border-radius:14px; display:flex; align-items:center; justify-content:center; box-shadow:0 6px 16px rgba(2,132,199,0.28); flex-shrink:0;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            </div>
            <div>
              <div style="font-size:0.74rem; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:#0284c7;">stemOS &bull; Acceso Individual Alumno</div>
              <h2 id="stemos-payment-title" style="font-family:'Outfit',sans-serif; font-size:1.3rem; font-weight:800; color:#0f172a; margin:2px 0 0;">Activa tu Plan Pro stemOS</h2>
            </div>
          </div>

          <!-- Description -->
          <p style="font-size:0.87rem; color:#475569; line-height:1.55; margin-bottom:16px;">
            El Nivel A1 y tu registro son <strong>100% gratuitos</strong>. Con el plan cuatrimestral de <strong>$${pill1} MXN</strong> (120 días) o anual de <strong>$${pill2} MXN</strong> (365 días) desbloqueas todo el catálogo y certificaciones:
          </p>

          <!-- Benefits Checklist -->
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:16px; padding:14px 16px; margin-bottom:18px; font-size:0.83rem; color:#334155; display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; align-items:center; gap:10px;"><span style="color:#10b981; font-weight:900;">✓</span><span><strong>Todos los niveles MCER (A1–B2 + extensión C1–C2)</strong></span></div>
            <div style="display:flex; align-items:center; gap:10px;"><span style="color:#10b981; font-weight:900;">✓</span><span><strong>Tracks de Especialidad Técnica ESP</strong> (Semiconductores, IA, Robótica, Nearshoring)</span></div>
            <div style="display:flex; align-items:center; gap:10px;"><span style="color:#10b981; font-weight:900;">✓</span><span><strong>atWork Lab &amp; Simuladores</strong> (8D Problem Solving, BLUF Executive Email, Pronunciación)</span></div>
            <div style="display:flex; align-items:center; gap:10px;"><span style="color:#10b981; font-weight:900;">✓</span><span><strong>Constancias y Open Badges 3.0</strong> verificables criptográficamente (W3C VC)</span></div>
          </div>

          <!-- Inline Accessible Feedback Banner -->
          <div id="stemos-payment-feedback" role="alert" aria-live="polite" style="display:${feedbackMessage ? 'block' : 'none'}; padding:12px 14px; border-radius:12px; border:1px solid #fecaca; background:#fef2f2; color:#991b1b; font-size:0.83rem; font-weight:600; line-height:1.45; margin-bottom:16px;">${escapeHTML(feedbackMessage)}</div>

          <!-- Plan Selector -->
          <label style="display:block; font-size:0.74rem; font-weight:800; color:#0f172a; text-transform:uppercase; letter-spacing:0.06em; margin-bottom:8px;">Elige tu plan (${activePlan.days} días de acceso):</label>

          <div style="display:flex; gap:10px; margin-bottom:14px;">
            <button type="button" class="spei-amount-pill ${selectedAmount >= pill1 && selectedAmount < pill2 ? 'active' : ''}" style="min-height:54px;" onclick="window.setStemosPaymentAmount(${pill1})">
              $${pill1} ${currencyLabel}<br><span style="font-size:0.68rem; opacity:0.85;">Cuatrimestral &bull; 120 días</span>
            </button>
            <button type="button" class="spei-amount-pill ${selectedAmount >= pill2 ? 'active' : ''}" style="min-height:54px;" onclick="window.setStemosPaymentAmount(${pill2})">
              $${pill2} ${currencyLabel}<br><span style="font-size:0.68rem; opacity:0.85;">Anual &bull; 365 días</span>
            </button>
          </div>

          <div style="margin-bottom:18px;">
            <label for="stemos-custom-amount" style="font-size:0.75rem; color:#64748b; font-weight:600; display:block; margin-bottom:5px;">Monto personalizado opcional (mínimo $${minPrice} ${currencyLabel}):</label>
            <div style="position:relative;">
              <span style="position:absolute; left:14px; top:50%; transform:translateY(-50%); font-weight:800; color:#0284c7; font-size:1.05rem;">$</span>
              <input type="number" id="stemos-custom-amount" min="${minPrice}" max="10000" step="1" value="${selectedAmount}" oninput="window.setCustomStemosAmount(this.value)" style="width:100%; box-sizing:border-box; min-height:44px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:12px; padding:10px 14px 10px 30px; color:#0f172a; font-weight:700; font-size:1rem; outline:none;">
            </div>
          </div>

          <!-- Primary CTA (Stripe Checkout) -->
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button type="button" id="stemos-stripe-submit-btn" class="btn-primary" style="width:100%; min-height:48px; padding:13px 16px; font-size:0.93rem; font-weight:800; border-radius:14px; background:linear-gradient(135deg, #0284c7, #2563eb); color:#ffffff; border:none; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:10px; box-shadow:0 6px 18px rgba(2,132,199,0.28);" onclick="window.startStripeCheckoutFromModal('${escapeHTML(userId)}')">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
              <span>Pagar $${selectedAmount} ${currencyLabel} con Tarjeta / Apple Pay</span>
            </button>

            <div style="display:flex; align-items:center; justify-content:center; gap:12px; color:#94a3b8; font-size:0.74rem; font-weight:700;">
              <span><i class="fa-brands fa-cc-visa"></i> Visa</span><span>&bull;</span>
              <span><i class="fa-brands fa-cc-mastercard"></i> Mastercard</span><span>&bull;</span>
              <span><i class="fa-brands fa-apple"></i> Apple Pay</span><span>&bull;</span>
              <span><i class="fa-brands fa-google-pay"></i> Google Pay</span>
            </div>

            <!-- Secondary Ghost Action: Inline Institutional Voucher Toggle -->
            <button type="button" id="stemos-toggle-voucher-btn" class="btn-voucher" style="width:100%; min-height:44px; padding:10px 14px; font-size:0.83rem; font-weight:700; border-radius:12px; background:transparent; color:#475569; border:1.5px solid #cbd5e1; cursor:pointer; margin-top:4px;" onclick="window.toggleStemosVoucherDrawer()">
              <i class="fa-solid fa-ticket"></i> ${voucherDrawerOpen ? 'Ocultar código de beca institucional' : 'Canjea tu código de beca institucional'}
            </button>

            <div id="stemos-voucher-panel" style="display:${voucherDrawerOpen ? 'flex' : 'none'}; flex-direction:column; gap:10px; padding:14px; border-radius:14px; background:#f8fafc; border:1px solid #cbd5e1; margin-top:4px;">
              <label for="stemos-voucher-input" style="font-size:0.78rem; font-weight:700; color:#334155;">Folio oficial emitido por tu universidad o coordinación:</label>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <input type="text" id="stemos-voucher-input" placeholder="Ej. UPBC-2026-001-A1B2C3D4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1; min-width:190px; min-height:44px; padding:10px 12px; border-radius:10px; border:1.5px solid #cbd5e1; background:#ffffff; color:#0f172a; font-family:'JetBrains Mono',monospace; font-size:0.86rem; font-weight:700; text-transform:uppercase;">
                <button type="button" id="stemos-voucher-submit-btn" onclick="window.submitStemosVoucherCode('${escapeHTML(userId)}')" style="min-height:44px; padding:10px 18px; border-radius:10px; border:none; background:#0f172a; color:#ffffff; font-size:0.84rem; font-weight:800; cursor:pointer;">
                  Validar código
                </button>
              </div>
              <span style="font-size:0.73rem; color:#64748b;">Los folios se verifican en tiempo real contra el registro institucional de stemOS.</span>
            </div>
          </div>
        </div>
      `;
    }

    window.setStemosPaymentAmount = function (amt) {
      selectedAmount = Math.max(minPrice, Number(amt) || minPrice);
      feedbackMessage = '';
      renderCheckoutStep();
    };

    window.setCustomStemosAmount = function (val) {
      const parsed = parseInt(val, 10);
      if (!isNaN(parsed) && parsed >= minPrice && parsed <= 10000) {
        selectedAmount = parsed;
        const submitSpan = modal.querySelector('#stemos-stripe-submit-btn span');
        if (submitSpan) submitSpan.textContent = `Pagar $${selectedAmount} ${currencyLabel} con Tarjeta / Apple Pay`;
      }
    };

    window.toggleStemosVoucherDrawer = function () {
      voucherDrawerOpen = !voucherDrawerOpen;
      feedbackMessage = '';
      renderCheckoutStep();
      if (voucherDrawerOpen) {
        const inp = modal.querySelector('#stemos-voucher-input');
        if (inp) inp.focus();
      }
    };

    window.closeStemosPaymentModal = function () {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    };

    window.startStripeCheckoutFromModal = async function (uId) {
      showFeedback('', 'info');
      const btn = modal.querySelector('#stemos-stripe-submit-btn');
      const activePlan = resolvePlan(selectedAmount);
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Conectando con pasarela segura Stripe...</span>';
      }

      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/stripe/checkout', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            userId: uId,
            email: userEmail,
            customAmount: selectedAmount,
            plan: activePlan.id,
            currency: 'mxn'
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) {
          window.location.href = data.url;
          return;
        }
        if (isLocalDevHost()) {
          activateSubscription({
            id: 'stripe_sandbox_' + Date.now(),
            plan: activePlan.id,
            durationDays: activePlan.days,
            method: `Stripe Sandbox (${activePlan.label})`,
            amountReceived: selectedAmount,
            voluntaryContribution: Math.max(0, selectedAmount - activePlan.priceMxn)
          });
          return;
        }
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `<span>Pagar $${selectedAmount} ${currencyLabel} con Tarjeta / Apple Pay</span>`;
        }
        showFeedback(data.error || 'No se pudo iniciar el pago con Stripe. Intenta nuevamente o utiliza tu código de beca institucional.', 'error');
      } catch (_) {
        if (isLocalDevHost()) {
          activateSubscription({
            id: 'stripe_sandbox_' + Date.now(),
            plan: activePlan.id,
            durationDays: activePlan.days,
            method: `Stripe Sandbox (${activePlan.label})`,
            amountReceived: selectedAmount,
            voluntaryContribution: Math.max(0, selectedAmount - activePlan.priceMxn)
          });
          return;
        }
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `<span>Pagar $${selectedAmount} ${currencyLabel} con Tarjeta / Apple Pay</span>`;
        }
        showFeedback('Sin conexión con la pasarela Stripe. Verifica tu red o canjea un folio institucional.', 'error');
      }
    };

    window.submitStemosVoucherCode = async function (uId) {
      const inp = modal.querySelector('#stemos-voucher-input');
      const submitBtn = modal.querySelector('#stemos-voucher-submit-btn');
      const code = inp ? inp.value.trim().toUpperCase() : '';
      if (!code) {
        showFeedback('Ingresa tu código de beca institucional antes de validar.', 'error');
        if (inp) inp.focus();
        return;
      }

      showFeedback('Validando código con el servidor institucional...', 'info');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Validando...';
      }

      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/vouchers/redeem', {
          method: 'POST',
          headers,
          body: JSON.stringify({ code, userId: uId, email: userEmail })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.valid && data.status === 'ACTIVE') {
          activateSubscription({
            id: data.transactionId || ('voucher_' + code),
            plan: data.plan || 'institutional_voucher',
            durationDays: data.durationDays || 180,
            method: data.method || `Beca Institucional [${code}]`,
            amountReceived: 0,
            voluntaryContribution: 0,
            paidAt: data.paidAt,
            expiresAt: data.expiresAt,
            receiptSig: data.receiptSig,
            isVoucher: true
          });
          return;
        }
        showFeedback(data.error || 'Código de beca inválido o expirado. Verifica el folio con tu coordinación académica.', 'error');
      } catch (_) {
        showFeedback('No fue posible conectar con el servidor para verificar tu beca. Revisa tu conexión e intenta nuevamente.', 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Validar código';
        }
      }
    };

    // Backwards-compatible hook opens inline voucher drawer instead of native prompt()
    window.redeemFolioCode = function () {
      voucherDrawerOpen = true;
      renderCheckoutStep();
      const inp = modal.querySelector('#stemos-voucher-input');
      if (inp) inp.focus();
    };

    function activateSubscription(order) {
      const days = Math.max(30, Number(order.durationDays) || PLANS.quarterly.days);
      const paidAt = order.paidAt || new Date().toISOString();
      const expiresAt = order.expiresAt || new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      const subRecord = {
        status: 'ACTIVE',
        plan: order.plan || PLANS.quarterly.id,
        durationDays: days,
        amount: order.amountReceived || 0,
        method: order.method,
        paidAt,
        expiresAt,
        transactionId: order.id,
        receiptSig: order.receiptSig || null,
        isVoucher: Boolean(order.isVoucher),
        benefits: 'ALL_MCER_AND_ESP_TRACKS'
      };
      setSubscription(subRecord);
      if (window.STEMOS_FUNNEL_PUSH && typeof window.STEMOS_FUNNEL_PUSH.trackFunnelStep === 'function') {
        window.STEMOS_FUNNEL_PUSH.trackFunnelStep('payment_or_voucher', { isVoucher: subRecord.isVoucher, plan: subRecord.plan });
      }
      renderSuccess(subRecord, order.voluntaryContribution || 0);
    }

    function renderSuccess(subRecord, voluntaryContribution) {
      const extraThanks = voluntaryContribution > 0
        ? `<div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:14px; padding:12px 14px; margin-bottom:18px; font-size:0.84rem; color:#065f46; font-weight:700; text-align:left;">
             Gracias por tu aporte voluntario adicional de $${escapeHTML(voluntaryContribution)} MXN para sostener los laboratorios abiertos de stemOS.
           </div>`
        : '';

      const expLabel = subRecord.expiresAt
        ? new Date(subRecord.expiresAt).toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' })
        : `${subRecord.durationDays} días`;

      modal.innerHTML = `
        <div class="stemos-payment-dialog" role="dialog" aria-modal="true" style="background:#ffffff; border:1.5px solid #10b981; border-radius:24px; width:100%; max-width:540px; padding:32px; box-shadow:0 25px 70px rgba(15,23,42,0.18), 0 0 30px rgba(16,185,129,0.12); position:relative; text-align:center; color:#0f172a; font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;">
          <div style="width:68px; height:68px; margin:0 auto 14px auto; border-radius:50%; background:linear-gradient(135deg, #10b981, #059669); display:flex; align-items:center; justify-content:center; font-size:2rem; color:#ffffff; box-shadow:0 8px 24px rgba(16,185,129,0.35);">✓</div>
          <h2 style="font-family:'Outfit',sans-serif; font-size:1.5rem; font-weight:900; color:#0f172a; margin-bottom:6px;">¡Acceso Pro Activado!</h2>
          <span style="font-size:0.78rem; color:#059669; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; display:block; margin-bottom:16px;">Vigencia verificada hasta ${escapeHTML(expLabel)}</span>
          ${extraThanks}
          <p style="font-size:0.89rem; color:#475569; line-height:1.55; margin-bottom:22px;">
            Tu acceso mediante <strong>${escapeHTML(subRecord.method)}</strong> quedó verificado en el servidor. Ya tienes acceso completo a los niveles MCER, tracks técnicos ESP, atWork Lab y credenciales Open Badges 3.0.
          </p>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <a href="/app.html" class="btn-primary" style="width:100%; box-sizing:border-box; min-height:48px; padding:13px; font-size:0.94rem; font-weight:800; border-radius:14px; background:linear-gradient(135deg, #10b981, #0284c7); color:#ffffff; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; gap:8px;">
              <span>Continuar en stemOS</span>
            </a>
            <button type="button" class="btn-secondary" style="width:100%; min-height:44px; padding:10px; font-size:0.83rem; font-weight:700; border-radius:10px; background:transparent; color:#475569; border:1px solid #cbd5e1; cursor:pointer;" onclick="window.closeStemosPaymentModal()">
              Cerrar ventana
            </button>
          </div>
        </div>
      `;
    }
  }

  // --- 3. Verify Stripe Checkout Return (?payment=success&session_id=...) ---
  async function verifyStripeReturnIfPresent() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('payment') !== 'success') return;
      const sessionId = params.get('session_id');
      if (!sessionId) return;

      const res = await fetch(`/api/stripe/verify-session?session_id=${encodeURIComponent(sessionId)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified && data.status === 'ACTIVE') {
        setSubscription({
          status: 'ACTIVE',
          plan: data.plan || PLANS.quarterly.id,
          durationDays: data.durationDays || PLANS.quarterly.days,
          amount: data.amountReceived || PLANS.quarterly.priceMxn,
          method: data.method || 'Stripe Checkout (Verificado)',
          paidAt: data.paidAt,
          expiresAt: data.expiresAt,
          transactionId: data.transactionId || sessionId,
          benefits: data.benefits || 'ALL_MCER_AND_ESP_TRACKS'
        });
        // Strip query params cleanly without reload
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (_) {}
  }

  // --- 4. Expose Global Payment API ---
  window.STEMOS_PLANS = PLANS;
  window.openStemosPaymentModal = openPaymentModal;
  window.openSpeiCheckoutModal = openPaymentModal;
  window.closeStemosPaymentModal = function () {
    const modal = document.getElementById('stemos-payment-modal') || document.getElementById('spei-checkout-modal');
    if (modal) {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  };
  window.closeSpeiModal = window.closeStemosPaymentModal;
  window.getStemosSubscription = getSubscription;
  window.setStemosSubscription = setSubscription;

  document.addEventListener('DOMContentLoaded', function () {
    verifyStripeReturnIfPresent();
    document.querySelectorAll('.btn-trigger-payment').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        const amt = parseInt(this.getAttribute('data-amount') || String(PLANS.quarterly.priceMxn), 10);
        openPaymentModal(amt);
      });
    });
  });
})();
