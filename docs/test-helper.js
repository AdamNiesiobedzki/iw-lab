() => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  const selSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;
  const H = window.H = {
    set(el, v){ setter.call(el, String(v)); el.dispatchEvent(new Event('input',{bubbles:true})); },
    sel(el, v){ selSetter.call(el, String(v)); el.dispatchEvent(new Event('change',{bubbles:true})); },
    btn(t){ return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t); },
    click(t){ const b=this.btn(t); if(!b) return 'nobtn:'+t; if(b.disabled) return 'disabled:'+t; b.click(); return 'ok'; },
    sleep:(ms)=>new Promise(r=>setTimeout(r,ms)),
    X(n){ return document.querySelector(`input[aria-label="X adresu ${n}"]`); },
    Y(n){ return document.querySelector(`input[aria-label="Y adresu ${n}"]`); },
    S(n){ return document.querySelector(`select[aria-label="Adres paczki ${n}"]`); },
    P(n){ return document.querySelector(`input[aria-label="Premia paczki ${n}"]`); },
    err(el){ return el.closest('td').querySelector('.field-error')?.innerText||''; },
    addrRows(){ return [...document.querySelectorAll('input[aria-label^="X adresu"]')].map(x=>x.getAttribute('aria-label').split(' ')[2]); },
    parcelRows(){ return [...document.querySelectorAll('input[aria-label^="Premia paczki"]')].map(x=>x.getAttribute('aria-label').split(' ')[2]); },
    params(){ return [...document.querySelectorAll('.params input[type=number]')]; },
    async addAddr(x,y){ this.click('+ Dodaj adres'); await this.sleep(40); const ids=this.addrRows(); const n=ids[ids.length-1]; this.set(this.X(n),x); this.set(this.Y(n),y); return n; },
    async addParcel(addr,prem){ this.click('+ Dodaj paczkę'); await this.sleep(40); const ids=this.parcelRows(); const n=ids[ids.length-1]; this.sel(this.S(n),addr); this.set(this.P(n),prem); return n; },
    // wypełnia całą definicję: addrs [[x,y]], parcels [[addrIdx(1-based),prem]]
    async fill(addrs, parcels, params){
      // usuń wszystko
      window.confirm=()=>true;
      for (let i=0;i<200;i++){ const b=document.querySelector('section.card:nth-of-type(1) button.icon-btn'); if(!b) break; b.click(); await this.sleep(10);}
      for (let i=0;i<200;i++){ const cards=document.querySelectorAll('section.card'); const b=[...cards].find(c=>c.querySelector('h2')?.innerText==='Paczki')?.querySelector('button.icon-btn'); if(!b) break; b.click(); await this.sleep(10);}
      for (const [x,y] of addrs) await this.addAddr(x,y);
      const ids=this.addrRows();
      for (const [a,p] of parcels) await this.addParcel(ids[a-1],p);
      if (params) { const ps=this.params(); params.forEach((v,i)=>{ if(v!==null&&v!==undefined) this.set(ps[i],v); }); }
      await this.sleep(60);
    },
    setParams(p){ const ps=this.params(); p.forEach((v,i)=>{ if(v!==null&&v!==undefined) this.set(ps[i],v); }); },
    algo(v){ const r=document.querySelector(`input[type=radio][value="${v}"]`); r.click(); },
    async sim(timeout=60000){ const b=this.btn('Symuluj'); if(!b||b.disabled) return 'disabled'; b.click(); await this.sleep(400); const t0=Date.now(); while(Date.now()-t0<timeout && /Liczenie/.test(document.body.innerText)) await this.sleep(100); await this.sleep(200); return 'done'; },
    R(){ const t=document.body.innerText; const g=(re)=>{const m=t.match(re); return m?m[1].trim():null;};
      const planStart=t.indexOf('Plan dnia'); const plan=planStart>=0? t.slice(planStart).split('\n').filter(l=>/^Kurs \d|^\d+\t|Powrót/.test(l)).map(l=>l.replace(/\t/g,' ').replace(/\s+/g,' ')):[];
      const un=t.indexOf('Paczki niedostarczone'); const unl= un>=0? t.slice(un).split('\n').slice(0,20).filter(l=>/\t/.test(l)).map(l=>l.replace(/\t/g,' ')):[];
      return { profit:g(/Zysk kuriera\n([^\n]*)/), algoTag:g(/Zysk kuriera\n[^\n]*\n([^\n]*)/), premium:g(/Suma premii\n([^\n]*)/), delivered:g(/Suma premii\n[^\n]*\n([^\n]*)/), fuel:g(/Koszt paliwa\n([^\n]*)/), km:g(/Koszt paliwa\n[^\n]*\n([^\n]*)/), time:g(/Czas pracy\n([^\n]*)/), timeSub:g(/Czas pracy\n[^\n]*\n([^\n]*)/), bar:g(/(\d+% z limitu[^\n]*)/), trips:g(/Kursy\n(\d+)/), stale:/Dane zmieniły się/.test(t), empty:/Plan jest pusty/.test(t), plan, unl }; },
    result(){ const el=[...document.querySelectorAll('section')].find(s=>/Wynik symulacji/.test(s.innerText)); return el? el.innerText : null; },
  };
  return 'helper installed';
}
