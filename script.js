let currentScreen = 'home-screen';
let screenHistory = ['home-screen'];
let lastBackPressTime = 0;
let userRole = 'customer';
let authSelectedRole = 'customer';
let pendingEmailLogin = false;
let currentOwnerId = null;
let currentAccessToken = null;
let isSignedUp = false;
let pendingEmailRegistrationId = null;
let pendingEmailSignupDetails = null;
let emailOtpCountdownTimer = null;
// Prevent an in-flight old-session restore from navigating away during signup/OTP.
let authFlowStarted = false;
let currentShopHasDelivery = true;

let pendingRatingShopId = null;
let pendingRatingStars = null;

// Referral, Invite Promo & Subscription State
let ownerReferralCode = '';
let customerReferralData = null;
let ownerVerificationTimer = null;
let subscriptionReferralApplied = false;
let subscriptionPrice = 1549;
let isPaymentConfirmed = false;
let isSubscriptionActive = false;
let isOffer2Enrolled = false;
let selectedOfferType = null; // 1 or 2

let activeOwnerChatCustomer = null;
let ownerInvitedShopsCount = 0;
let ownerInvitedCustomersCount = 0;
let requiredShopInvites = 5;
let requiredCustomerInvites = 10;

// Account Details & Profile Picture
let customerProfileData = {
    name: '',
    email: '',
    provider: '',
    location: '',
    avatar: '',
    orders: []
};

const SHOP_CATEGORY_ALIASES = {
    cafe: 'food_beverages',
    fashion: 'fashion_lifestyle',
    hardware: 'home_living'
};

function normalizeShopCategory(category) {
    const value = String(category || '').trim().toLowerCase();
    if (SHOP_CATEGORY_ALIASES[value]) return SHOP_CATEGORY_ALIASES[value];
    const allowed = [
        'fashion_lifestyle', 'electronics_technology', 'food_beverages',
        'beauty_personal_care', 'home_living', 'automotive_accessories',
        'books_gifts_others', 'other'
    ];
    return allowed.includes(value) ? value : 'other';
}

let shopDataStore = {};

let activeShopId = null;
let shopTemplateCreated = false;
let cart = [];
let currentProduct = null;
let currentZoomScale = 1;
let currentSlideshowImages = [];
let currentSlideshowIndex = 0;

const screenTitles = {
    'account-type-screen': 'Choose Account Type',
    'auth-choice-screen': 'Continue to Deals of Local',
    'login-screen': 'Log In',
    'role-screen': 'Deals of Local',
    'email-verification-screen': 'Verify Your Email',
    'subscription-plan-screen': 'Choose Subscription Plan',
    'profile-creation-screen': 'Profile Creation',
    'add-product-screen': 'Add Product',
    'home-screen': 'Deals of Local',
    'search-screen': 'Explore & Search',
    'saved-screen': 'Saved Deals',
    'user-profile-screen': 'My Profile',
    'messages-inbox-screen': 'Messages',
    'cart-screen': 'My Cart',
    'product-detail-screen': 'Product Details',
    'chat-screen': 'Store Chat',
    'owner-chat-detail-screen': 'Customer Chat',
    'policy-screen': 'Policy'
};

const appPolicies = {
    return: {
        title: 'Return Policy',
        html: `
            <h3 style="text-align:left; margin-bottom:10px; color:#0f172a;">Product Return & Exchange Policy</h3>
            <p style="margin-bottom:10px;"><strong>Deals of Local</strong> is a local business discovery and listing platform connecting customers with nearby shops in Maharashtra.</p>
            <p style="margin-bottom:10px;"><strong>Direct Shop Resolution:</strong> All product orders, deliveries, returns, and exchanges are handled directly between the customer and the respective Shop Owner.</p>
            <p style="margin-bottom:10px;"><strong>How to Request a Return:</strong> If you receive a damaged, defective, or incorrect item, please contact the Shop Owner directly via the in-app <strong>Message</strong> button or their listed shop phone number within their return window.</p>
            <p>Deals of Local does not process physical product returns or hold inventory.</p>
        `
    },
    refund: {
        title: 'Refund Policy',
        html: `
            <h3 style="text-align:left; margin-bottom:10px; color:#0f172a;">Subscription & Order Refund Policy</h3>
            <p style="margin-bottom:10px;"><strong>1. Shop Owner Subscriptions (Non-Refundable):</strong> All monthly subscription fees paid by Shop Owners—including Offer 1 (₹1,549/month or ₹1,049/month with referral code) and Offer 2 (₹49/month, payable when selected; temporary upload limits apply until verified invite eligibility is completed)—are strictly <strong>non-refundable</strong> once activated.</p>
            <p style="margin-bottom:10px;"><strong>2. Monthly Renewal:</strong> Shop Owners may choose not to renew their subscription for subsequent months; however, partial refunds are not issued for unused days in an active billing cycle.</p>
            <p><strong>3. Customer Product Refunds:</strong> Any refund for goods or services purchased from a listed shop must be requested directly from the respective Shop Owner.</p>
        `
    },
    privacy: {
        title: 'Privacy Policy',
        html: `
            <h3 style="text-align:left; margin-bottom:10px; color:#0f172a;">Privacy Policy</h3>
            <p style="margin-bottom:10px;">Your privacy is important to us. At <strong>Deals of Local</strong>, all user details are kept strictly private and secure.</p>
            <p style="margin-bottom:10px;"><strong>Information We Collect:</strong> When you sign in using Google, we only access your basic profile information (name, email address, and profile picture) along with any shop details or chat messages you voluntarily submit on the platform.</p>
            <p style="margin-bottom:10px;"><strong>How We Use Your Data:</strong> Your data is used solely to display shop listings, enable direct customer-to-shop messaging, and track referral invites. Payment processing is handled securely via Razorpay—we never store your card or bank details.</p>
            <p><strong>No Data Selling:</strong> We never sell, rent, or trade your personal information to third parties.</p>
        `
    },
    disclaimer: {
        title: 'Disclaimer',
        html: `
            <h3 style="text-align:left; margin-bottom:10px; color:#0f172a;">Platform Disclaimer</h3>
            <p style="margin-bottom:10px;"><strong>Deals of Local</strong> operates strictly as a local discovery, advertising, and listing platform.</p>
            <p style="margin-bottom:10px;"><strong>No Liability for Shop Products:</strong> We do not manufacture, inspect, store, or deliver any items listed by shop owners. Deals of Local is not responsible for the quality, safety, pricing, availability, or delivery of products and offers posted by individual shops.</p>
            <p>Customers are advised to verify product details, pricing, and delivery terms directly with the Shop Owner before making a purchase.</p>
        `
    },
    about: {
        title: 'About & Contact',
        html: `
            <h3 style="text-align:left; margin-bottom:10px; color:#0f172a;">About Deals of Local</h3>
            <p style="margin-bottom:10px;"><strong>Deals of Local</strong> helps residents discover top-rated neighborhood cafes, boutiques, hardware stores, and local businesses while empowering shop owners to grow their digital presence.</p>
            <hr class="divider">
            <h3 style="text-align:left; margin-bottom:8px; color:#0f172a;">Contact & Support</h3>
            <p style="margin-bottom:6px;"><strong>Email:</strong> <a href="mailto:dealsoflocal@gmail.com" style="color:#0284c7; font-weight:700;">dealsoflocal@gmail.com</a></p>
            <p style="margin-bottom:6px;"><strong>Operating Region:</strong> Maharashtra, India</p>
            <p style="font-size:12px; color:#64748b; margin-top:10px;">For support, partnership inquiries, or account assistance, reach out to us via email and our team will respond promptly.</p>
            <hr class="divider">
            <p style="font-size:12px; color:#64748b; text-align:center; margin-top:12px;">© 2026 <strong>Deals of Local</strong>. All rights reserved.</p>
        `
    }
};

function generateInitialsAvatar(name) {
    const clean = String(name || 'User').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : clean.slice(0, 2).toUpperCase();
    const palette = ['#0284c7', '#059669', '#0369a1', '#0d9488', '#2563eb', '#047857'];
    let hash = 0;
    for (let i = 0; i < clean.length; i++) hash = clean.charCodeAt(i) + ((hash << 5) - hash);
    const bg = palette[Math.abs(hash) % palette.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="62" font-weight="700">${initials}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
}

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!file) return resolve('');
        if (file.size > 2 * 1024 * 1024) return reject(new Error('Each image must be 2 MB or smaller.'));
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.readAsDataURL(file);
    });
}

async function loadPersistentShops() {
    try {
        const result = await apiRequest('/api/shops');
        let ownId = null;
        if (userRole === 'owner') {
            try {
                const me = await apiRequest('/api/owner/me');
                currentOwnerId = me.owner.id;
                ownerReferralCode = me.owner.referralCode || ownerReferralCode;
                ownId = currentOwnerId;
            } catch (_) {}
        }
        for (const remote of (result.shops || [])) {
            const mapped = {
                ...remote,
                category: normalizeShopCategory(remote.category),
                serverId: remote.id,
                location: remote.location || remote.address || '',
                rating: Number(remote.rating || 0),
                ratingCount: Number(remote.ratingCount || 0),
                userHasRated: false,
                videos: Array.isArray(remote.videos) ? remote.videos : [],
                offers: Array.isArray(remote.offers) ? remote.offers.map(x => typeof x === 'string' ? x : x.image) : [],
                products: Array.isArray(remote.products) ? remote.products : [],
                chats: remote.chats || {}
            };
            if (ownId && remote.ownerId === ownId) { shopDataStore[5] = { ...mapped, isOwner: true }; shopTemplateCreated = true; }
            else shopDataStore[String(remote.id)] = { ...mapped, isOwner: false };
        }
        renderSortedHomeFeed('all');
    } catch (error) {
        console.warn('Could not load saved shops:', error.message);
    }
}

async function restoreSessionAndLoadData() {
    try {
        const session = await apiRequest('/api/auth/session');
        if (authFlowStarted || ['account-type-screen','auth-choice-screen','login-screen','role-screen','email-verification-screen'].includes(currentScreen)) return;
        if (!session?.authenticated || !session.user) {
            await loadPersistentShops();
            return;
        }

        userRole = session.role === 'owner' ? 'owner' : 'customer';
        isSignedUp = true;
        const restoredName = session.user.name || 'User';
        customerProfileData = {
            name: restoredName,
            email: session.user.email || '',
            provider: 'CityDeals',
            location: session.user.location || '',
            avatar: session.user.avatar || generateInitialsAvatar(restoredName),
            orders: []
        };
        ownerReferralCode = session.user.referralCode || ownerReferralCode;

        const banner = document.getElementById('welcome-user-banner');
        const userText = document.getElementById('welcome-username-text');
        if (banner) banner.style.display = 'block';
        if (userText) userText.innerText = customerProfileData.name;

        await loadPersistentShops();
        if (authFlowStarted || ['account-type-screen','auth-choice-screen','login-screen','role-screen','email-verification-screen'].includes(currentScreen)) return;
        if (userRole === 'owner') {
            await loadOwnerProgress();
            await refreshOwnerSubscriptionStatus(0, true);
            if (authFlowStarted || ['account-type-screen','auth-choice-screen','login-screen','role-screen','email-verification-screen'].includes(currentScreen)) return;
            if (isSubscriptionActive) {
                if (shopTemplateCreated && shopDataStore[5]) openShopScreen(5);
                else proceedToShopCardForm();
            } else {
                const progressBox = document.getElementById('offer2-progress-box');
                if (selectedOfferType === 2 && progressBox) progressBox.style.display = 'block';
                updateInviteProgressUI();
                navigateTo('subscription-plan-screen', null, false, true);
            }
        } else {
            navigateTo('home-screen', null, false, true);
        }
    } catch (error) {
        console.warn('Could not restore sign-in session:', error.message);
        if (!authFlowStarted) await loadPersistentShops();
    }
}

window.history.replaceState({ screen: 'home-screen', modal: null }, '');

function installDealsActionLoaders() {
    const styleId = 'deals-action-loader-styles';
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .deals-action-loading { opacity: .78 !important; cursor: wait !important; }
            .deals-action-loading::after {
                content: ''; display: inline-block; width: 13px; height: 13px;
                margin-left: 9px; vertical-align: -2px; border-radius: 50%;
                border: 2px solid currentColor; border-right-color: transparent;
                animation: dealsActionSpin .7s linear infinite;
            }
            @keyframes dealsActionSpin { to { transform: rotate(360deg); } }
        `;
        document.head.appendChild(style);
    }

    // Capture the clicked control before its inline onclick handler runs.
    document.addEventListener('click', (event) => {
        const control = event.target.closest('button, [role="button"], .menu-item');
        if (!control || control.classList.contains('nav-item')) return;
        window.__dealsLastActionControl = control;
        setTimeout(() => {
            if (window.__dealsLastActionControl === control) window.__dealsLastActionControl = null;
        }, 0);
    }, true);

    const actionNames = [
        'resendSignupEmailCode', 'submitDirectSignIn', 'verifySignupEmailCode', 'startEmailLogin', 'loginWithGoogle',
        'applySubscriptionReferral', 'startRazorpaySubscription', 'activateOffer2Enrollment',
        'selectOffer2Payment', 'logoutToAuth', 'openMessagesInbox', 'submitShopCreation',
        'rateShop', 'openOwnerChatThread', 'sendOwnerReply', 'openChatScreen',
        'sendChatMessage', 'saveNewProduct'
    ];
    actionNames.forEach((name) => {
        const original = window[name];
        if (typeof original !== 'function' || original.__dealsLoaderWrapped) return;
        const wrapped = async function (...args) {
            const control = window.__dealsLastActionControl ||
                (document.activeElement && document.activeElement.matches('button, [role="button"], .menu-item') ? document.activeElement : null);
            const canShow = control && !control.classList.contains('nav-item');
            const wasDisabled = canShow && 'disabled' in control ? control.disabled : false;
            if (canShow) {
                control.classList.add('deals-action-loading');
                control.setAttribute('aria-busy', 'true');
                if ('disabled' in control) control.disabled = true;
            }
            try {
                return await original.apply(this, args);
            } finally {
                if (canShow) {
                    control.classList.remove('deals-action-loading');
                    control.removeAttribute('aria-busy');
                    if ('disabled' in control) control.disabled = wasDisabled;
                }
            }
        };
        wrapped.__dealsLoaderWrapped = true;
        window[name] = wrapped;
    });
}

function installDealsBottomNavigation() {
    const nav = document.getElementById('main-bottom-nav');
    if (!nav || nav.dataset.dealsNavigationReady === 'true') return;
    nav.dataset.dealsNavigationReady = 'true';
    const buttons = nav.querySelectorAll('.nav-item');
    buttons.forEach((button, index) => {
        // Avoid relying on inline handlers and ensure the first tap always routes.
        button.removeAttribute('onclick');
        button.type = 'button';
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (index === 0) {
                navigateTo('home-screen', button);
                renderSortedHomeFeed('all');
            } else if (index === 1) {
                const searchBar = document.getElementById('main-search-bar');
                if (searchBar) searchBar.value = '';
                renderSearchFeed('');
                navigateTo('search-screen', button);
                if (searchBar) searchBar.focus();
            } else if (index === 2) {
                navigateTo('saved-screen', button);
                renderSavedItems();
            } else if (index === 3) {
                openProfileTab(button);
            }
        });
    });
}

window.addEventListener('DOMContentLoaded', () => {
    installDealsActionLoaders();
    installDealsBottomNavigation();
    typeHeaderText('home-brand-title', screenTitles['home-screen']);
    populateAlarmTimePickers();
    renderSortedHomeFeed('all');
    restoreSessionAndLoadData();

    const logoImg = document.getElementById('full-modal-logo');
    if (logoImg) {
        logoImg.addEventListener('click', () => {
            currentZoomScale = currentZoomScale === 1 ? 2 : (currentZoomScale === 2 ? 3 : 1);
            logoImg.style.transform = `scale(${currentZoomScale})`;
        });
    }
});

function populateAlarmTimePickers() {
    const hoursSelects = [document.getElementById('shop-open-hour'), document.getElementById('shop-close-hour')];
    const times = [];
    for (let h = 0; h < 24; h++) {
        for (let m = 0; m < 60; m += 30) {
            const hourFormatted = h % 12 === 0 ? 12 : h % 12;
            const ampm = h >= 12 ? 'PM' : 'AM';
            const minFormatted = m === 0 ? '00' : '30';
            times.push(`${String(hourFormatted).padStart(2, '0')}:${minFormatted} ${ampm}`);
        }
    }

    hoursSelects.forEach((select, idx) => {
        if (!select) return;
        select.innerHTML = times.map(t => `<option value="${t}">${t}</option>`).join('');
        if (idx === 1) select.selectedIndex = 20;
    });
}

function typeHeaderText(elementId, text) {
    const el = document.getElementById(elementId);
    if (!el) return;

    el.innerText = '';
    let index = 0;

    function step() {
        if (index < text.length) {
            el.innerText += text.charAt(index);
            index++;
            setTimeout(step, 40);
        }
    }
    step();
}

function showCustomNotification(message) {
    const textEl = document.getElementById('custom-notif-text');
    const boxEl = document.getElementById('custom-notification-box');
    if (textEl && boxEl) {
        textEl.innerText = message;
        boxEl.classList.add('active');
    }
}

function closeCustomNotification() {
    const boxEl = document.getElementById('custom-notification-box');
    if (boxEl) boxEl.classList.remove('active');
}

function openPolicyScreen(policyKey) {
    const policy = appPolicies[policyKey];
    if (!policy) return;

    screenTitles['policy-screen'] = policy.title;
    const contentEl = document.getElementById('policy-screen-content');
    if (contentEl) {
        contentEl.innerHTML = policy.html;
    }
    navigateTo('policy-screen');
}

function openAccountAccess() {
    // Start the new authentication journey from the home screen.
    authFlowStarted = false;
    pendingEmailLogin = false;
    navigateTo('account-type-screen');
}

function chooseAccountType(role) {
    authSelectedRole = role === 'owner' ? 'owner' : 'customer';
    userRole = authSelectedRole;
    const label = authSelectedRole === 'owner' ? 'Shop Owner' : 'Customer';
    const choiceLabel = document.getElementById('auth-choice-role-label');
    const loginLabel = document.getElementById('login-role-label');
    if (choiceLabel) choiceLabel.textContent = `${label} account`;
    if (loginLabel) loginLabel.textContent = `${label} account`;
    navigateTo('auth-choice-screen');
}

function openExistingSignup() {
    pendingEmailLogin = false;
    const heading = document.querySelector('#email-verification-screen .brand-title');
    if (heading) heading.textContent = 'Verify Your Email';
    const verifyBtn = document.getElementById('verify-email-btn');
    if (verifyBtn) verifyBtn.textContent = 'Verify Email & Continue';
    const resend = document.getElementById('resend-email-btn');
    if (resend) resend.style.display = '';
    const back = document.querySelector('#email-verification-panel button.cart-btn:last-child');
    if (back) { back.textContent = 'Back to Sign Up'; back.onclick = () => navigateTo('account-type-screen'); }
    userRole = authSelectedRole;
    document.querySelectorAll('.auth-roles .category-box').forEach(el => {
        el.classList.toggle('active', el.dataset.role === authSelectedRole);
    });
    navigateTo('role-screen');
}

function openEmailLogin() {
    const field = document.getElementById('login-email');
    if (field) field.value = '';
    navigateTo('login-screen');
}

async function startEmailLogin() {
    const email = document.getElementById('login-email')?.value.trim() || '';
    authFlowStarted = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        authFlowStarted = false;
        showCustomNotification('Enter a valid email address.'); return;
    }
    const btn = document.getElementById('login-email-btn');
    if (btn) btn.disabled = true;
    try {
        const result = await apiRequest('/api/auth/login/start', {
            method: 'POST', body: JSON.stringify({ email, role: authSelectedRole })
        });
        pendingEmailLogin = true;
        pendingEmailRegistrationId = result.registrationId;
        pendingEmailSignupDetails = { email, role: authSelectedRole, purpose: 'login' };
        const message = document.getElementById('email-verification-message');
        if (message) {
            message.style.color = '#047857';
            message.textContent = `A login code was sent to ${email}. It is valid for 2 minutes.`;
        }
        const heading = document.querySelector('#email-verification-screen .brand-title');
        if (heading) heading.textContent = 'Verify Login Email';
        const verifyBtn = document.getElementById('verify-email-btn');
        if (verifyBtn) verifyBtn.textContent = 'Verify & Log In';
        const resend = document.getElementById('resend-email-btn');
        if (resend) resend.style.display = 'none';
        const back = document.querySelector('#email-verification-panel button.cart-btn');
        if (back) { back.textContent = 'Back to Login'; back.onclick = () => navigateTo('login-screen'); }
        const otpPanel = document.getElementById('email-verification-panel');
        if (otpPanel) otpPanel.style.display = 'block';
        const otp = document.getElementById('signup-email-otp');
        if (otp) { otp.value = ''; otp.focus(); }
        navigateTo('email-verification-screen');
        startEmailOtpCountdown(result.expiresInSeconds || 120);
        showCustomNotification('Check your email for the login OTP.');
    } catch (error) {
        authFlowStarted = false;
        showCustomNotification(error.message || 'Could not send login OTP.');
    } finally { if (btn) btn.disabled = false; }
}

async function loginWithGoogle() {
    authFlowStarted = true;
    try {
        const config = await apiRequest('/api/auth/config');
        if (!config.googleClientId) throw new Error('Google sign-in is not configured. Add GOOGLE_CLIENT_ID to the backend .env file.');
        if (!window.google?.accounts?.oauth2) throw new Error('Google sign-in is still loading. Please try again.');
        const client = google.accounts.oauth2.initTokenClient({
            client_id: config.googleClientId,
            scope: 'openid email profile',
            callback: async (tokenResponse) => {
                if (!tokenResponse.access_token) { authFlowStarted = false; showCustomNotification('Google sign-in was cancelled.'); return; }
                try {
                    const result = await apiRequest('/api/auth/google/login', {
                        method: 'POST', body: JSON.stringify({ accessToken: tokenResponse.access_token, role: authSelectedRole })
                    });
                    authFlowStarted = false;
                    await finishVerifiedDirectSignIn(result, authSelectedRole);
                } catch (error) { authFlowStarted = false; showCustomNotification(error.message || 'Google login failed.'); }
            }
        });
        client.requestAccessToken();
    } catch (error) { authFlowStarted = false; showCustomNotification(error.message || 'Google sign-in is unavailable.'); }
}

function selectRole(role, element) {
    userRole = role === 'owner' ? 'owner' : 'customer';
    const roles = document.querySelectorAll('.auth-roles .category-box');
    roles.forEach(r => r.classList.remove('active'));
    if (element) element.classList.add('active');
}

// Read the visible role choice at click time so the Google callback cannot
// accidentally use the default customer role if the UI state was not synced.
function getSelectedSignupRole() {
    const activeRole = document.querySelector('.auth-roles .category-box.active')?.dataset.role;
    return activeRole === 'owner' ? 'owner' : (activeRole === 'customer' ? 'customer' : userRole);
}

function skipSignup() {
    // Guest browsing is allowed, but this does not create an account or session.
    pendingEmailRegistrationId = null;
    pendingEmailSignupDetails = null;
    authFlowStarted = false;
    navigateTo('home-screen');
}

// --- DIRECT USER-FRIENDLY SIGN-IN ---
async function finishVerifiedDirectSignIn(result, requestedRole) {
    if (!result || result.verified !== true || !result.user) {
        throw new Error('Account setup could not be confirmed. Please try again.');
    }

    const authenticatedRole = result.role;
    if (!['owner', 'customer'].includes(authenticatedRole) || authenticatedRole !== requestedRole) {
        throw new Error('The selected account type could not be confirmed. Please select Customer or Shop Owner again.');
    }
    userRole = authenticatedRole;

    if (userRole === 'owner') {
        currentOwnerId = null;
        isSubscriptionActive = false;
        isPaymentConfirmed = false;
        ownerReferralCode = result.referralCode || '';
    }

    const displayName = result.user.name || 'User';
    customerProfileData = {
        name: displayName,
        email: result.user.email || '',
        provider: 'CityDeals',
        location: result.user.location || '',
        avatar: result.user.avatar || generateInitialsAvatar(displayName),
        orders: []
    };

    isSignedUp = true;

    const banner = document.getElementById('welcome-user-banner');
    const userText = document.getElementById('welcome-username-text');
    if (banner) banner.style.display = 'block';
    if (userText) userText.innerText = customerProfileData.name;

    await loadPersistentShops();

    if (userRole === 'owner') {
        const me = await apiRequest('/api/owner/me');
        currentOwnerId = me.owner.id;
        ownerReferralCode = me.owner.referralCode || ownerReferralCode;

        await loadOwnerProgress();
        await refreshOwnerSubscriptionStatus(0, true);

        if (isSubscriptionActive) {
            showCustomNotification('Welcome back! Your subscription is active.');
            if (shopTemplateCreated && shopDataStore[5]) {
                openShopScreen(5);
            } else {
                proceedToShopCardForm();
            }
        } else {
            showCustomNotification('Account ready! Choose a subscription plan to unlock Shop Card creation.');
            updateInviteProgressUI();
            navigateTo('subscription-plan-screen', null, false, true);
        }
    } else {
        showCustomNotification(result.existing ? `Welcome back, ${customerProfileData.name}!` : 'Profile created! Your customer account is ready.');
        navigateTo('home-screen', null, false, true);
    }
}

function startEmailOtpCountdown(seconds = 120) {
    if (emailOtpCountdownTimer) clearInterval(emailOtpCountdownTimer);
    const message = document.getElementById('email-verification-message');
    let remaining = Math.max(0, Number(seconds) || 120);
    const render = () => {
        if (!message) return;
        if (remaining <= 0) {
            message.style.color = '#b91c1c';
            message.textContent = 'This code has expired. Select Resend Code to receive a new one.';
            clearInterval(emailOtpCountdownTimer);
            emailOtpCountdownTimer = null;
            return;
        }
        const minutes = String(Math.floor(remaining / 60)).padStart(2, '0');
        const secs = String(remaining % 60).padStart(2, '0');
        message.style.color = '#047857';
        message.textContent = `A code was sent to ${pendingEmailSignupDetails?.email || 'your email'}. Enter it within ${minutes}:${secs}.`;
        remaining -= 1;
    };
    render();
    emailOtpCountdownTimer = setInterval(render, 1000);
}

async function resendSignupEmailCode() {
    if (!pendingEmailSignupDetails) {
        showCustomNotification('Please return to sign up and enter your details again.');
        return;
    }
    const resendBtn = document.getElementById('resend-email-btn');
    if (resendBtn) resendBtn.disabled = true;
    try {
        const result = await apiRequest('/api/auth/register/start', {
            method: 'POST',
            body: JSON.stringify(pendingEmailSignupDetails)
        });
        pendingEmailRegistrationId = result.registrationId;
        const otp = document.getElementById('signup-email-otp');
        if (otp) { otp.value = ''; otp.focus(); }
        startEmailOtpCountdown(result.expiresInSeconds || 120);
        showCustomNotification('A new verification code has been sent.');
    } catch (error) {
        const message = document.getElementById('email-verification-message');
        if (message) {
            message.style.color = '#b91c1c';
            message.textContent = error.message || 'Could not resend the code. Please try again.';
        }
        showCustomNotification(error.message || 'Could not resend the verification code.');
    } finally {
        if (resendBtn) resendBtn.disabled = false;
    }
}

async function submitDirectSignIn() {
    authFlowStarted = true;
    const btn = document.getElementById('direct-signin-btn');
    if (btn) btn.disabled = true;

    try {
        const selectedRole = getSelectedSignupRole();
        userRole = selectedRole;
        const name = document.getElementById('signup-name')?.value.trim() || '';
        const email = document.getElementById('signup-email')?.value.trim() || '';
        const location = document.getElementById('signup-location')?.value.trim() || '';
        const referralCode = document.getElementById('signup-referral-code')?.value.trim().toUpperCase() || '';

        if (!name || name.length < 2) throw new Error('Please enter your full name.');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');

        // Starting a fresh email signup means switching away from any old
        // customer/owner session. This prevents a previous login cookie from
        // restoring the old profile while the new email is waiting for OTP.
        try {
            await apiRequest('/api/auth/logout', { method: 'POST', body: '{}' });
        } catch (logoutError) {
            console.warn('Could not clear previous session before email signup:', logoutError.message);
        }

        pendingEmailRegistrationId = null;
        const otpPanel = document.getElementById('email-verification-panel');
        if (otpPanel) otpPanel.style.display = 'none';

        pendingEmailSignupDetails = { name, email, location, role: selectedRole, referralCode };
        const result = await apiRequest('/api/auth/register/start', {
            method: 'POST',
            body: JSON.stringify(pendingEmailSignupDetails)
        });
        pendingEmailRegistrationId = result.registrationId;
        const message = document.getElementById('email-verification-message');
        if (message) {
            message.style.color = '#047857';
            message.textContent = `We sent a 6-digit code to ${email}. It is valid for 2 minutes. Check your Inbox and Spam folder.`;
        }
        const otp = document.getElementById('signup-email-otp');
        if (otp) { otp.value = ''; }
        // The panel is hidden while a new OTP request is in progress.
        // Reveal it only after the server confirms that the email was sent.
        if (otpPanel) otpPanel.style.display = 'block';
        if (btn) btn.style.display = 'none';
        navigateTo('email-verification-screen');
        if (otp) otp.focus();
        startEmailOtpCountdown(result.expiresInSeconds || 120);
        showCustomNotification('Enter the verification code sent to your email.');
        if (result.devCode) showCustomNotification(`Development email code: ${result.devCode}`);
    } catch (error) {
        const panel = document.getElementById('email-verification-panel');
        const message = document.getElementById('email-verification-message');
        if (message) { message.style.color = '#b91c1c'; message.textContent = `Could not send the verification email: ${error.message}`; }
        if (panel) panel.style.display = 'none';
        const continueButton = document.getElementById('direct-signin-btn');
        if (continueButton) continueButton.style.display = '';
        navigateTo('account-type-screen', null, false, true);
        showCustomNotification(error.message || 'Could not send the email verification code.');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function verifySignupEmailCode() {
    const btn = document.getElementById('verify-email-btn');
    const code = document.getElementById('signup-email-otp')?.value.trim() || '';
    if (!pendingEmailRegistrationId) {
        showCustomNotification('Please request an email verification code first.');
        return;
    }
    if (!/^\d{6}$/.test(code)) {
        showCustomNotification('Enter the six-digit code sent to your email.');
        return;
    }
    if (btn) btn.disabled = true;
    try {
        const result = await apiRequest('/api/auth/register/verify', {
            method: 'POST',
            body: JSON.stringify({ registrationId: pendingEmailRegistrationId, code })
        });
        if (result.verified !== true || result.complete !== true || !result.user) {
            throw new Error('Email verification could not be completed. Please try again.');
        }
        pendingEmailRegistrationId = null;
        pendingEmailSignupDetails = null;
        pendingEmailLogin = false;
        if (emailOtpCountdownTimer) clearInterval(emailOtpCountdownTimer);
        emailOtpCountdownTimer = null;
        authFlowStarted = false;
        const panel = document.getElementById('email-verification-panel');
        if (panel) panel.style.display = 'none';
        const continueBtn = document.getElementById('direct-signin-btn');
        if (continueBtn) {
            continueBtn.style.display = '';
            continueBtn.textContent = 'Continue';
        }
        await finishVerifiedDirectSignIn(result, result.role);
    } catch (error) {
        const message = document.getElementById('email-verification-message');
        if (message) {
            message.style.color = '#b91c1c';
            message.textContent = error.message || 'Email verification failed. Check the code and try again.';
        }
        showCustomNotification(error.message || 'Email verification failed.');
    } finally {
        if (btn) btn.disabled = false;
    }
}

// --- SUBSCRIPTION REFERRAL & DUAL OFFER LOGIC ---

async function applySubscriptionReferral() {
    const input = document.getElementById('subscription-referral-input');
    const statusMsg = document.getElementById('subscription-referral-status');
    const priceDisplay = document.getElementById('offer1-price-display');
    const reqText = document.getElementById('offer2-requirement-text');

    if (!input || !statusMsg) return;

    const code = input.value.trim().toUpperCase();
    if (!code) {
        showCustomNotification('Please enter a referral code.');
        return;
    }

    try {
        const result = await apiRequest('/api/owner/referral/apply', {
            method: 'POST',
            body: JSON.stringify({ referralCode: code })
        });

        subscriptionReferralApplied = true;
        subscriptionPrice = result.offer1Price || 1049;
        requiredShopInvites = result.ownerTarget || 3;
        requiredCustomerInvites = result.customerTarget || 7;

        statusMsg.style.display = 'block';
        statusMsg.style.color = '#059669';
        statusMsg.innerText = '✓ Valid referral code applied.';

        if (priceDisplay) {
            priceDisplay.innerHTML = '₹1,049 <span style="text-decoration:line-through;font-size:16px;color:#94a3b8;">₹1,549</span><span>/month</span>';
        }
        if (reqText) {
            reqText.innerHTML = 'Referral discount active! Required invites to unlock ₹49/mo: <strong>3 Shop Owners + 7 Customers</strong>.';
        }

        await loadOwnerProgress();
        showCustomNotification('Valid referral code applied to both offers.');
    } catch (error) {
        subscriptionReferralApplied = false;
        statusMsg.style.display = 'block';
        statusMsg.style.color = '#dc2626';
        statusMsg.innerText = 'Invalid referral code: ' + error.message;
        showCustomNotification(error.message);
    }
}

async function startRazorpaySubscription(offerType) {
    try {
        if (!window.Razorpay) {
            throw new Error('Razorpay Checkout could not load. Check your internet connection.');
        }

        const created = await apiRequest('/api/subscriptions/create', {
            method: 'POST',
            body: JSON.stringify({ offerType })
        });

        const checkout = new Razorpay({
            key: created.keyId,
            subscription_id: created.subscriptionId,
            name: 'Deals of Local',
            description: offerType === 2
                ? 'Offer 2 · ₹49 monthly subscription'
                : `Offer 1 · ₹${created.price} monthly subscription`,
            image: '',
            theme: { color: '#0284c7' },
            // Razorpay's UPI Collect flow was deprecated for new registrations
            // from 28-Feb-2026. On mobile web, use UPI Intent instead.
            // This also prevents Checkout from presenting the obsolete
            // 'Pay with UPI ID/Number' collect flow where it is unsupported.
            config: {
                display: {
                    hide: [
                        { method: 'upi', flows: ['collect'] }
                    ]
                }
            },
            handler: async function (response) {
                try {
                    const verified = await apiRequest('/api/subscriptions/verify', {
                        method: 'POST',
                        body: JSON.stringify(response)
                    });

                    selectedOfferType = offerType;
                    subscriptionPrice = created.price;
                    isPaymentConfirmed = false;
                    isSubscriptionActive = false;

                    showCustomNotification(
                        verified.message || 'Payment verified! Preparing your Shop Card creation screen...'
                    );
                    await refreshOwnerSubscriptionStatus(0, true);
                } catch (error) {
                    showCustomNotification(error.message || 'Could not verify the subscription payment.');
                }
            },
            modal: {
                ondismiss: function () {
                    if (offerType === 2) {
                        const selectBtn = document.getElementById('select-offer2-btn');
                        if (selectBtn) {
                            selectBtn.disabled = false;
                            selectBtn.innerText = 'Select Offer 2 & Pay ₹49/month';
                        }
                    }
                    showCustomNotification('Payment window closed. No payment confirmation was received. You can select the offer and try again.');
                }
            }
        });

        // Capture Razorpay's structured failure details so checkout errors are diagnosable.
        // Do not treat a failed/closed checkout as a successful subscription.
        checkout.on('payment.failed', function (response) {
            const error = response?.error || {};
            const metadata = error.metadata || {};
            const diagnostic = {
                code: error.code || null,
                description: error.description || null,
                source: error.source || null,
                step: error.step || null,
                reason: error.reason || null,
                paymentId: metadata.payment_id || null,
                orderId: metadata.order_id || null
            };
            console.error('[Razorpay payment.failed]', diagnostic);
            const reason = error.reason || error.code || 'unknown';
            const description = error.description || 'Razorpay could not complete this payment.';
            showCustomNotification(`Payment failed: ${description} (${reason}). Try another enabled payment method. If UPI still fails, ask Razorpay to confirm UPI Autopay and UPI Intent are enabled for your account.`);
        });

        checkout.open();
    } catch (error) {
        showCustomNotification(error.message || 'Could not start subscription payment.');
    }
}

function selectOffer1Payment() {
    selectedOfferType = 1;
    startRazorpaySubscription(1);
}

async function copyOwnerReferralCode() {
    if (!ownerReferralCode) {
        showCustomNotification('Your referral code is still loading.');
        return;
    }

    try {
        await navigator.clipboard.writeText(ownerReferralCode);
        showCustomNotification('Referral code copied. Share it with people joining CityDeals.');
    } catch (_) {
        window.prompt('Copy your referral code:', ownerReferralCode);
    }
}

async function activateOffer2Enrollment() {
    selectedOfferType = 2;
    await loadOwnerProgress();
    isOffer2Enrolled = true;
    const selectBtn = document.getElementById('select-offer2-btn');
    const progressBox = document.getElementById('offer2-progress-box');
    const codeDisplay = document.getElementById('owner-unique-code-display');
    if (selectBtn) { selectBtn.innerText = '✓ Offer 2 Selected'; selectBtn.disabled = true; }
    if (codeDisplay) codeDisplay.innerText = ownerReferralCode || 'Loading…';
    if (progressBox) progressBox.style.display = 'block';
    updateInviteProgressUI();
    showCustomNotification('Offer 2 selected. Continue to the ₹49/month payment now; temporary upload limits apply until invitations are completed.');
    startRazorpaySubscription(2);
}

async function loadOwnerProgress() {
    try {
        const result = await apiRequest('/api/owner/progress');

        ownerInvitedShopsCount = result.shopOwners || 0;
        ownerInvitedCustomersCount = result.customers || 0;
        requiredShopInvites = result.ownerTarget || (subscriptionReferralApplied ? 3 : 5);
        requiredCustomerInvites = result.customerTarget || (subscriptionReferralApplied ? 7 : 10);
        subscriptionReferralApplied = result.usedReferralCode === true;
        ownerReferralCode = result.referralCode || ownerReferralCode;

        const priceDisplay = document.getElementById('offer1-price-display');
        const reqText = document.getElementById('offer2-requirement-text');

        if (subscriptionReferralApplied && priceDisplay) {
            priceDisplay.innerHTML = '₹1,049 <span style="text-decoration:line-through;font-size:16px;color:#94a3b8;">₹1,549</span><span>/month</span>';
        }
        if (subscriptionReferralApplied && reqText) {
            reqText.innerHTML = 'Referral discount active! Required invites to unlock ₹49/mo: <strong>3 Shop Owners + 7 Customers</strong>.';
        }

        updateInviteProgressUI();
        return result;
    } catch (error) {
        console.warn('Could not load invite progress:', error.message);
        return null;
    }
}

async function refreshOwnerSubscriptionStatus(attempt = 0, redirectOnActive = false) {
    try {
        const status = await apiRequest('/api/owner/subscription-status');

        isSubscriptionActive = status.cardActive === true;
        isPaymentConfirmed = isSubscriptionActive;
        if (status.price) subscriptionPrice = Number(status.price);
        if (status.offerType) {
            selectedOfferType = Number(status.offerType);
            if (selectedOfferType === 2) isOffer2Enrolled = true;
        }

        if (isSubscriptionActive && redirectOnActive) {
            proceedToShopCardForm();
        } else if (status.status === 'pending_activation' && attempt < 12) {
            if (attempt === 0) {
                showCustomNotification('Payment verified. Waiting for Razorpay activation confirmation…');
            }
            setTimeout(() => {
                refreshOwnerSubscriptionStatus(attempt + 1, redirectOnActive);
            }, 5000);
        }

        return status;
    } catch (error) {
        if (attempt === 0) {
            showCustomNotification(error.message || 'Could not refresh subscription status.');
        }
        return null;
    }
}

function updateInviteProgressUI() {
    const shopCountEl = document.getElementById('invite-shop-count');
    const custCountEl = document.getElementById('invite-customer-count');
    const payBtn = document.getElementById('offer2-pay-btn');
    const lockNote = document.getElementById('offer2-lock-note');
    if (shopCountEl) shopCountEl.innerText = `${ownerInvitedShopsCount} / ${requiredShopInvites}`;
    if (custCountEl) custCountEl.innerText = `${ownerInvitedCustomersCount} / ${requiredCustomerInvites}`;
    const targetReached = ownerInvitedShopsCount >= requiredShopInvites && ownerInvitedCustomersCount >= requiredCustomerInvites;
    if (lockNote) {
        lockNote.style.color = targetReached ? '#059669' : '#b45309';
        lockNote.innerText = targetReached
            ? 'Invite eligibility completed! Your full Offer 2 upload limits are unlocked.'
            : 'After paying ₹49/month, you can use 1 video, 1 offer post and 3 products until the invitation target is completed.';
    }
    if (payBtn) { payBtn.disabled = false; payBtn.innerText = 'Pay ₹49/month'; }
}

async function selectOffer2Payment() {
    selectedOfferType = 2;
    isOffer2Enrolled = true;
    startRazorpaySubscription(2);
}

function renewMonthlySubscription() {
    showCustomNotification('Your subscription renews automatically through Razorpay. You do not need to pay again manually each month.');
    refreshOwnerSubscriptionStatus();
}

function updateOwnerGoogleProfilePreview() {
    const avatar = document.getElementById('owner-google-avatar-preview');
    const name = document.getElementById('owner-google-name-preview');
    const email = document.getElementById('owner-google-email-preview');
    if (name) name.innerText = customerProfileData.name || 'Shop Owner';
    if (email) email.innerText = customerProfileData.email || '';
    if (avatar) {
        if (customerProfileData.avatar) {
            avatar.src = customerProfileData.avatar;
            avatar.style.display = 'block';
        } else {
            avatar.removeAttribute('src');
            avatar.style.display = 'none';
        }
    }
}

function proceedToShopCardForm() {
    if (userRole !== 'owner') {
        showCustomNotification('Only a shop owner account can create a Shop Card.');
        return;
    }
    if (!isPaymentConfirmed) {
        showCustomNotification('You must complete your plan requirements and payment before creating a Shop Card.');
        navigateTo('subscription-plan-screen', null, false, true);
        return;
    }

    const createName = document.getElementById('create-shop-name');
    const createAddr = document.getElementById('create-shop-address');
    const titleEl = document.getElementById('profile-creation-title');

    if (createName && !createName.value) createName.value = customerProfileData.name ? `${customerProfileData.name}'s Store` : '';
    if (createAddr && !createAddr.value) createAddr.value = customerProfileData.location || '';
    if (titleEl) titleEl.innerText = shopTemplateCreated ? 'Edit Your Shop Card' : 'Create Your Shop Card';
    updateOwnerGoogleProfilePreview();

    navigateTo('profile-creation-screen', null, false, true);
}

// --- PROFILE AVATAR UPLOAD ---
function triggerProfileAvatarUpload() {
    const input = document.getElementById('profile-avatar-upload');
    if (input) input.click();
}

async function handleProfileAvatarChange(input) {
    if (input.files && input.files[0]) {
        try {
            const newUrl = await fileToDataUrl(input.files[0]);
            await apiRequest('/api/user/avatar', {
                method: 'POST',
                body: JSON.stringify({ avatar: newUrl })
            });
            customerProfileData.avatar = newUrl;
            if (userRole === 'owner' && shopDataStore[5] && !shopDataStore[5].image) {
                shopDataStore[5].image = newUrl;
            }
            showCustomNotification('Profile picture updated!');
            openProfileTab(document.querySelectorAll('.nav-item')[3]);
        } catch (error) {
            showCustomNotification(error.message || 'Could not update profile picture.');
        }
    }
}

async function logoutToAuth() {
    try { await apiRequest('/api/auth/logout', { method: 'POST', body: '{}' }); } catch (_) {}
    currentOwnerId = null;
    userRole = 'customer';
    shopTemplateCreated = false;
    isSignedUp = false;
    isPaymentConfirmed = false;
    isSubscriptionActive = false;
    isOffer2Enrolled = false;
    selectedOfferType = null;
    subscriptionReferralApplied = false;
    subscriptionPrice = 1549;
    ownerReferralCode = '';
    ownerInvitedShopsCount = 0;
    ownerInvitedCustomersCount = 0;
    requiredShopInvites = 5;
    requiredCustomerInvites = 10;
    customerProfileData = { name: '', email: '', provider: '', location: '', avatar: '', orders: [] };
    const banner = document.getElementById('welcome-user-banner');
    if (banner) banner.style.display = 'none';
    navigateTo('home-screen');
}

function getTotalMessageThreadsCount() {
    let count = 0;
    if (userRole === 'owner' && shopDataStore[5]) {
        count += Object.keys(shopDataStore[5].chats).length;
    }
    const custName = customerProfileData.name || 'Customer';
    Object.keys(shopDataStore).forEach(id => {
        if (parseInt(id) === 5 && userRole === 'owner') return;
        const shop = shopDataStore[id];
        if (shop.chats && shop.chats[custName] && shop.chats[custName].length > 0) {
            count++;
        }
    });
    return count;
}

function openProfileTab(navBtnElement) {
    const container = document.getElementById('profile-container-content');
    if (!container) return;

    if (!isSignedUp && !shopTemplateCreated) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 30px 10px;">
                <h3>Sign in to CityDeals</h3>
                <p>Quickly sign in to save shops, message owners, or list your business.</p>
                <button class="checkout-btn" style="margin-top: 15px;" onclick="openAccountAccess()">Continue to Sign In</button>
            </div>
            <div class="profile-menu-list" style="margin-top: 20px;">
                <div class="menu-item" onclick="openPolicyScreen('return')">📄 Return Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('refund')">📄 Refund Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('privacy')">🔒 Privacy Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('disclaimer')">⚠️ Disclaimer</div>
                <div class="menu-item" onclick="openPolicyScreen('about')">📞 About & Contact</div>
            </div>
        `;
        navigateTo('user-profile-screen', navBtnElement);
        return;
    }

    const msgCount = getTotalMessageThreadsCount();
    const avatarHtml = customerProfileData.avatar
        ? `<img src="${customerProfileData.avatar}" alt="Profile Avatar">`
        : `<div class="user-avatar-placeholder">${userRole === 'owner' ? '🏪' : '👤'}</div>`;

    if (userRole === 'owner') {
        const ownerShop = shopDataStore[5];
        const planLabel = isSubscriptionActive
            ? (selectedOfferType === 2 && !(ownerInvitedShopsCount >= requiredShopInvites && ownerInvitedCustomersCount >= requiredCustomerInvites)
                ? `Offer 2 active · ₹49/month · 1 video, 1 post, 3 products until invite target`
                : `Active (₹${subscriptionPrice}/month)`)
            : (isOffer2Enrolled ? 'Offer 2 selected · ₹49/month' : 'Pending Plan Selection');

        container.innerHTML = `
            <div class="user-card">
                <div class="avatar-edit-wrapper" onclick="triggerProfileAvatarUpload()" title="Change Profile Picture">
                    ${avatarHtml}
                    <span class="avatar-camera-badge">📷</span>
                </div>
                <h2>${customerProfileData.name || 'Shop Owner'}</h2>
                <p style="font-size:11px; color:#0284c7; font-weight:700;">Signed in as ${customerProfileData.email || 'Member'}</p>
                <p>${ownerShop ? ownerShop.name : 'My Storefront'}</p>
                <p>📍 ${ownerShop ? ownerShop.location : customerProfileData.location}</p>
                <div style="margin-top: 12px; background: #f0fdf4; border: 1px dashed #10b981; padding: 10px; border-radius: 10px; text-align: left;">
                    <p style="font-size: 11px; color: #047857; font-weight:700; margin-bottom:2px;">Your Invite Code:</p>
                    <strong style="font-size: 15px; color: #065f46;">${ownerReferralCode || 'Loading…'}</strong>
                    <p style="font-size: 11px; color: #334155; margin-top: 6px;">
                        Invites: <strong>${ownerInvitedShopsCount}/${requiredShopInvites} Shops</strong> &bull; <strong>${ownerInvitedCustomersCount}/${requiredCustomerInvites} Customers</strong>
                    </p>
                    <p style="font-size: 11px; color: #047857; margin-top: 4px; font-weight:700;">
                        Plan: ${planLabel}
                    </p>
                </div>
            </div>
            ${ownerShop ? `<div id="owner-verification-panel" class="auth-box" style="margin:14px 0;text-align:left;">
                <h3>DEALS OF LOCAL – VERIFY CUSTOMER</h3>
                <label>Customer ID</label><input id="verify-customer-id" class="google-search-bar" placeholder="DOL-C10245">
                <label style="display:block;margin-top:8px;">Product</label><select id="verify-product-select" class="google-search-bar">${(ownerShop.products || []).map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)} — ₹${escapeHtml(p.currentPrice)}</option>`).join('')}</select>
                <button class="checkout-btn" style="width:100%;margin-top:10px;" onclick="startOwnerCustomerVerification()">Continue</button>
                <div id="owner-verification-step" style="margin-top:10px;"></div>
                <div id="owner-redemption-history" style="margin-top:12px;"></div>
            </div>` : ''}
            <div class="profile-menu-list">
                <div class="menu-item" onclick="openMessagesInbox()">💬 Messages <span class="badge">${msgCount}</span></div>
                ${ownerShop
                    ? `<div class="menu-item" onclick="openShopScreen(5)">🏪 View My Storefront</div>
                       <div class="menu-item" onclick="openShopOwnerEditProfile()">✏️ Edit Shop Profile</div>
                       <div class="menu-item" onclick="renewMonthlySubscription()">💳 Pay Monthly ₹${subscriptionPrice} Renewal</div>`
                    : `<div class="menu-item" onclick="updateInviteProgressUI(); navigateTo('subscription-plan-screen', null, false, true)">➕ Unlock & Create Shop Card</div>`
                }
                <div class="menu-item" onclick="openPolicyScreen('return')">📄 Return Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('refund')">📄 Refund Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('privacy')">🔒 Privacy Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('disclaimer')">⚠️ Disclaimer</div>
                <div class="menu-item" onclick="openPolicyScreen('about')">📞 About & Contact</div>
                <div class="menu-item text-danger" onclick="logoutToAuth()">Log Out</div>
            </div>
        `;
    } else {
        let ordersHtml = '';
        if (customerProfileData.orders.length === 0) {
            ordersHtml = '<p style="font-size: 13px; color: #64748b;">No active or past orders found.</p>';
        } else {
            ordersHtml = customerProfileData.orders.map(o => `
                <div class="profile-order-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                        <strong>📦 ${o.item} (Qty: ${o.qty})</strong>
                        <span style="font-size: 12px; font-weight: 700; color: #059669;">₹${o.total}</span>
                    </div>
                    <p style="font-size: 12px; color: #475569;">Store: ${o.shopName}</p>
                </div>
            `).join('');
        }

        container.innerHTML = `
            <div class="user-card">
                <div class="avatar-edit-wrapper" onclick="triggerProfileAvatarUpload()" title="Change Profile Picture">
                    ${avatarHtml}
                    <span class="avatar-camera-badge">📷</span>
                </div>
                <h2 id="user-name">${escapeHtml(customerProfileData.name || 'Customer')}</h2>
                <p id="user-email">${escapeHtml(customerProfileData.email || '')}</p>
                <p style="font-size:11px; color:#0284c7; font-weight:700;">Verified Member</p>
                ${customerProfileData.location ? `<p id="user-location" style="margin-top: 4px; color: var(--primary-blue); font-weight: 600;">📍 ${escapeHtml(customerProfileData.location)}</p>` : ''}
            </div>
            
            <div class="auth-box" style="margin-bottom: 20px;">
                <h3 style="text-align: left; margin-bottom: 10px;">📦 My Order History</h3>
                ${ordersHtml}
            </div>
            <div id="customer-referral-panel"><div class="auth-box">Loading referral and discount details…</div></div>

            <div class="profile-menu-list">
                <div class="menu-item" onclick="openMessagesInbox()">💬 Messages <span class="badge">${msgCount}</span></div>
                <div class="menu-item" onclick="openCartScreen()">🛒 My Cart <span id="cart-badge-profile" class="badge">0</span></div>
                <div class="menu-item" onclick="showCustomNotification('Saved Address: ${customerProfileData.location}')">📍 My Delivery Addresses</div>
                <div class="menu-item" onclick="openPolicyScreen('return')">📄 Return Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('refund')">📄 Refund Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('privacy')">🔒 Privacy Policy</div>
                <div class="menu-item" onclick="openPolicyScreen('disclaimer')">⚠️ Disclaimer</div>
                <div class="menu-item" onclick="openPolicyScreen('about')">📞 About & Contact</div>
                <div class="menu-item text-danger" onclick="logoutToAuth()">Log Out</div>
            </div>
        `;
        updateCartBadge();
    }
    navigateTo('user-profile-screen', navBtnElement);
    if (userRole === 'customer') loadCustomerReferralPanel();
    if (userRole === 'owner' && shopDataStore[5]) loadOwnerRedemptionHistory();
}

async function openMessagesInbox() {
    const listContainer = document.getElementById('inbox-threads-list');
    if (!listContainer) return;
    listContainer.innerHTML = '<p class="muted">Loading saved messages…</p>';
    try {
        if (userRole === 'owner') {
            const result = await apiRequest('/api/owner/messages');
            const shop = shopDataStore[5];
            if (shop && result.shopId) shop.serverId = result.shopId;
            const threads = result.threads || [];
            listContainer.innerHTML = threads.length ? threads.map(thread => `
                <div class="whatsapp-chat-item" onclick="openOwnerChatThread('${thread.customerId}')">
                    <div class="whatsapp-avatar">${String(thread.customerName || 'C').charAt(0).toUpperCase()}</div>
                    <div class="whatsapp-info"><h4>${escapeHtml(thread.customerName)} <span style="font-size:11px;color:#0284c7">(Customer)</span></h4><p>${escapeHtml(thread.lastMessage?.text || '')}</p></div>
                </div>`).join('') : '<div class="empty-state"><h3>No Messages Yet</h3><p>Customer messages will appear here.</p></div>';
        } else {
            const entries = Object.entries(shopDataStore).filter(([, shop]) => shop.serverId);
            const threads = [];
            for (const [key, shop] of entries) {
                try {
                    const result = await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/messages`);
                    if (result.messages?.length) threads.push({ key, shop, last: result.messages[result.messages.length - 1] });
                } catch (_) {}
            }
            listContainer.innerHTML = threads.length ? threads.map(thread => `
                <div class="whatsapp-chat-item" onclick="activeShopId='${thread.key}'; openChatScreen()">
                    <div class="whatsapp-avatar">${String(thread.shop.name || 'S').charAt(0).toUpperCase()}</div>
                    <div class="whatsapp-info"><h4>${escapeHtml(thread.shop.name)} <span style="font-size:11px;color:#10b981">(Shop)</span></h4><p>${escapeHtml(thread.last.text || '')}</p></div>
                </div>`).join('') : '<div class="empty-state"><h3>No Messages Yet</h3><p>Open a shop and send a message to start a conversation.</p></div>';
        }
    } catch (error) {
        listContainer.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
    }
    navigateTo('messages-inbox-screen');
}

async function startOwnerCustomerVerification() {
    const customerId = document.getElementById('verify-customer-id')?.value.trim() || '';
    const productId = document.getElementById('verify-product-select')?.value || '';
    const output = document.getElementById('owner-verification-step');
    if (!customerId || !productId) { showCustomNotification('Enter the Customer ID and select a product.'); return; }
    try {
        const result = await apiRequest('/api/owner/verification/start', { method: 'POST', body: JSON.stringify({ customerId, productId }) });
        output.innerHTML = `<p><strong>${escapeHtml(result.customerName)}</strong> · ${escapeHtml(result.customerId)} · ${escapeHtml(result.registrationType)}</p><p>Current discount: <strong>${result.discountPercent}%</strong></p><p>Referral reward: <strong>${result.rewardUnlocked ? 'Unlocked' : 'Not yet unlocked'}</strong></p><p>Ask the customer to open My Profile and show their active verification code.</p><p>Code expires in <strong id="owner-verification-countdown">05:00</strong></p><input id="owner-verification-code" class="google-search-bar" inputmode="numeric" maxlength="6" placeholder="Enter customer's 6-digit code"><button class="checkout-btn" style="width:100%;margin-top:8px;" onclick="confirmOwnerCustomerVerification('${escapeHtml(result.verificationId)}')">Confirm Purchase</button>`;
        if (ownerVerificationTimer) clearInterval(ownerVerificationTimer);
        const expiry = result.expiresAt;
        ownerVerificationTimer = setInterval(() => {
            const left = Math.max(0, expiry - Date.now());
            const timer = document.getElementById('owner-verification-countdown');
            if (timer) timer.textContent = `${String(Math.floor(left/60000)).padStart(2,'0')}:${String(Math.floor((left%60000)/1000)).padStart(2,'0')}`;
            if (!left && ownerVerificationTimer) { clearInterval(ownerVerificationTimer); ownerVerificationTimer = null; }
        }, 1000);
        showCustomNotification('Verification started. Ask the customer to refresh My Profile and show the active code.');
    } catch (error) { output.textContent = error.message; }
}
async function confirmOwnerCustomerVerification(verificationId) {
    const code = document.getElementById('owner-verification-code')?.value.trim() || '';
    try {
        const result = await apiRequest('/api/owner/verification/confirm', { method: 'POST', body: JSON.stringify({ verificationId, code }) });
        if (ownerVerificationTimer) { clearInterval(ownerVerificationTimer); ownerVerificationTimer = null; }
        const r = result.redemption;
        const output = document.getElementById('owner-verification-step');
        if (output) output.innerHTML = `<p><strong>Purchase verified!</strong></p><p>Original price: ₹${Number(r.originalPrice).toFixed(2)}</p><p>Discount (${r.discountPercent}%): ₹${Number(r.discountAmount).toFixed(2)}</p><p>Customer pays: <strong>₹${Number(r.finalPrice).toFixed(2)}</strong></p><p>Payment is collected directly by your shop.</p>`;
        showCustomNotification('Purchase recorded successfully.');
        loadOwnerRedemptionHistory();
    } catch (error) { showCustomNotification(error.message); }
}
async function loadOwnerRedemptionHistory() {
    const target = document.getElementById('owner-redemption-history');
    if (!target || userRole !== 'owner') return;
    try {
        const data = await apiRequest('/api/owner/redemptions');
        target.innerHTML = '<h4>Redemption history</h4>' + ((data.redemptions || []).slice(0,10).map(r => `<p style="font-size:12px;border-bottom:1px solid var(--border-color);padding:6px 0;">${escapeHtml(r.customerCode)} · ${escapeHtml(r.productName)} · ₹${Number(r.finalPrice).toFixed(2)} · ${escapeHtml(r.istDate)}</p>`).join('') || '<p>No verified purchases yet.</p>');
    } catch (error) { target.textContent = error.message; }
}

async function loadCustomerReferralPanel() {
    if (userRole !== 'customer') return;
    const container = document.getElementById('customer-referral-panel');
    if (!container) return;
    try {
        const data = await apiRequest('/api/customer/me');
        customerReferralData = data;
        container.innerHTML = `
          <div class="auth-box" style="margin:14px 0;">
            <h3 style="margin-bottom:10px;">MY REFERRAL PROGRAM</h3>
            <p><strong>Customer ID:</strong> ${escapeHtml(data.customerId)} <button class="cart-btn" onclick="copyReferralValue('${escapeHtml(data.customerId)}')">Copy</button></p>
            <p><strong>My referral code:</strong> ${escapeHtml(data.referralCode)} <button class="cart-btn" onclick="copyReferralValue('${escapeHtml(data.referralCode)}')">Copy</button></p>
            <p>Registration category: <strong>${escapeHtml(data.registrationType)}</strong></p>
            <p>Initial discount: <strong>${data.initialDiscount}%</strong></p>
            <p>Successful referrals: <strong>${data.successfulReferrals}/${data.target}</strong></p>
            <div style="height:9px;background:#e2e8f0;border-radius:8px;margin:8px 0;overflow:hidden;"><div style="height:100%;width:${Math.min(100,data.successfulReferrals/Math.max(1,data.target)*100)}%;background:#16a34a;"></div></div>
            <p>Additional reward: <strong>${data.additionalDiscount}%</strong></p>
            <p>Current total discount: <strong>${data.currentDiscount}%</strong></p>
            <p>Reward status: <strong>${data.rewardUnlocked ? 'Unlocked permanently' : `${data.referralsRemaining} more eligible customers required`}</strong></p>
            <hr style="margin:12px 0;">
            <p><strong>Today's discounted product allowance:</strong> ${data.dailyRemaining} of 3 remaining</p>
            ${data.pendingVerifications?.length ? `<h4 style="margin-top:12px;">Active shop verification codes</h4>${data.pendingVerifications.map(v=>`<div style="padding:9px;background:#f8fafc;border-radius:8px;margin-top:8px;"><strong>${escapeHtml(v.code)}</strong> — ${escapeHtml(v.shopName)} / ${escapeHtml(v.productName)}<br><small>Expires: ${new Date(v.expiresAt).toLocaleTimeString('en-IN')}</small></div>`).join('')}` : ''}
          </div>`;
    } catch (error) { container.innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`; }
}
async function copyReferralValue(value) {
    try { await navigator.clipboard.writeText(value); showCustomNotification('Copied successfully.'); }
    catch (_) { window.prompt('Copy:', value); }
}
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function openShopOwnerEditProfile() {
    if (!isPaymentConfirmed) {
        showCustomNotification('Complete your plan and payment first to unlock Shop Card creation.');
        navigateTo('subscription-plan-screen', null, false, true);
        return;
    }

    const ownerShop = shopDataStore[5];
    if (ownerShop) {
        document.getElementById('create-shop-name').value = ownerShop.name;
        document.getElementById('create-shop-tagline').value = ownerShop.tagline;
        document.getElementById('create-shop-address').value = ownerShop.location.split(' | ')[0].replace('📍 ', '');
        document.getElementById('create-shop-phone').value = ownerShop.phone || '';
        document.getElementById('create-shop-category').value = normalizeShopCategory(ownerShop.category);
        document.getElementById('create-shop-delivery').value = ownerShop.hasDelivery ? 'true' : 'false';
        document.getElementById('profile-creation-title').innerText = 'Edit Your Shop Card';
    }
    navigateTo('profile-creation-screen', null, false, true);
}

async function submitShopCreation() {
    if (!isPaymentConfirmed) {
        showCustomNotification('Your subscription must be active before creating a Shop Card.');
        navigateTo('subscription-plan-screen', null, false, true);
        return;
    }
    const sName = document.getElementById('create-shop-name').value.trim();
    const sTagline = document.getElementById('create-shop-tagline').value.trim();
    const sAddress = document.getElementById('create-shop-address').value.trim();
    const openTime = document.getElementById('shop-open-hour').value;
    const closeTime = document.getElementById('shop-close-hour').value;
    const sPhone = document.getElementById('create-shop-phone').value.trim();
    const sCategory = normalizeShopCategory(document.getElementById('create-shop-category').value);
    const sDelivery = document.getElementById('create-shop-delivery').value === 'true';
    const imageInput = document.getElementById('create-shop-image-file');
    if (!sName || !sAddress || !/^\d{10}$/.test(sPhone)) {
        showCustomNotification('Enter the Shop Name, Address and a valid 10-digit Contact Number.');
        return;
    }
    try {
        const existing = shopDataStore[5];
        const image = imageInput?.files?.[0] ? await fileToDataUrl(imageInput.files[0]) : (existing?.image || customerProfileData.avatar || '');
        const result = await apiRequest('/api/owner/shop', {
            method: 'POST',
            body: JSON.stringify({ name: sName, tagline: sTagline, address: sAddress, openTime, closeTime, phone: sPhone, category: sCategory, hasDelivery: sDelivery, image })
        });
        const remote = result.shop;
        shopDataStore[5] = {
            ...remote, serverId: remote.id, name: remote.name, tagline: remote.tagline,
            location: remote.location, image: remote.image, hasDelivery: remote.hasDelivery,
            isOwner: true, rating: Number(remote.rating || 0), ratingCount: Number(remote.ratingCount || 0),
            userHasRated: false, videos: remote.videos || [],
            offers: (remote.offers || []).map(x => typeof x === 'string' ? x : x.image),
            products: remote.products || [], chats: remote.chats || {}, orders: []
        };
        shopTemplateCreated = true;
        isSignedUp = true;
        userRole = 'owner';
        const banner = document.getElementById('welcome-user-banner');
        const userText = document.getElementById('welcome-username-text');
        if (banner) banner.style.display = 'block';
        if (userText) userText.innerText = customerProfileData.name || 'Store Owner';
        showCustomNotification('Shop Card saved to your CityDeals account.');
        renderSortedHomeFeed('all');
        openShopScreen(5);
    } catch (error) { showCustomNotification(error.message); }
}

function tryOpenShop(shopId) {
    const shop = shopDataStore[shopId];
    if (!isSignedUp && (String(shopId) === '4' || (shop && shop.serverId))) {
        showCustomNotification('Sign in to view more shops!');
        navigateTo('account-type-screen', null, false, true);
        return;
    }
    openShopScreen(shopId);
}

function renderSortedHomeFeed(selectedCategory) {
    const homeFeed = document.getElementById('home-shop-feed');
    if (!homeFeed) return;

    let shopIds = Object.keys(shopDataStore);
    shopIds.sort((a, b) => Number(shopDataStore[b].rating || 0) - Number(shopDataStore[a].rating || 0));

    homeFeed.innerHTML = '';
    let visibleCount = 0;

    shopIds.forEach(id => {
        const shop = shopDataStore[id];
        if (selectedCategory !== 'all' && normalizeShopCategory(shop.category) !== selectedCategory) {
            return;
        }

        visibleCount++;
        const isHidden = (visibleCount > 3 && !isSignedUp);

        const card = document.createElement('div');
        card.className = 'shop-card';
        card.style.display = isHidden ? 'none' : 'block';
        card.setAttribute('data-shop-id', id);
        card.setAttribute('data-category', normalizeShopCategory(shop.category));
        card.setAttribute('data-delivery', shop.hasDelivery ? 'true' : 'false');
        card.onclick = function() {
            tryOpenShop(id);
        };

        card.innerHTML = `
            ${shop.image ? `<img src="${escapeHtml(shop.image)}" alt="Shop">` : '<div style="height:120px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-weight:700;">No Image</div>'}
            <div class="shop-card-info">
                <div class="shop-card-details">
                    <h3>${escapeHtml(shop.name)}</h3>
                    <p>${escapeHtml(shop.tagline)}</p>
                    <p class="location">${escapeHtml(shop.location.split(' | ')[0])}</p>
                    <p class="shop-card-rating">${Number(shop.rating || 0).toFixed(1)} ★</p>
                </div>
                <button class="save-btn" onclick="toggleSave(event, this)" title="Save shop">
                    <svg viewBox="0 0 24 24"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg>
                </button>
            </div>
        `;
        homeFeed.appendChild(card);
    });

    if (visibleCount === 0) {
        homeFeed.innerHTML = '<div class="dol-empty-state"><strong>No local shops yet</strong><span>New verified shops will appear here when owners publish their Shop Cards.</span></div>';
    }
}

function renderSearchFeed(query = '') {
    const searchFeed = document.getElementById('search-shop-feed');
    if (!searchFeed) return;

    let shopIds = Object.keys(shopDataStore);
    searchFeed.innerHTML = '';
    const q = query.toLowerCase();
    let visibleCount = 0;

    shopIds.forEach(id => {
        const shop = shopDataStore[id];
        const title = shop.name.toLowerCase();
        const location = shop.location.toLowerCase();
        const tagline = shop.tagline.toLowerCase();

        if (!q || title.includes(q) || location.includes(q) || tagline.includes(q)) {
            visibleCount++;
            const isHidden = (visibleCount > 3 && !isSignedUp);

            const card = document.createElement('div');
            card.className = 'shop-card';
            card.style.display = isHidden ? 'none' : 'block';
            card.setAttribute('data-shop-id', id);
            card.onclick = function() {
                tryOpenShop(id);
            };

            card.innerHTML = `
                ${shop.image ? `<img src="${escapeHtml(shop.image)}" alt="Shop">` : '<div style="height:120px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-weight:700;">No Image</div>'}
                <div class="shop-card-info">
                    <div class="shop-card-details">
                        <h3>${escapeHtml(shop.name)}</h3>
                        <p>${escapeHtml(shop.tagline)}</p>
                        <p class="location">${escapeHtml(shop.location.split(' | ')[0])}</p>
                        <p class="shop-card-rating">${Number(shop.rating || 0).toFixed(1)} ★</p>
                    </div>
                    <button class="save-btn" onclick="toggleSave(event, this)" title="Save shop">
                        <svg viewBox="0 0 24 24"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg>
                    </button>
                </div>
            `;
            searchFeed.appendChild(card);
        }
    });

    if (visibleCount === 0) {
        searchFeed.innerHTML = '<div class="dol-empty-state"><strong>No matching shops</strong><span>Try another search, or check back as more local shops join.</span></div>';
    }
    if (visibleCount > 3 && !isSignedUp) {
        showCustomNotification('Sign in to view more search results!');
        navigateTo('account-type-screen', null, false, true);
    }
}

function openShopScreen(shopId) {
    activeShopId = shopId;
    const shop = shopDataStore[shopId];
    if (!shop) return;

    const formattedTitle = shop.name.toLowerCase().replace(/\s+/g, '_');

    document.getElementById('shop-bio-title').innerText = shop.name;
    document.getElementById('shop-bio-tagline').innerText = shop.tagline;
    document.getElementById('shop-bio-loc').innerText = `📍 ${shop.location}`;

    const ratingContainer = document.getElementById('shop-rating-container');
    if (ratingContainer) {
        ratingContainer.innerHTML = `
            <div class="playstore-rating-box">
                <div class="playstore-score-col">
                    <span class="playstore-big-num">${Number(shop.rating || 0).toFixed(1)}</span>
                    <div class="playstore-stars-static">${getPlayStoreStars(Number(shop.rating || 0))}</div>
                    <span class="playstore-review-count">${Number(shop.ratingCount || 0)} reviews</span>
                </div>
                <div class="playstore-rate-action">
                    ${shop.userHasRated ? '<span class="playstore-rate-label" style="color:var(--playstore-green); font-weight:700;">Rated by you</span>' : 
                        `<span class="playstore-rate-label">Rate this shop</span>
                        <div class="playstore-star-picker">
                            <button class="playstore-star-btn" onclick="promptRateShop('${String(shopId)}', 5)" title="5 Stars">★</button>
                            <button class="playstore-star-btn" onclick="promptRateShop('${String(shopId)}', 4)" title="4 Stars">★</button>
                            <button class="playstore-star-btn" onclick="promptRateShop('${String(shopId)}', 3)" title="3 Stars">★</button>
                            <button class="playstore-star-btn" onclick="promptRateShop('${String(shopId)}', 2)" title="2 Stars">★</button>
                            <button class="playstore-star-btn" onclick="promptRateShop('${String(shopId)}', 1)" title="1 Star">★</button>
                        </div>`
                    }
                </div>
            </div>
        `;
    }

    const avatarImg = document.getElementById('shop-avatar-img');
    if (avatarImg) {
        if (shop.image) {
            avatarImg.src = shop.image;
            avatarImg.style.display = 'block';
        } else {
            avatarImg.src = '';
            avatarImg.style.display = 'none';
        }
    }

    currentShopHasDelivery = Boolean(shop.hasDelivery);

    const deliveryBadge = document.getElementById('shop-delivery-status');
    if (deliveryBadge) {
        if (currentShopHasDelivery) {
            deliveryBadge.style.display = 'inline-block';
            deliveryBadge.innerText = '🚚 Home Delivery is Available';
            deliveryBadge.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(2, 132, 199, 0.1) 100%)';
            deliveryBadge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
            deliveryBadge.style.color = '#059669';
        } else {
            deliveryBadge.style.display = 'inline-block';
            deliveryBadge.innerText = '❌ Home Delivery is Unavailable';
            deliveryBadge.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)';
            deliveryBadge.style.borderColor = 'rgba(239, 68, 68, 0.3)';
            deliveryBadge.style.color = '#dc2626';
        }
    }

    const mainActionBtn = document.getElementById('shop-main-action-btn');
    if (mainActionBtn) {
        if (shop.isOwner || (userRole === 'owner' && shopId === 5)) {
            mainActionBtn.innerText = 'Edit Profile';
            mainActionBtn.onclick = function() { openShopOwnerEditProfile(); };
        } else {
            mainActionBtn.innerText = 'Message';
            mainActionBtn.onclick = function() { openChatScreen(shop.name); };
        }
    }

    renderShopContentTabs(shop);
    screenTitles['shop-screen'] = formattedTitle;
    navigateTo('shop-screen');
    if (shop.serverId && userRole === 'customer' && isSignedUp) {
        apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/rating/me`)
            .then(result => { shop.userHasRated = result.hasRated === true; if (shop.userHasRated) openShopScreenRatingRefresh(shopId); })
            .catch(() => {});
    }
}

function openShopScreenRatingRefresh(shopId) {
    const shop = shopDataStore[shopId];
    const ratingContainer = document.getElementById('shop-rating-container');
    if (!shop || !ratingContainer || String(activeShopId) !== String(shopId)) return;
    const action = ratingContainer.querySelector('.playstore-rate-action');
    if (action) action.innerHTML = '<span class="playstore-rate-label" style="color:var(--playstore-green);font-weight:700;">Rated by you</span>';
}

function promptRateShop(shopId, stars) {
    pendingRatingShopId = shopId;
    pendingRatingStars = stars;
    const textEl = document.getElementById('rating-confirm-text');
    const modalEl = document.getElementById('rating-confirm-modal');
    if (textEl && modalEl) {
        textEl.innerText = `Are you sure you want to rate this shop ${stars} star${stars > 1 ? 's' : ''}?`;
        modalEl.classList.add('active');
    }
}

function closeRatingConfirmModal() {
    const modalEl = document.getElementById('rating-confirm-modal');
    if (modalEl) modalEl.classList.remove('active');
    pendingRatingShopId = null;
    pendingRatingStars = null;
}

function confirmRatingAction() {
    if (pendingRatingShopId !== null && pendingRatingStars !== null) {
        rateShop(pendingRatingShopId, pendingRatingStars);
    }
    closeRatingConfirmModal();
}

async function rateShop(shopId, stars) {
    const shop = shopDataStore[shopId];
    if (!shop) return;
    if (!isSignedUp || userRole !== 'customer') {
        showCustomNotification('Sign in as a customer before rating a shop.');
        navigateTo('account-type-screen');
        return;
    }
    if (shop.userHasRated) { showCustomNotification('You have already rated this shop!'); return; }
    try {
        if (shop.serverId) {
            const result = await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/rating`, { method: 'POST', body: JSON.stringify({ stars }) });
            shop.rating = result.rating;
            shop.ratingCount = result.ratingCount;
        } else {
            const newTotalScore = (shop.rating * shop.ratingCount) + stars;
            shop.ratingCount += 1;
            shop.rating = newTotalScore / shop.ratingCount;
        }
        shop.userHasRated = true;
        showCustomNotification(`Thank you! Rated ${stars} stars successfully.`);
        openShopScreen(shopId);
        renderSortedHomeFeed('all');
    } catch (error) { showCustomNotification(error.message); }
}

function renderShopContentTabs(shop) {
    const reelsTab = document.getElementById('tab-reels');
    const offersTab = document.getElementById('tab-offers');
    const productsTab = document.getElementById('tab-products');

    let isOwnerViewingOwn = shop.isOwner || (userRole === 'owner' && activeShopId === 5);

    if (reelsTab) {
        reelsTab.innerHTML = '';
        if (isOwnerViewingOwn) {
            const addVideoTile = document.createElement('div');
            addVideoTile.className = 'grid-item default-add-tile';
            addVideoTile.onclick = triggerUploadVideoFile;
            addVideoTile.innerHTML = `<span>➕</span><p>Add Video</p>`;
            reelsTab.appendChild(addVideoTile);
        }

        shop.videos.forEach(v => {
            const reelItem = document.createElement('div');
            reelItem.className = 'grid-item video-reel-item';
            reelItem.onclick = function() { openFullVideoPost(this); };
            reelItem.innerHTML = `<video src="${v}" muted loop></video>`;
            reelsTab.appendChild(reelItem);
        });

        if (!isOwnerViewingOwn && shop.videos.length === 0) {
            reelsTab.innerHTML = '<div class="empty-state" style="grid-column: span 3;"><p>No Videos posted yet.</p></div>';
        }
    }

    if (offersTab) {
        offersTab.innerHTML = '';
        if (isOwnerViewingOwn) {
            const addOfferTile = document.createElement('div');
            addOfferTile.className = 'grid-item default-add-tile';
            addOfferTile.onclick = triggerUploadOfferFile;
            addOfferTile.innerHTML = `<span>➕</span><p>Add Offer</p>`;
            offersTab.appendChild(addOfferTile);
        }

        shop.offers.forEach(o => {
            const offerItem = document.createElement('div');
            offerItem.className = 'grid-item';
            offerItem.onclick = function() { openFullPost(this); };
            offerItem.innerHTML = `<img src="${o}" alt="Offer">`;
            offersTab.appendChild(offerItem);
        });

        if (!isOwnerViewingOwn && shop.offers.length === 0) {
            offersTab.innerHTML = '<div class="empty-state" style="grid-column: span 3;"><p>No Offers uploaded yet.</p></div>';
        }
    }

    if (productsTab) {
        productsTab.innerHTML = '';
        if (isOwnerViewingOwn) {
            const addProdTile = document.createElement('div');
            addProdTile.className = 'ecommerce-product-card default-add-tile';
            addProdTile.style.cssText = 'aspect-ratio: auto; min-height: 160px; grid-column: span 2;';
            addProdTile.onclick = openAddProductScreen;
            addProdTile.innerHTML = `<span>📦➕</span><p>Add Product Details</p>`;
            productsTab.appendChild(addProdTile);
        }

        shop.products.forEach(p => {
            const prodCard = document.createElement('div');
            prodCard.className = 'ecommerce-product-card';
            prodCard.onclick = function() {
                openProductDetail(p.title, p.images || [], p.currentPrice, p.originalPrice, p.discount, p.description);
            };
            prodCard.innerHTML = `
                <img src="${escapeHtml((p.images || [])[0] || '')}" alt="Product">
                <div class="prod-info">
                    <h4>${escapeHtml(p.title)}</h4>
                    <div class="price-row"><span class="current-price">${escapeHtml(p.currentPrice)}</span><span class="original-price">${escapeHtml(p.originalPrice)}</span></div>
                    <span class="discount">${escapeHtml(p.discount)}</span>
                </div>
            `;
            productsTab.appendChild(prodCard);
        });

        if (!isOwnerViewingOwn && shop.products.length === 0) {
            productsTab.innerHTML = '<div class="empty-state" style="grid-column: span 2;"><p>No Products listed yet.</p></div>';
        }
    }
}

function renderChatBubbleWithAvatar(msg, otherAvatar, otherInitial) {
    const isSent = msg.sender === 'customer';
    const avatarSrc = isSent ? customerProfileData.avatar : otherAvatar;
    const fallbackChar = isSent
        ? (customerProfileData.name ? customerProfileData.name.charAt(0).toUpperCase() : 'U')
        : otherInitial;

    const avatarEl = avatarSrc
        ? `<img src="${avatarSrc}" class="chat-mini-avatar" alt="Avatar">`
        : `<div class="chat-mini-avatar">${fallbackChar}</div>`;

    return `
        <div class="chat-msg-row ${isSent ? 'sent' : 'received'}">
            ${avatarEl}
            <div class="chat-bubble ${isSent ? 'sent' : 'received'}">${escapeHtml(msg.text)}</div>
        </div>
    `;
}

async function openOwnerChatThread(customerId) {
    activeOwnerChatCustomer = customerId;
    const shop = shopDataStore[5];
    if (!shop?.serverId) { showCustomNotification('Your saved shop could not be found.'); return; }
    const container = document.getElementById('owner-chat-thread-messages');
    try {
        const result = await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/messages?customerId=${encodeURIComponent(customerId)}`);
        const msgs = result.messages || [];
        const customerName = msgs.find(m => m.sender === 'customer')?.name || 'Customer';
        const titleEl = document.getElementById('owner-chat-thread-title');
        if (titleEl) titleEl.innerText = `Chat with ${customerName}`;
        if (container) {
            container.innerHTML = msgs.map(m => `<div class="chat-msg-row ${m.sender === 'owner' ? 'sent' : 'received'}"><div class="chat-bubble ${m.sender === 'owner' ? 'sent' : 'received'}">${escapeHtml(m.text)}</div></div>`).join('');
            container.scrollTop = container.scrollHeight;
        }
        navigateTo('owner-chat-detail-screen');
    } catch (error) { showCustomNotification(error.message); }
}

async function sendOwnerReply() {
    const input = document.getElementById('owner-chat-reply-field');
    const shop = shopDataStore[5];
    if (!input || !activeOwnerChatCustomer || !shop?.serverId) return;
    const text = input.value.trim();
    if (!text) return;
    try {
        await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/messages`, {
            method: 'POST', body: JSON.stringify({ text, customerId: activeOwnerChatCustomer })
        });
        input.value = '';
        await openOwnerChatThread(activeOwnerChatCustomer);
    } catch (error) { showCustomNotification(error.message); }
}

async function openChatScreen(shopName) {
    const shop = shopDataStore[activeShopId];
    if (!isSignedUp || userRole !== 'customer') {
        showCustomNotification('Sign in as a customer to message this shop.');
        navigateTo('account-type-screen');
        return;
    }
    const name = shopName || (shop ? shop.name : 'Store');
    const headerEl = document.getElementById('chat-title-header');
    if (headerEl) headerEl.innerText = name.toLowerCase().replace(/\s+/g, '_') + '_chat';
    const messagesList = document.getElementById('chat-messages-list');
    if (messagesList) messagesList.innerHTML = '<p class="muted">Loading messages…</p>';
    try {
        if (shop?.serverId) {
            const result = await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/messages`);
            const msgs = result.messages || [];
            if (messagesList) messagesList.innerHTML = msgs.map(m => renderChatBubbleWithAvatar(m, shop.image || '', name.charAt(0).toUpperCase())).join('') || renderChatBubbleWithAvatar({ sender: 'owner', text: `Hello! Welcome to ${name}. How can we help you today?` }, shop.image || '', name.charAt(0).toUpperCase());
        } else if (messagesList) {
            const customerName = customerProfileData.name || 'Customer';
            const msgs = (shop && shop.chats[customerName]) ? shop.chats[customerName] : [];
            messagesList.innerHTML = msgs.map(m => renderChatBubbleWithAvatar(m, shop?.image || '', name.charAt(0).toUpperCase())).join('');
        }
        if (messagesList) messagesList.scrollTop = messagesList.scrollHeight;
        navigateTo('chat-screen');
    } catch (error) { showCustomNotification(error.message); }
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input-field');
    const shop = shopDataStore[activeShopId];
    if (!input || !shop) return;
    const msgText = input.value.trim();
    if (!msgText) return;
    try {
        if (shop.serverId) {
            await apiRequest(`/api/shops/${encodeURIComponent(shop.serverId)}/messages`, { method: 'POST', body: JSON.stringify({ text: msgText }) });
            input.value = '';
            await openChatScreen(shop.name);
        } else {
            const customerName = customerProfileData.name || 'Customer';
            shop.chats[customerName] = shop.chats[customerName] || [];
            shop.chats[customerName].push({ sender: 'customer', text: msgText, customerAvatar: customerProfileData.avatar || '' });
            input.value = '';
            await openChatScreen(shop.name);
        }
    } catch (error) { showCustomNotification(error.message); }
}

function triggerUploadVideoFile() {
    const input = document.getElementById('hidden-video-input');
    if (input) input.click();
}

async function handleVideoUpload(input) {
    if (!input.files || !input.files[0]) return;
    const shop = shopDataStore[activeShopId];
    if (!shop || !shop.serverId) { showCustomNotification('Save your Shop Card before uploading a video.'); return; }
    try {
        const video = await fileToDataUrl(input.files[0]);
        const result = await apiRequest('/api/owner/videos', { method: 'POST', body: JSON.stringify({ video }) });
        shop.videos = result.videos || [];
        renderShopContentTabs(shop);
        showCustomNotification('Video uploaded successfully!');
    } catch (error) { showCustomNotification(error.message); }
    finally { input.value = ''; }
}

function triggerUploadOfferFile() {
    const input = document.getElementById('hidden-offer-input');
    if (input) input.click();
}

async function handleOfferUpload(input) {
    if (!input.files || !input.files[0]) return;
    const shop = shopDataStore[activeShopId];
    if (!shop || !shop.serverId) { showCustomNotification('Save your Shop Card before posting offers.'); return; }
    try {
        const image = await fileToDataUrl(input.files[0]);
        const result = await apiRequest('/api/owner/offers', { method: 'POST', body: JSON.stringify({ image }) });
        shop.offers = (result.shop.offers || []).map(x => typeof x === 'string' ? x : x.image);
        renderShopContentTabs(shop);
        showCustomNotification('Offer post saved permanently.');
    } catch (error) { showCustomNotification(error.message); }
}

function openAddProductScreen() {
    document.getElementById('new-prod-title').value = '';
    document.getElementById('new-prod-price').value = '';
    document.getElementById('new-prod-orig-price').value = '';
    document.getElementById('new-prod-discount').value = '';
    document.getElementById('new-prod-desc').value = '';
    for (let i = 1; i <= 4; i++) {
        const fileEl = document.getElementById(`new-prod-slideshow-${i}`);
        if (fileEl) fileEl.value = '';
    }
    navigateTo('add-product-screen');
}

async function saveNewProduct() {
    const title = document.getElementById('new-prod-title').value.trim();
    const price = document.getElementById('new-prod-price').value.trim();
    const origPrice = document.getElementById('new-prod-orig-price').value.trim();
    const discount = document.getElementById('new-prod-discount').value.trim();
    const desc = document.getElementById('new-prod-desc').value.trim();
    if (!title || !price) { showCustomNotification('Please enter at least a Product Title and Current Price.'); return; }
    const shop = shopDataStore[activeShopId];
    if (!shop || !shop.serverId) { showCustomNotification('Save your Shop Card before adding products.'); return; }
    try {
        const images = [];
        for (let i = 1; i <= 4; i++) {
            const fileInput = document.getElementById(`new-prod-slideshow-${i}`);
            if (fileInput?.files?.[0]) images.push(await fileToDataUrl(fileInput.files[0]));
        }
        if (!images.length) images.push('https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=400&q=80');
        const result = await apiRequest('/api/owner/products', {
            method: 'POST', body: JSON.stringify({ title, currentPrice: price.startsWith('₹') ? price : `₹${price}`, originalPrice: origPrice ? (origPrice.startsWith('₹') ? origPrice : `₹${origPrice}`) : '', discount, description: desc, images })
        });
        shop.products = result.shop.products || [...(shop.products || []), result.product];
        renderShopContentTabs(shop);
        showCustomNotification('Product saved permanently to your shop.');
        goBack();
    } catch (error) { showCustomNotification(error.message); }
}

function openProductDetail(title, imagesArray, currentPrice, originalPrice, discount, description) {
    currentProduct = { title, imagesArray, currentPrice, originalPrice, discount, description, shopId: activeShopId };
    currentSlideshowImages = imagesArray;
    currentSlideshowIndex = 0;

    document.getElementById('pd-title').innerText = title;
    document.getElementById('pd-current-price').innerText = currentPrice;
    document.getElementById('pd-original-price').innerText = originalPrice;
    document.getElementById('pd-discount').innerText = discount;
    document.getElementById('pd-desc').innerText = description;

    renderEcommerceSlideshow();

    const bottomActions = document.getElementById('pd-bottom-actions');
    if (bottomActions) {
        if (currentShopHasDelivery) {
            bottomActions.style.display = 'flex';
            bottomActions.innerHTML = `
                <button class="cart-btn" onclick="addToCartFromDetail()">Add to Cart</button>
            `;
        } else {
            bottomActions.style.display = 'none';
        }
    }

    navigateTo('product-detail-screen');
}

function renderEcommerceSlideshow() {
    const mainImg = document.getElementById('pd-main-img');
    const thumbsContainer = document.getElementById('pd-thumbs-list');

    if (mainImg && currentSlideshowImages.length > 0) {
        mainImg.src = currentSlideshowImages[currentSlideshowIndex];
    }

    if (thumbsContainer) {
        thumbsContainer.innerHTML = currentSlideshowImages.map((imgSrc, idx) => `
            <img src="${imgSrc}" class="ecommerce-thumb-img ${idx === currentSlideshowIndex ? 'active' : ''}" onclick="setEcommerceThumb(${idx})" alt="Thumb">
        `).join('');
    }
}

function setEcommerceThumb(index) {
    currentSlideshowIndex = index;
    renderEcommerceSlideshow();
}

function navigateTo(screenId, navBtnElement, isBackNav = false, skipHistoryAdd = false) {
    const screens = document.querySelectorAll('.screen');
    screens.forEach(s => s.classList.remove('active'));

    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
        targetScreen.scrollTop = 0;
    }

    const shouldSkipHistory = skipHistoryAdd || screenId === 'role-screen' || screenId === 'subscription-plan-screen' || screenId === 'profile-creation-screen';

    if (!isBackNav && !shouldSkipHistory && currentScreen !== screenId) {
        screenHistory.push(screenId);
        window.history.pushState({ screen: screenId, modal: null }, '');
    }

    currentScreen = screenId;

    if (targetScreen) {
        const headerTitleEl = targetScreen.querySelector('.typed-header-title') || targetScreen.querySelector('.brand-title');
        if (headerTitleEl) {
            const titleText = screenTitles[screenId] || 'Deals of Local';
            typeHeaderText(headerTitleEl.id, titleText);
        }
    }

    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));

    if (navBtnElement && typeof navBtnElement === 'object') {
        navBtnElement.classList.add('active');
    } else if (screenId === 'home-screen' && navItems[0]) {
        navItems[0].classList.add('active');
    } else if (screenId === 'search-screen' && navItems[1]) {
        navItems[1].classList.add('active');
    } else if (screenId === 'saved-screen' && navItems[2]) {
        navItems[2].classList.add('active');
    } else if ((screenId === 'user-profile-screen' || screenId === 'cart-screen' || screenId === 'messages-inbox-screen' || screenId === 'policy-screen') && navItems[3]) {
        navItems[3].classList.add('active');
    }
}

function goBack() {
    window.history.back();
}

window.onpopstate = function() {
    const postModal = document.getElementById('full-post-modal');
    const videoModal = document.getElementById('full-video-modal');
    const logoModal = document.getElementById('full-logo-modal');

    const imageModalActive = postModal && postModal.classList.contains('active');
    const videoModalActive = videoModal && videoModal.classList.contains('active');
    const logoModalActive = logoModal && logoModal.classList.contains('active');

    if (imageModalActive) {
        closeFullPost();
        window.history.pushState({ screen: currentScreen, modal: null }, '');
        return;
    }
    if (videoModalActive) {
        closeFullVideoPost();
        window.history.pushState({ screen: currentScreen, modal: null }, '');
        return;
    }
    if (logoModalActive) {
        closeFullLogoModal();
        window.history.pushState({ screen: currentScreen, modal: null }, '');
        return;
    }

    if (screenHistory.length > 1) {
        screenHistory.pop();
        let previousScreen = screenHistory[screenHistory.length - 1];

        if (previousScreen === 'role-screen' || previousScreen === 'subscription-plan-screen' || previousScreen === 'profile-creation-screen') {
            screenHistory = ['home-screen'];
            previousScreen = 'home-screen';
        }

        navigateTo(previousScreen, null, true, true);
        return;
    }

    const now = new Date().getTime();
    if (now - lastBackPressTime < 2000) {
        window.close();
        window.location.href = "about:blank";
    } else {
        lastBackPressTime = now;
        showToast();
        window.history.pushState({ screen: 'home-screen', modal: null }, '');
    }
};

function filterShopsByCategory(selectedCategory, clickedElement) {
    const categoryBoxes = document.querySelectorAll('.category-box');
    categoryBoxes.forEach(box => box.classList.remove('active'));
    clickedElement.classList.add('active');

    renderSortedHomeFeed(selectedCategory);
}

function filterShopsBySearchQuery(query) {
    renderSearchFeed(query);
}

function addToCartFromDetail() {
    if (!currentProduct || !currentShopHasDelivery) return;

    const existingIndex = cart.findIndex(item => item.title === currentProduct.title);
    if (existingIndex > -1) {
        cart[existingIndex].qty += 1;
    } else {
        cart.push({ ...currentProduct, imgSrc: currentProduct.imagesArray[0], qty: 1 });
    }

    updateCartBadge();
    showCustomNotification(`"${currentProduct.title}" added to your cart!`);
}

function updateCartBadge() {
    const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const badge = document.getElementById('cart-badge-profile');
    if (badge) {
        badge.innerText = totalCount;
    }
}

function openCartScreen() {
    renderCartScreen();
    navigateTo('cart-screen');
}

function renderCartScreen() {
    const container = document.getElementById('cart-items-container');
    const totalEl = document.getElementById('cart-total-price');
    if (!container || !totalEl) return;

    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Your Cart is Empty</h3>
                <p>Browse shop products and add items to your cart!</p>
            </div>
        `;
        totalEl.innerText = '₹0';
        return;
    }

    let total = 0;
    container.innerHTML = '';

    cart.forEach((item, index) => {
        const priceNum = parseInt(item.currentPrice.replace(/[^0-9]/g, '')) || 0;
        total += priceNum * item.qty;

        const cartCard = document.createElement('div');
        cartCard.className = 'cart-item-card';
        cartCard.innerHTML = `
            <img src="${item.imgSrc}" alt="${item.title}">
            <div class="cart-item-info">
                <h4>${item.title}</h4>
                <div class="price">${item.currentPrice}</div>
                <div class="cart-qty-controls">
                    <button class="qty-btn" onclick="changeQty(${index}, -1)">-</button>
                    <span>${item.qty}</span>
                    <button class="qty-btn" onclick="changeQty(${index}, 1)">+</button>
                </div>
            </div>
        `;
        container.appendChild(cartCard);
    });

    totalEl.innerText = `₹${total}`;
}

function changeQty(index, delta) {
    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
        cart.splice(index, 1);
    }
    updateCartBadge();
    renderCartScreen();
}

function openFullPost(element) {
    const img = element.querySelector('img');
    const modal = document.getElementById('full-post-modal');
    const modalImg = document.getElementById('full-post-img');
    if (img && modal && modalImg) {
        modalImg.src = img.src;
        modal.classList.add('active');
        window.history.pushState({ screen: currentScreen, modal: 'image-modal' }, '');
    }
}

function closeFullPost() {
    const modal = document.getElementById('full-post-modal');
    if (modal) modal.classList.remove('active');
}

function openFullVideoPost(element) {
    const video = element.querySelector('video');
    const modal = document.getElementById('full-video-modal');
    const modalVideo = document.getElementById('full-modal-video');
    if (video && modal && modalVideo) {
        modalVideo.src = video.src;
        modal.classList.add('active');
        modalVideo.play();
        window.history.pushState({ screen: currentScreen, modal: 'video-modal' }, '');
    }
}

function closeFullVideoPost() {
    const modalVideo = document.getElementById('full-modal-video');
    const modal = document.getElementById('full-video-modal');
    if (modalVideo) modalVideo.pause();
    if (modal) modal.classList.remove('active');
}

function openFullLogoModal(imgSrc) {
    const logoImg = document.getElementById('full-modal-logo');
    const modal = document.getElementById('full-logo-modal');
    if (logoImg && modal) {
        logoImg.src = imgSrc;
        currentZoomScale = 1;
        logoImg.style.transform = `scale(${currentZoomScale})`;
        modal.classList.add('active');
        window.history.pushState({ screen: currentScreen, modal: 'logo-modal' }, '');
    }
}

function closeFullLogoModal() {
    const modal = document.getElementById('full-logo-modal');
    if (modal) modal.classList.remove('active');
}

function showToast() {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 2000);
    }
}

function toggleSave(event, button) {
    event.stopPropagation();
    const card = button.closest('.shop-card');
    if (card) {
        card.classList.toggle('saved');
    }
}

function handleExploreClick(navBtnElement) {
    const searchBar = document.getElementById('main-search-bar');
    if (searchBar) {
        searchBar.value = '';
    }
    renderSearchFeed('');
    navigateTo('search-screen', navBtnElement);
    if (searchBar) {
        searchBar.focus();
    }
}

function openHomeTab(navBtnElement) {
    navigateTo('home-screen', navBtnElement);
    renderSortedHomeFeed('all');
}

function renderSavedItems() {
    const savedFeed = document.getElementById('saved-feed');
    const savedCards = document.querySelectorAll('.shop-card.saved');

    if (!savedFeed) return;

    if (savedCards.length === 0) {
        savedFeed.innerHTML = `
            <div class="empty-state">
                <h3>Your Bookmarked Shops</h3>
                <p>Tap the save icon on any shop card to view it here.</p>
            </div>
        `;
        return;
    }

    savedFeed.innerHTML = '';
    savedCards.forEach(card => {
        const clone = card.cloneNode(true);
        const shopId = card.getAttribute('data-shop-id');

        clone.onclick = function() {
            openShopScreen(parseInt(shopId) || 1);
        };

        const cloneBtn = clone.querySelector('.save-btn');
        if (cloneBtn) {
            cloneBtn.onclick = function(e) {
                e.stopPropagation();
                card.classList.remove('saved');
                renderSavedItems();
            };
        }
        savedFeed.appendChild(clone);
    });
}

function switchTab(event, tabId) {
    const tabs = document.querySelectorAll('.tab-item');
    tabs.forEach(t => t.classList.remove('active'));

    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(c => c.classList.remove('active'));

    event.currentTarget.classList.add('active');
    const targetTab = document.getElementById(tabId);
    if (targetTab) {
        targetTab.classList.add('active');
    }
}

function getPlayStoreStars(rating) {
    const fullStars = Math.round(rating);
    let starsHtml = '';
    for (let i = 1; i <= 5; i++) {
        starsHtml += i <= fullStars ? '★' : '☆';
    }
    return starsHtml;
}
