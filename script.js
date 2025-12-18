// ---- Client-side Auction App (UI preserved) ----
let seats = [];
let userBids = [];
let selectedSeat = null;
let timeRemaining = 20 * 60; // seconds
let auctionEnded = false;
let timerInterval = null;
let activityInterval = null;
let resultsScheduledAt = null; // timestamp when results will be shown (after 20 min)
let bidsSnapshot = [];
let previousSeatNumber = '24B';

// Initial seats (no badges like "2 left")
seats = [
  { id:1, class:'Premium Economy', seatNumber:'12C', features:['Extra legroom','Priority boarding','Enhanced meal service'], currentBid:75, buyNowPrice:150, type:'premium', sold:false },
  { id:2, class:'Premium Economy', seatNumber:'14A', features:['Extra legroom','Priority boarding','Enhanced meal service'], currentBid:80, buyNowPrice:160, type:'premium', sold:false },
  { id:3, class:'Business Class', seatNumber:'8A', features:['Lie-flat seat','Premium dining','Lounge access','Priority check-in'], currentBid:250, buyNowPrice:500, type:'business', sold:false },
  { id:4, class:'Business Class', seatNumber:'6D', features:['Lie-flat seat','Premium dining','Lounge access','Priority check-in'], currentBid:240, buyNowPrice:480, type:'business', sold:false },
  { id:5, class:'First Class', seatNumber:'2B', features:['Private suite','Gourmet dining','Dedicated flight attendant','Premium amenities'], currentBid:800, buyNowPrice:1500, type:'first', sold:false },
  { id:6, class:'First Class', seatNumber:'1A', features:['Private suite','Gourmet dining','Dedicated flight attendant','Premium amenities'], currentBid:850, buyNowPrice:1500, type:'first', sold:false }
];

// Boarding time
(function setBoardingTime(){ const t=new Date(); t.setMinutes(t.getMinutes()+20); document.getElementById('boarding-time').textContent = t.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});})();

// Place Active Bids between Current Booking and Available Upgrades
(function placeActiveBids(){ const active=document.getElementById('activeBidsSection'); const upgrades=document.querySelector('.upgrade-options'); upgrades.parentNode.insertBefore(active, upgrades); })();

// United logo injection (no structural HTML change)
function injectUnitedLogo(){ const wrap=document.querySelector('.logo'); if(!wrap || document.getElementById('uaLogo')) return; const img=document.createElement('img'); img.id='uaLogo'; img.alt='United Airlines'; img.src='united-logo.svg'; img.onerror=()=>{ img.remove(); /* fallback: keep existing text */ }; wrap.insertBefore(img, wrap.firstChild); }

// Adjust current bid rules: PE -40, Business -80; lower limit = 50% of Buy Now
function adjustCurrentBidForRules(seat){ if(seat.type==='premium'){ seat.currentBid = Math.max(Math.floor(seat.buyNowPrice - 40), Math.floor(seat.buyNowPrice/2)); } else if(seat.type==='business'){ seat.currentBid = Math.max(Math.floor(seat.buyNowPrice - 80), Math.floor(seat.buyNowPrice/2)); } else { seat.currentBid = Math.max(seat.currentBid, Math.floor(seat.buyNowPrice/2)); } }

function renderSeats(){ const grid=document.getElementById('seatsGrid'); grid.innerHTML=''; seats.forEach(seat=> grid.appendChild(createSeatCard(seat)) ); }
function createSeatCard(seat){ adjustCurrentBidForRules(seat); const card=document.createElement('div'); card.className=`seat-card ${seat.type}`; const features=seat.features.map(f=>`<div class="feature">${f}</div>`).join(''); const disabled = auctionEnded || seat.sold; card.innerHTML=`<h3>${seat.class}</h3><p class='seat-number-display'>Seat ${seat.seatNumber}</p><div class='seat-features'>${features}</div><div class='price-info'><div class='current-bid'>Current Bid: $${seat.currentBid}</div><div class='buy-now-price'><span class='label'>Buy Now: </span>$${seat.buyNowPrice}</div></div><div class='seat-actions'><button class='btn btn-primary' ${disabled?'disabled':''} onclick='openBidModal(${seat.id})'>Place Bid</button><button class='btn btn-success' ${disabled?'disabled':''} onclick='openBuyModal(${seat.id})'>Buy Now</button></div>`; return card; }

// Timer controls
function startTimer(){ updateTimerDisplay(); timerInterval=setInterval(()=>{ timeRemaining--; updateTimerDisplay(); if(timeRemaining<=0){ clearInterval(timerInterval); scheduleResultsAndStop(); } if(!auctionEnded && timeRemaining>0 && timeRemaining%60===0){ seats.forEach(s=>{ if(!s.sold){ s.buyNowPrice = Math.max(s.buyNowPrice - 2, s.currentBid + 1); adjustCurrentBidForRules(s); } }); renderSeats(); } }, 1000); }
function updateTimerDisplay(){ const m=Math.floor(timeRemaining/60), s=timeRemaining%60; document.getElementById('minutes').textContent=String(m).padStart(2,'0'); document.getElementById('seconds').textContent=String(s).padStart(2,'0'); if(timeRemaining<=300){ document.querySelectorAll('.time-value').forEach(el=>{ el.style.color='#dc3545'; el.style.background='#ffe6e6'; }); } }

function scheduleResultsAndStop(){ // called when timer hits zero OR after upgrade
 resultsScheduledAt = Date.now() + (20*60*1000); // show results after 20 minutes
 clearInterval(timerInterval);
 if(activityInterval) clearInterval(activityInterval);
 renderActiveBids(); // until results time, show snapshot of bids only
}

function endAuction(){ auctionEnded = true; showToast('Auction has ended!', 'error'); document.querySelectorAll('.seat-actions button').forEach(btn=>{ btn.disabled=true; btn.style.opacity='0.5'; btn.style.cursor='not-allowed'; }); scheduleResultsAndStop(); }

// Active bids rendering
function renderActiveBids(){ const list=document.getElementById('activeBidsList'); if(!auctionEnded){ if(userBids.length===0){ list.innerHTML='<p class="no-bids">No active bids yet. Start bidding above!</p>'; return; } list.innerHTML = userBids.map(b=>`<div class='bid-item'><div class='bid-details'><div class='bid-seat'>${b.seat.class} - Seat ${b.seat.seatNumber}</div><div class='bid-amount'>Your Bid: $${b.amount}</div></div><div class='bid-status leading'>LEADING</div></div>`).join(''); return; }
 // Auction ended
 if(!bidsSnapshot.length) bidsSnapshot = userBids.slice();
 if(Date.now() < (resultsScheduledAt || 0)){
   // show only bids placed up to end time
   if(bidsSnapshot.length===0){ list.innerHTML='<p class="no-bids">No bids were placed.</p>'; }
   else { list.innerHTML = bidsSnapshot.map(b=>`<div class='bid-item'><div class='bid-details'><div class='bid-seat'>${b.seat.class} - Seat ${b.seat.seatNumber}</div><div class='bid-amount'>Your Bid: $${b.amount}</div></div><div class='bid-status leading'>PLACED</div></div>`).join(''); }
 } else {
   renderAuctionResultsAfterEnd();
 }
}

function renderAuctionResultsAfterEnd(){ const list=document.getElementById('activeBidsList'); const results = seats.map(s=>{ if(s.sold){ return `<div class='bid-item'><div class='bid-details'><div class='bid-seat'>${s.class} - Seat ${s.seatNumber}</div><div class='bid-amount'>Final: $${s.buyNowPrice}</div></div><div class='bid-status leading'>BOUGHT (Buy Now)</div></div>`; } else if(s.currentBid>0){ return `<div class='bid-item'><div class='bid-details'><div class='bid-seat'>${s.class} - Seat ${s.seatNumber}</div><div class='bid-amount'>Final: $${s.currentBid}</div></div><div class='bid-status leading'>WON (Highest Bid)</div></div>`; } else { return `<div class='bid-item'><div class='bid-details'><div class='bid-seat'>${s.class} - Seat ${s.seatNumber}</div><div class='bid-amount'>Final: -</div></div><div class='bid-status leading'>UNSOLD</div></div>`; } }).join(''); list.innerHTML = results || '<p class="no-bids">No results to display.</p>'; }

// Activity feed with real-time timestamps
const activityTemplates = [
  '{name} placed a bid of ${amount} on {seat}',
  '{name} is considering Buy Now for {seat}',
  'Seat {seat} received a counter-bid of ${amount}',
  '{name} viewed {seat} details',
  'Gate agent announced upgrade eligibility for {seat}'
];
function randomActivity(){ if(auctionEnded) return; const names=['A. Singh','M. Chen','J. Patel','R. Kumar','S. Lee','D. Garcia']; const seat=seats[Math.floor(Math.random()*seats.length)]; const amount= seat.currentBid + (10 * (1+Math.floor(Math.random()*4))); const t = activityTemplates[Math.floor(Math.random()*activityTemplates.length)]; const text = t.replace('{name}', names[Math.floor(Math.random()*names.length)]).replace('{seat}', `${seat.class} Seat ${seat.seatNumber}`).replace('{amount}', amount); addActivityItem(text); }
function addActivityItem(text){ const feed=document.getElementById('activityFeed'); const now=new Date(); const ts = now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}); const item=document.createElement('div'); item.className='activity-item'; item.innerHTML = `<span class='activity-time'>${ts}</span><span class='activity-text'>${text}</span>`; feed.insertBefore(item, feed.firstChild); while(feed.children.length>15) feed.removeChild(feed.lastChild); }

// Toast
function showToast(message,type='success'){ const toast=document.getElementById('toast'); toast.textContent=message; toast.className=`toast ${type} show`; setTimeout(()=>{ toast.className=toast.className.replace('show',''); },3000); }

// Modals
function setupModalListeners(){ const bidModal=document.getElementById('bidModal'); const buyModal=document.getElementById('buyModal'); const closeBtns=document.querySelectorAll('.modal .close'); closeBtns.forEach(btn=> btn.onclick=()=> btn.closest('.modal').style.display='none'); document.getElementById('cancelBid').onclick=()=> bidModal.style.display='none'; document.getElementById('cancelBuy').onclick=()=> buyModal.style.display='none'; document.getElementById('confirmBuy').onclick=handleBuyConfirm; document.getElementById('bidForm').onsubmit=handleBidSubmit; window.onclick=(e)=>{ if(e.target===bidModal) bidModal.style.display='none'; if(e.target===buyModal) buyModal.style.display='none'; } }

function openBidModal(seatId){ selectedSeat = seats.find(s=> s.id===seatId); const minBid = Math.floor(selectedSeat.buyNowPrice/2); const modal=document.getElementById('bidModal'); const info=document.getElementById('modalSeatInfo'); info.innerHTML = `<h3>${selectedSeat.class}</h3><p>Seat ${selectedSeat.seatNumber}</p><p style='margin-top:.5rem;'>Current Bid: <strong>$${selectedSeat.currentBid}</strong></p><p style='margin-top:.2rem;'>Buy Now: <strong>$${selectedSeat.buyNowPrice}</strong></p>`; document.getElementById('minBid').textContent = minBid; const input=document.getElementById('bidAmount'); input.min = minBid; input.max = Math.max(minBid, selectedSeat.buyNowPrice - 1); input.value = Math.min(Math.max(selectedSeat.currentBid, minBid), selectedSeat.buyNowPrice - 1); document.getElementById('bidModal').style.display='block'; }

function handleBidSubmit(e){ e.preventDefault(); const val = parseInt(document.getElementById('bidAmount').value,10); const minBid = Math.floor(selectedSeat.buyNowPrice/2); if(isNaN(val) || val < minBid){ showToast(`Bid must be at least $${minBid}`, 'error'); return; } if(val >= selectedSeat.buyNowPrice){ showToast('Bid cannot equal or exceed Buy Now price.', 'error'); return; } if(auctionEnded){ showToast('Auction has ended.', 'error'); return; }
 // Single active bid rule
 if(userBids.length && userBids[0].seatId !== selectedSeat.id){ showToast('You can only have one active bid at a time.', 'error'); return; }
 const i = userBids.findIndex(b=> b.seatId===selectedSeat.id); if(i>=0){ userBids[i].amount = val; userBids[i].status='leading'; } else { userBids.push({ seatId:selectedSeat.id, seat:selectedSeat, amount:val, status:'leading' }); }
 selectedSeat.currentBid = val; renderSeats(); renderActiveBids(); addActivityItem(`You placed a bid of $${val} on ${selectedSeat.class} - Seat ${selectedSeat.seatNumber}`); document.getElementById('bidModal').style.display='none'; showToast(`Bid placed successfully! You're currently leading with $${val}`, 'success'); }

function openBuyModal(seatId){ selectedSeat = seats.find(s=> s.id===seatId); const info=document.getElementById('buyModalSeatInfo'); info.innerHTML = `<h3>${selectedSeat.class}</h3><p>Seat ${selectedSeat.seatNumber}</p><p style='margin-top:.5rem;font-size:1.3rem;color:var(--united-blue);'><strong>Price: $${selectedSeat.buyNowPrice}</strong></p>`; document.getElementById('buyModal').style.display='block'; }

function ensureUpgradeSticker(){ const cabinEl=document.querySelector('.cabin-class'); if(!cabinEl) return; if(document.querySelector('.upgrade-badge')) return; const badge=document.createElement('span'); badge.className='upgrade-badge'; badge.textContent='Upgraded'; cabinEl.after(badge); }

function handleBuyConfirm(){ if(auctionEnded) return; selectedSeat.sold=true; const curr=document.getElementById('currentSeat'); const prevWrap=document.getElementById('previousSeatWrap'); const prev=document.getElementById('previousSeat'); prev.textContent = previousSeatNumber; prevWrap.style.display = 'inline'; previousSeatNumber = curr.textContent; curr.textContent = selectedSeat.seatNumber; document.querySelector('.cabin-class').textContent = selectedSeat.class; ensureUpgradeSticker(); addActivityItem(`You purchased ${selectedSeat.class} - Seat ${selectedSeat.seatNumber} for $${selectedSeat.buyNowPrice}`); document.getElementById('buyModal').style.display='none'; endAuction(); }

// Init
document.addEventListener('DOMContentLoaded', ()=>{
  injectUnitedLogo();
  startTimer();
  renderSeats();
  renderActiveBids();
  setupModalListeners();
  activityInterval = setInterval(randomActivity, 7000);
});
