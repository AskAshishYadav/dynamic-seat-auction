// Simple client-side validation and session bootstrap
(function(){
  const form = document.getElementById('loginForm');
  const btn = document.getElementById('continueBtn');

  function luhnCheck(num){
    // strip spaces
    num = (num||'').replace(/\s+/g,'');
    if(!/^\d{13,19}$/.test(num)) return false;
    let sum=0, alt=false;
    for(let i=num.length-1;i>=0;i--){
      let n = parseInt(num.charAt(i),10);
      if(alt){ n*=2; if(n>9) n-=9; }
      sum+=n; alt=!alt;
    }
    return sum%10===0;
  }

  function maskCard(num){
    num = (num||'').replace(/\s+/g,'');
    if(num.length < 4) return '***';
    return '**** **** **** ' + num.slice(-4);
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    const fullName = document.getElementById('fullName').value.trim();
    const pnr = document.getElementById('pnr').value.trim();
    const cc = document.getElementById('ccNumber').value.trim();
    const exp = document.getElementById('exp').value.trim();
    const cvv = document.getElementById('cvv').value.trim();

    // Basic checks
    if(!fullName || !pnr || !cc || !exp || !cvv){ alert('Please complete all fields.'); return; }
    if(!/[A-Za-z0-9]{5,6}/.test(pnr)){ alert('PNR must be 5–6 letters/numbers.'); return; }
    if(!luhnCheck(cc)){ alert('Please enter a valid card number.'); return; }
    if(!/^\d{2}\/\d{2}$/.test(exp)){ alert('Expiry must be in MM/YY format.'); return; }
    if(!/^\d{3,4}$/.test(cvv)){ alert('CVV must be 3–4 digits.'); return; }

    btn.disabled = true;

    // Minimal session token (do NOT store full card)
    const token = {
      name: fullName,
      pnr: pnr.toUpperCase(),
      ccMasked: maskCard(cc),
      ts: Date.now()
    };
    try {
      sessionStorage.setItem('auctionSession', JSON.stringify(token));
    } catch(err) {
      console.warn('Session storage failed', err);
    }

    // Redirect to main auction page
    window.location.href = 'index.html';
  });
})();
