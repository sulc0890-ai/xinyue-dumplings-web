
(() => {
 const banner = document.querySelector('#banner');
 const frames = [...banner.querySelectorAll('[data-hero-image]')];
 const captions = [...banner.querySelectorAll('[data-hero-copy]')];
 const indicators = [...banner.querySelectorAll('.banner-indicators span')];
 const counter = banner.querySelector('#banner-status');
 let active = 0;
 frames.forEach((frame,i) => {
   if(!i) return;
   const card = document.getElementById(frame.dataset.flavor+'-flavor').closest('.dish');
   frame.src = card.querySelector('img').getAttribute('src');
 });
 setInterval(() => {
   active = (active+1)%captions.length;
   banner.dataset.current = active;
   banner.dataset.sweep = active%2===0 ? "even" : "odd";
   captions.forEach((caption,i) => {
     const on = i===active;
     caption.hidden = !on;
     caption.classList.toggle('is-current',on);
     caption.classList.toggle('animate',on);
     frames[i].classList.toggle('is-current',on);
     indicators[i].classList.toggle('is-current',on);
   });
   counter.textContent = String(active+1).padStart(2,'0')+' / 04';
 },3000);
})();
