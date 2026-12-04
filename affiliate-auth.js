// 🎯 অ্যাফিলিয়েট সেশন চেক
function checkAffiliateSession() {
    const token = localStorage.getItem('affiliate_token');
    const expiry = localStorage.getItem('affiliate_expiry');

    if (!token || !expiry) {
        return false;
    }

    // 🎯 মেয়াদ শেষ কিনা চেক
    if (Date.now() > Number(expiry)) {
        alert("Session expired! Please log in again.");
        localStorage.removeItem('affiliate_token');
        localStorage.removeItem('affiliate_expiry');
        localStorage.removeItem('affiliate_info');
        window.location.href = 'affiliate-login.html';
        return false;
    }

    return true;
}