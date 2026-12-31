/* Paket kegiatan • data identitas hanya di memori sesi */
window.Paket = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('view-paket'), form = $('paketForm');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn = (id,label,primary=false) => `<button type="button" id="${id}" class="btn btn-${primary?'primary':'outline-primary'}">${label}</button>`;
  const input = (id,label,value='',attr='') => `<label>${label}<input class="form-control" id="${id}" value="${esc(value)}" ${attr}></label>`;
  const select = (id,label,options) => `<label>${label}<select class="form-select" id="${id}">${options}</select></label>`;
  const option = (v,s) => `<option value="${esc(v)}">${esc(s)}</option>`;
  const panel = (title,body) => `<div class="pk-panel"><h3>${title}</h3>${body}</div>`;
  const loading = '<p role="status"><span class="spinner-border spinner-border-sm me-2"></span>Memuat data…</p>';
  const hint = msg => `<p role="status" class="pk-info">${esc(msg)}</p>`;
  const date = s => new Date(s+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
  const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
  const title = p => p.name+' · '+p.period;
  const type = p => p.spk==='KAT-01'?'Rutin':'Nonrutin';
  let app, current='', requested='', nextDetail='', dirty=false, writing=false;
  const api = async (action,args={}) => (await app.post({action,...args})).data;
  const error = e => Swal.fire({title:'Periksa kembali',text:e.message,icon:'warning'});
  const act = (id,fn,event='click') => $(id).addEventListener(event,async e=>{
    const el=e.currentTarget;
    if(event==='click') el.disabled=true;
    try { await fn(e); } catch(ex){ await error(ex); }
    finally { if(event==='click')el.disabled=false; }
  });
  const roles=['Petugas Pendataan','Pengawas/Pemeriksa Lapangan','Petugas Pengolahan','Kortim','Koseka'];
  const roleSelect=(value,attr)=>`<select class="form-select" required ${attr}>${option('','Pilih jabatan')+roles.map(x=>`<option ${value===x?'selected':''}>${x}</option>`).join('')}</select>`;
  const indexes=new Map();
  function directory(year){
    if(!indexes.has(year))indexes.set(year,api('kepkaIndex',{year}).catch(e=>{indexes.delete(year);throw e;}));
    return indexes.get(year);
  }
  let packPromise,expires=0;
  function packsLoad(){
    if(!packPromise||Date.now()>expires){
      expires=Date.now()+60000;
      packPromise=api('paketList').catch(e=>{packPromise=null;throw e;});
    }
    return packPromise;
  }
  function checkFields(box,fields){
    let first;
    box.querySelectorAll('.pk-invalid').forEach(el=>el.remove());
    box.querySelectorAll('.is-invalid').forEach(el=>{el.classList.remove('is-invalid');el.removeAttribute('aria-invalid');});
    for(const [el,message] of fields){
      if(!message||!el)continue;
      const label=document.createElement('span');label.className='pk-invalid text-danger d-block mt-1';label.setAttribute('role','alert');label.textContent=message;
      el.after(label);el.classList.add('is-invalid');el.setAttribute('aria-invalid','true');
      const clear=()=>{label.remove();el.classList.remove('is-invalid');el.removeAttribute('aria-invalid');};
      el.addEventListener('input',clear,{once:true});first??=el;
    }
    if(first){first.scrollIntoView({block:'center'});first.focus({preventScroll:true});}
    return !first;
  }
  const periods={Bulanan:['Bulan',12],Triwulanan:['Triwulan',4],Caturwulanan:['Subround / Caturwulan',3],Semesteran:['Semester',2],Tahunan:['Tahun',1],Khusus:['Khusus',0]};
  function periodOptions(month){
    const [label,n]=periods[$('pkFreq').value],el=$('pkRef');
    el.parentElement.hidden=n<=1;
    el.parentElement.firstChild.textContent=label;
    el.innerHTML=Array.from({length:n},(_,i)=>{
      const m=i*12/n+1;
      return option(String(m).padStart(2,'0'),n===12?(i+1)+' · '+new Date(2026,i,1).toLocaleDateString('id-ID',{month:'long'}):label+' '+(i+1));
    }).join('');
    el.selectedIndex=Math.floor((month-1)*n/12);
  }
  function periodLabel(q){
    if(q.period)return q.period;
    if(q.freq==='Khusus')return q.start+' – '+q.end;
    return (q.freq==='Tahunan'?'':$('pkRef').selectedOptions[0].text+' ')+q.start.slice(0,4);
  }
  function routinePanel(box){
    const panel=$('rtPanel'),ppk=app.ppk;
    let serial=0;
    const refresh=async()=>{
      const month=$('rtMonth').value,seq=++serial;
      panel.innerHTML=loading;
      if(!month){panel.innerHTML=hint('Pilih bulan kontrak.');return;}
      try{
        const data=await api('usulanList',{month});
        if(!panel.isConnected||seq!==serial)return;
        const groups=new Map();
        data.rows.forEach(r=>{if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);});
        const sets=[...groups.values()];
        panel.innerHTML=`<div class="pk-bar"><b>${ppk?'Rekap lintas tim':'Usulan tim saya'} · ${sets.length} mitra</b>${btn('rtRefresh','Muat ulang')}</div>`+
          (sets.length?`<div class="pk-scroll">${sets.map((g,i)=>`<article class="border-bottom py-2"><label class="pk-hit">${ppk&&!g[0].issued?`<input type="checkbox" data-group="${i}" checked>`:''}<span>${esc(g[0].person)} · ${esc(g[0].id)}<small>${g[0].issued?'SPK terbit':g.length+' pekerjaan'}</small></span></label>
          ${g.map(r=>`<div class="pk-bar"><span>${esc(r.label)}<small>${esc(r.role)} · ${r.vol} × ${money(r.rate)} · ${date(r.start)} – ${date(r.end)}</small></span>${r.issued?'':`<button class="btn btn-light" data-cancel="${esc(r.uid)}">Tarik usulan</button>`}</div>`).join('')}</article>`).join('')}</div>`:hint('Belum ada usulan bulan ini. Isi pekerjaan dan pilih mitra di bawah.'))+
          (ppk&&sets.some(g=>!g[0].issued)?`<div class="pk-grid">${input('rtDate','Tanggal SPK',today(),'type="date"')}${input('rtCode','Gabfas kontrak','','list="gabfasDatalist" placeholder="Contoh VS.300"')}</div>${btn('rtIssue','Tinjau SPK bulanan',true)}`:'');
        act('rtRefresh',refresh);
        panel.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{
          if(!confirm('Tarik usulan pekerjaan ini?'))return;
          try{await api('usulanBatal',{month,uid:b.dataset.cancel});await refresh();}catch(e){error(e);}
        });
        if($('rtIssue'))act('rtIssue',async()=>{
          const members=[...panel.querySelectorAll('[data-group]:checked')].map(c=>sets[c.dataset.group]).map(g=>({id:g[0].id,signature:g.map(r=>r.uid).join(',')}));
          const kode_gabfas=$('rtCode').value.trim().toUpperCase(),tanggal_surat=$('rtDate').value;
          if(!checkFields(panel,[[$('rtDate'),!tanggal_surat&&'Isi tanggal SPK.'],[$('rtCode'),!kode_gabfas&&'Isi kode Gabfas.'],[$('rtIssue'),(!members.length||members.length>200)&&'Pilih 1–200 mitra.']]))return;
          const params={id_kategori:'KAT-01',kode_tim:app.team,tanggal_surat,kode_gabfas};
          box.inert=true;
          try{
            const preview=(await app.get('previewNomor',params)).data;
            if(!box.isConnected||!confirm(`Terbitkan ${members.length} SPK untuk ${month}? Setiap mitra mendapat satu SPK berisi seluruh usulan aktif. Perkiraan nomor pertama ${preview.preview_nomor}.`)||!discard())return;
            const payload={action:'generateNomor',...params,paket:{month,members}};
            payload.request_id=app.requestId(payload);
            const rows=(await app.post(payload)).data;
            current='';packPromise=null;nextDetail=rows[0].id_paket;app.go('paket');app.issued(rows,tanggal_surat.slice(0,4));
          }finally{box.inert=false;}
        });
      }catch(e){if(panel.isConnected&&seq===serial){panel.innerHTML=hint(e.message)+btn('rtRetry','Coba lagi');act('rtRetry',refresh);}}
    };
    act('rtMonth',()=>{
      const m=$('rtMonth').value;
      if(m&&$('pkStart').value.slice(0,7)!==m){
        $('pkStart').value=m+'-01';
        $('pkEnd').value=new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).toISOString().slice(0,10);
        $('pkStart').dispatchEvent(new Event('change'));
      }
      refresh();
    },'change');refresh();return refresh;
  }

  function init(config) {
    app=config;
    if(app.enabled){
      packsLoad().catch(()=>{});
      if(app.v2)directory(today().slice(0,4)).catch(()=>{});
    }
    $('paketNav').classList.toggle('d-none',!config.enabled);
  }
  function category(k,enter=false) {
    if(!app?.enabled)return;
    const use=/^KAT-0[1-4]$/.test(k);
    form.classList.toggle('d-none',!use);
    $('legacyForm').classList.toggle('d-none',use);
    if(!use){current='';form.replaceChildren();return;}
    if( (!enter && $('view-generator').classList.contains('d-none')))return;
    if(current===k && !requested)return;
    current=k;
    const box=document.createElement('div');
    form.replaceChildren(box);
    const id=requested;
    requested='';
    register(box,k,id).catch(e=>{if(box.isConnected){box.innerHTML=hint(e.message)+btn('pkRetry','Muat ulang');act('pkRetry',()=>start(k,id));}});
  }
  function start(k,id=''){requested=id;current='';app.select(k);}
  async function register(box,k,id){
    const spk=['KAT-01','KAT-02'].includes(k), kind=spk?'SPK':'BAST';
    const routine=app.v2&&k==='KAT-01';
    if(app.v2&&k==='KAT-03'&&!app.ppk){box.innerHTML=hint('BAST rutin diterbitkan oleh PPK / Keuangan setelah pekerjaan selesai.');return;}
    const own=[];
    const loadPacks=async()=>{
      const {packs}=await packsLoad();
      own.push(...packs.filter(p=>(p.team===app.team||k==='KAT-03'&&app.ppk)&&p[spk?'spk':'bast']===k&&(spk||p.n>p.m)));
    };
    if(!spk){box.innerHTML=loading;await loadPacks();if(!box.isConnected)return;}
    if(!spk&&!own.length){
      box.innerHTML=panel('Pasangan SPK',hint('Belum ada SPK aktif yang menunggu BAST untuk jenis ini.')+btn('toSpk','Ambil nomor SPK'));
      act('toSpk',()=>start(k==='KAT-03'?'KAT-01':'KAT-02'));return;
    }
    box.innerHTML=(routine?panel('2 · Kontrak rutin bulanan',input('rtMonth','Bulan kontrak',today().slice(0,7),'type="month"')+hint('Satu SPK per mitra untuk semua tim pada bulan kontrak yang sama. Periode kegiatan di bawah dapat berbeda.')+'<div id="rtPanel"></div>'):'')+panel(routine?'3 · Tambah usulan pekerjaan':'2 · Kegiatan dan periode',`
      <div class="pk-grid">
      ${select('pkActivity','Paket kegiatan',option('',spk?'Buat paket baru':'Pilih paket SPK')+own.map(p=>option(p.id,title(p)+' · '+(p.n-p.m)+' tanpa BAST')).join(''))}
      ${input('pkDate','Tanggal '+kind,today(),'type="date" required')}
      ${input('pkCode','Kode Gabfas','','list="gabfasDatalist" required placeholder="Contoh VS.300"')}</div>
      <div class="pk-grid" id="pkNew">
      ${input('pkName','Nama kegiatan','','maxlength="60" placeholder="Contoh Susenas"')}
      ${select('pkFreq','Periode',Object.keys(periods).filter(x=>app.v2||!['Caturwulanan','Semesteran'].includes(x)).map(x=>option(x,({Triwulanan:'Triwulan',Semesteran:'Semester',Caturwulanan:'Subround / Caturwulan'})[x]||x)).join(''))}
      ${select('pkRef','Bulan','')}
      ${input('pkStart','Mulai kegiatan',today(),'type="date"')}
      ${input('pkEnd','Selesai kegiatan',today(),'type="date"')}</div>
      ${routine?`<div class="pk-grid">${input('rtJob','Jenis pekerjaan','','maxlength="48"')}${input('rtRate','Tarif satuan (Rp)','','type="number" min="0"')}</div>`:''}
      <div id="pkWhen"></div>
      <details><summary>Catatan dan penomoran sisipan</summary><div class="pk-grid">
      ${select('pkMode','Mode nomor',option('AUTO','Otomatis')+option('NORMAL','Normal')+option('SISIPAN','Sisipan manual'))}
      ${input('pkParent','Nomor induk','','type="number" min="1"')}
      ${input('pkNote','Keterangan','','maxlength="400"')}</div></details>`)+
      panel(routine?'4 · Mitra dan target':spk?'3 · Mitra Kepka':'3 · SPK yang belum memiliki BAST','<div id="pkMembers"></div>')+
      `<div class="pk-bar pk-bottom"><strong id="pkCount" aria-live="polite"></strong>${btn('pkIssue',routine?(app.ppk?'Tambahkan ke rekap':'Kirim usulan ke PPK'):'Tinjau nomor '+kind,true)}</div>`;
    const val=id=>$(id).value.trim(), picked=new Map();
    const reloadRoutine=routine?routinePanel(box):null;
    if(routine){
      $('pkActivity').closest('.pk-grid').hidden=true;
      box.querySelector('details').hidden=true;
    }else if(spk){
      const activity=$('pkActivity');
      activity.parentElement.hidden=true;
      const note=document.createElement('small');
      activity.parentElement.before(note);note.textContent='Paket baru · Memeriksa paket yang sudah ada…';
      loadPacks().then(()=>{
        if(!box.isConnected)return;
        note.hidden=!!own.length;note.textContent='Paket pertama akan dibuat otomatis saat SPK terbit.';
        activity.parentElement.hidden=!own.length;
        own.forEach(p=>activity.add(new Option(title(p),p.id)));
        if(id){activity.value=id;members();}
      }).catch(e=>{note.textContent=e.message;});
    }
    let manualReference=false;
    periodOptions(+val('pkStart').slice(5,7));
    act('pkRef',()=>{manualReference=true;},'change');
    act('pkFreq',()=>{manualReference=false;periodOptions(+val('pkStart').slice(5,7));},'change');
    let p, searchId=0, existing=[], offset=0, query='', timer;
    const count=()=>{$('pkCount').textContent=picked.size+' mitra · '+picked.size+' '+(routine?'usulan':kind);$('pkIssue').disabled=writing;};
    const year=()=>p?.year||val('pkStart').slice(0,4);
    function selected(){
      $('pkPicked').innerHTML=[...picked].map(([key,u],i)=>`<div class="pk-person"><span>${i+1}. ${esc(u.name)}<small>${esc(u.id)}</small></span><label>Jabatan di kegiatan${roleSelect(u.role,`data-job="${esc(key)}"`)}${routine?`Target<input type="number" class="form-control" min="1" data-vol="${esc(key)}" value="${esc(u.vol??'')}">`:''}</label><button type="button" class="btn btn-light" data-remove="${esc(key)}" aria-label="Hapus ${esc(u.name)}"><i class="bi bi-x-lg"></i></button></div>`).join('')||hint('Cari lalu pilih mitra. Jabatan di sini hanya berlaku untuk kegiatan ini.');
      count();
    }
    async function search(from=0){
      if(!box.isConnected||!$('pkQuery'))return;
      const n=++searchId;
      query=val('pkQuery');offset=from;
      $('pkHits').innerHTML=loading;
      try{
        let people,total;
        if(app.v2&&!query.includes('@')){
          const list=(await directory(year())).people.filter(u=>[u.name,u.id].some(x=>x.toLowerCase().includes(query.toLowerCase())));
          people=list.slice(from,from+50);total=list.length;
        }else ({people,total}=await api('kepkaFind',{year:year(),query,offset}));
        if(n!==searchId||!box.isConnected)return;
        $('pkHits').innerHTML=`<div class="pk-bar"><small>${total?from+1:0}–${from+people.length} dari ${total} mitra</small><div>${from?btn('pkPrev','Sebelumnya'):''} ${from+50<total?btn('pkNext','Berikutnya'):''}</div></div><div class="pk-scroll">${people.map((u,i)=>{
          const taken=existing.some(r=>r.person.id===u.id);
          return `<label class="pk-hit"><input type="checkbox" value="${i}" ${taken?'disabled':picked.has(u.id)?'checked':''}><span>${esc(u.name)}<small>${esc(u.id)} · ${esc(taken?'Sudah punya SPK':u.position)}</small></span></label>`;
        }).join('')}</div>`;
        $('pkHits').onchange=e=>{
          const u=people[e.target.value];
          if(e.target.checked&&picked.size===200){e.target.checked=false;return error(Error('Maksimal 200 nomor per penerbitan.'));}
          if(e.target.checked)picked.set(u.id,{...u,role:roles.includes(u.position)?u.position:""});else picked.delete(u.id);
          selected();
        };
        if($('pkPrev'))act('pkPrev',()=>search(from-50));
        if($('pkNext'))act('pkNext',()=>search(from+50));
      }catch(e){if(n===searchId&&box.isConnected)$('pkHits').innerHTML=hint(e.message);}
    }
    async function members(){
      clearTimeout(timer);
      const seq=++searchId;
      picked.clear();count();existing=[];
      p=own.find(a=>a.id===val('pkActivity'));
      $('pkNew').hidden=!!p||!spk;
      $('pkCode').readOnly=!!p;
      $('pkCode').value=p?.code||'';
      $('pkWhen').innerHTML=p?hint(date(p.start)+' – '+date(p.end)+' · '+type(p)):'';
      const area=$('pkMembers');
      if(!p&&!spk){area.innerHTML=hint('Pilih paket di atas untuk memuat pasangan SPK.');return;}
      area.innerHTML=loading;
      if(p){
        try{const result=await api('paketDetail',{packId:p.id});
          if(!box.isConnected||seq!==searchId)return;existing=result.rows;
        }catch(e){if(seq===searchId)area.innerHTML=hint(e.message);return;}
      }
      if(spk){
        area.innerHTML=`<div class="pk-split"><div>${input('pkQuery','Cari nama, ID Sobat atau email','','type="search" autocomplete="off" placeholder="Kepka '+esc(year())+'"')}<div id="pkHits"></div></div><div><b>Mitra terpilih</b><div id="pkPicked" class="pk-scroll"></div></div></div>`;
        act('pkQuery',()=>{clearTimeout(timer);++searchId;timer=setTimeout(()=>search(),app.v2&&!val('pkQuery').includes('@')?60:400);},'input');
        $('pkPicked').oninput=e=>{const t=e.target;if(t.dataset.vol)picked.get(t.dataset.vol).vol=t.value;else picked.get(t.dataset.job).role=t.value;};
        $('pkPicked').onclick=e=>{
          const b=e.target.closest('[data-remove]');if(!b)return;
          picked.delete(b.dataset.remove);selected();search(offset);
        };
        selected();await search();
      }else {
        const left=existing.filter(r=>!r.bast);
        area.innerHTML=hint('Penerima mengikuti SPK. Hapus centang jika hasil pekerjaan belum diserahkan. Maksimal 200 per penerbitan.')+
          `<label class="pk-hit"><input id="pkAll" type="checkbox" checked>Pilih hingga 200 SPK</label><div class="pk-scroll">${left.map((r,i)=>`<label class="pk-hit"><input type="checkbox" data-pair="${i}" ${i<200?'checked':''}><span>${esc(r.person.name)}<small>${esc(r.spk.number)} · ${date(r.spk.date)}</small></span></label>`).join('')}</div>`;
        function pairs(e){
          picked.clear();
          area.querySelectorAll('[data-pair]').forEach((c,i)=>{
            if(e?.target===$('pkAll'))c.checked=i<200&&e.target.checked;
            const r=left[i];if(c.checked)picked.set(r.spk.id,{spk:r.spk.id});
          });
          $('pkAll').indeterminate=picked.size>0&&picked.size<left.length;
          $('pkAll').checked=picked.size===left.length;count();
        }
        area.onchange=pairs;pairs();
      }
    }
    let lastYear=year();
    act('pkStart',()=>{if(!manualReference)periodOptions(+val('pkStart').slice(5,7));if(val('pkEnd')<val('pkStart'))$('pkEnd').value=val('pkStart');if(year()!==lastYear){lastYear=year();return members();}},'change');
    act('pkActivity',members,'change');
    act('pkIssue',async()=>{
      if(writing)return;
      const paket={members:[...picked.values()].map(u=>spk?{id:u.id,name:u.name,role:u.role,vol:Number(u.vol)}:u)};
      if(p)paket.id=p.id;
      else Object.assign(paket,{name:val('pkName'),freq:val('pkFreq'),reference:$('pkRef').parentElement.hidden?undefined:year()+'-'+val('pkRef'),start:val('pkStart'),end:val('pkEnd')});
      const info=p||paket;
      const errors=[];
      const need=(id,msg)=>errors.push([$(id),!val(id)&&msg]);
      if(!p&&spk){
        need('pkName','Isi nama kegiatan.');need('pkStart','Isi tanggal mulai.');
        errors.push([$('pkEnd'),(!info.end||info.end<info.start||info.end.slice(0,4)!==year())&&'Tanggal selesai harus dalam tahun yang sama dan tidak sebelum tanggal mulai.']);
      }
      if(!spk&&!p)need('pkActivity','Pilih paket SPK.');
      if(routine){
        errors.push([$('rtMonth'),(!val('rtMonth')||val('rtMonth').slice(0,4)!==year())&&'Pilih bulan kontrak dalam tahun kegiatan.']);need('rtJob','Isi jenis pekerjaan.');
        errors.push([$('rtRate'),(!val('rtRate')||!$('rtRate').checkValidity())&&'Isi tarif satuan yang valid.']);
      }else{
        need('pkDate','Isi tanggal surat.');need('pkCode','Pilih kode Gabfas.');
        if(val('pkMode')==='SISIPAN')need('pkParent','Isi nomor induk.');
      }
      errors.push([$('pkMembers'),(!picked.size||picked.size>200)&&'Pilih 1–200 mitra atau SPK.']);
      box.querySelectorAll('[data-job],[data-vol]').forEach(el=>errors.push([el,(!el.value||!el.checkValidity())&&(el.dataset.vol?'Isi target minimal 1.':'Pilih jabatan.')]));
      if(!checkFields(box,errors))return;
      if(routine){
        box.inert=true;
        try{
          const result=await api('usulanKirim',{...paket,month:val('rtMonth'),job:val('rtJob'),rate:Number(val('rtRate'))});
          picked.clear();selected();search();reloadRoutine();
          $('rtPanel').scrollIntoView({block:'center'});
          Swal.fire({icon:'success',title:result.count+' usulan tersimpan',text:'PPK dapat meninjau rekap sebelum menerbitkan SPK.'});
        }finally{box.inert=false;}
        return;
      }
      const payload={action:'generateNomor',paket,id_kategori:k,kode_tim:app.team,tanggal_surat:val('pkDate'),kode_gabfas:val('pkCode').toUpperCase(),mode_backdate:val('pkMode'),nomor_induk_sisipan:val('pkParent'),keterangan:val('pkNote')};
      writing=true;box.inert=true;
      try{
        const {paket:_,...params}=payload;delete params.action;delete params.keterangan;
        const preview=(await app.get('previewNomor',params)).data;
        if(!box.isConnected)return;
        const period=periodLabel(info);
        const warning=spk?payload.tanggal_surat>=info.start:payload.tanggal_surat<info.end;
        const ok=await Swal.fire({title:`Terbitkan ${picked.size} ${kind}?`,text:`${info.name} · ${period}. Pelaksanaan ${date(info.start)} – ${date(info.end)}. Tanggal ${kind} ${date(payload.tanggal_surat)}. Perkiraan nomor pertama ${preview.preview_nomor}. ${warning?(spk?'SPK tidak mendahului kegiatan.':'Kegiatan belum selesai pada tanggal BAST.'):'Nomor akan dikunci di agenda.'}`,icon:warning?'warning':'question',showCancelButton:true,confirmButtonText:'Terbitkan nomor',cancelButtonText:'Kembali'});
        if(!ok.isConfirmed||!discard())return;
        payload.request_id=app.requestId(payload);
        const rows=(await app.post(payload)).data;
        current='';packPromise=null;nextDetail=rows?.[0]?.id_paket||'';
        app.go('paket');app.issued(rows,payload.tanggal_surat.slice(0,4));
        Swal.fire({toast:true,position:'top-end',timer:3000,showConfirmButton:false,icon:'success',title:picked.size+' nomor terbit'});
      }finally{writing=false;box.inert=false;}
    });
    if(id&&!spk)$('pkActivity').value=id;
    await members();
  }

  const money=n=>'Rp'+n.toLocaleString('id-ID');
  const norm=s=>String(s??'').toLowerCase().trim().replace(/[_\s]+/g,' ');
  function open(){
    if(nextDetail){const id=nextDetail;nextDetail='';detail(id);}
    else if(!dirty)list();
  }
  function discard(){if(dirty&&!confirm('Tinggalkan perubahan yang belum disimpan?'))return false;dirty=false;return true;}
  window.addEventListener('beforeunload',e=>{if(dirty||writing){e.preventDefault();e.returnValue=true;}});
  async function list(){
    if(!discard())return;
    root.innerHTML=loading;
    try {
      const {packs,access}=await api('paketList');
      root.innerHTML=panel(access.ppk?'Semua paket · PPK':'Paket tim saya',`
        <div class="pk-bar">${input('pkFilter','Cari kegiatan, periode atau tim','','type="search"')}
        <div>${access.editor?btn('pkManage','Template resmi'):''} ${btn('pkFirst','+ Ambil nomor SPK',true)}</div></div>
        <div id="pkList"></div>`);
      const render=()=>{
        const items=packs.slice().reverse().filter(p=>norm(title(p)+' '+p.team+' '+type(p)).includes(norm($('pkFilter').value)));
        $('pkList').innerHTML=items.map(p=>`<button class="pk-card" data-pk="${esc(p.id)}">
          <span><b>${esc(title(p))}</b><small>${esc(p.team)} · ${type(p)} · ${date(p.start)} – ${date(p.end)}</small></span>
          <span>${p.n} SPK · ${p.m} BAST <progress max="${p.n||1}" value="${p.m}" aria-label="BAST terbit"></progress></span><i class="bi bi-chevron-right"></i></button>`).join('')||hint(packs.length?'Paket tidak ditemukan.':'Paket otomatis terbentuk saat tim mengambil nomor SPK mitra.');
      };
      render();act('pkFilter',render,'input');
      $('pkList').onclick=e=>{const b=e.target.closest('[data-pk]');if(b)detail(b.dataset.pk);};
      act('pkFirst',()=>start('KAT-01'));
      if(access.editor)act('pkManage',()=>documents({access,draft:{jobs:[]},rows:[]},'SPK'));
    }catch(e){root.innerHTML=hint(e.message)+btn('pkReload','Muat ulang');act('pkReload',list);}
  }
  async function detail(packId){
    root.innerHTML=loading;
    try {const data=await api('paketDetail',{packId});edit(data);}
    catch(e){root.innerHTML=hint(e.message)+btn('pkBack','Semua paket');act('pkBack',list);}
  }
  function header(p,rows){
    return `<div class="pk-bar mb-3">${btn('pkBack','‹ Semua paket')}<span>${esc(p.team)} · ${type(p)} · ${rows.length} SPK · ${rows.filter(r=>r.bast).length} BAST</span></div>
      <h2>${esc(title(p))}</h2><p>${date(p.start)} – ${date(p.end)} · ${esc(p.code)}</p>`;
  }
  function edit(data,kind='SPK'){
    const {p,rows,draft:d}=data, {items,jobs}=d, key=kind==='SPK'?'vol':'real';
    const mine=p.spk==='KAT-01'&&app.v2?app.ppk:p.team===app.team, left=rows.filter(r=>!r.bast);
    const taskList=rows.flatMap(r=>r.tasks||[]);
    if(!jobs.length)jobs.push({name:'',rate:0});
    const values=rows.map(r=>items[r.spk.id]??={role:r.role,vol:jobs.map(()=>0),real:jobs.map(()=>0)});
    const touch=()=>{dirty=true;$('pkState').textContent='Perubahan belum tersimpan';};
    root.innerHTML=header(p,rows)+
      panel('Nomor terhubung',`<div class="pk-bar"><span>${left.length} SPK menunggu BAST</span>
        <div>${mine?btn('pkMore','Tambah SPK')+' '+(left.length?btn('pkBast','Ambil nomor BAST',true):''):''}</div></div>
        <details><summary>Lihat pasangan nomor dan mitra</summary><div class="pk-scroll"><table><thead><tr><th>Nama mitra</th><th>Nomor SPK</th><th>Nomor BAST</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.person.name)}</td><td>${esc(r.spk.number)}</td><td>${esc(r.bast?.number||'Belum terbit')}</td></tr>`).join('')}</tbody></table></div></details>`)+
      panel('1 · Rincian pekerjaan',`${input('pkPpk','Nama PPK',d.ppk,'maxlength="150"')}
        <div id="pkJobs"></div>${btn('pkAddJob','+ Jenis pekerjaan')}
        <div class="pk-bar mt-4">${select('pkKind','Isian volume',option('SPK','SPK · Target')+option('BAST','BAST · Realisasi'))}
        <div>${key==='real'?btn('pkCopy','Salin target'):''} ${btn('pkExcel','Impor volume Excel')}<input type="file" id="pkRecipient" accept=".xlsx" hidden></div></div>
        <p>Isi volume atau tempel sel dari Excel. Gunakan 0 untuk pekerjaan yang tidak ditugaskan. Nomor dan identitas mengikuti agenda.</p>
        <div id="pkMatrix" class="pk-scroll"></div>`)+
      `<div class="pk-bar pk-bottom"><span id="pkState" role="status">${dirty?'Perubahan belum tersimpan':d.version?'Draf tersimpan · v'+d.version:'Draf baru'}</span>
      <div>${btn('pkSave','Simpan draf')} ${btn('pkDoc','Lanjut ke Word ›',true)}</div></div>`;
    $('pkKind').value=kind;
    act('pkBack',list);
    if(app.v2&&p.spk==='KAT-01'&&mine)$('pkMore').hidden=true;
    if(mine)act('pkMore',()=>{if(discard())start(p.spk,p.id);});
    if(mine&&left.length)act('pkBast',()=>{if(discard())start(p.bast,p.id);});
    act('pkPpk',e=>{d.ppk=e.target.value;touch();},'input');
    act('pkKind',e=>edit(data,e.target.value),'change');
    function sum(i){$('pkSum'+i).textContent=money(values[i][key].reduce((n,v,j)=>n+v*jobs[j].rate,0));}
    function matrix(){
      $('pkMatrix').innerHTML=`<table><thead><tr><th>Mitra</th><th>Jabatan kegiatan</th>${jobs.map((j,i)=>`<th>${esc(p.jobs?'Pekerjaan '+(i+1):j.name||'Pekerjaan '+(i+1))}</th>`).join('')}<th>Honor</th></tr></thead>
        <tbody>${rows.map((r,i)=>`<tr><td>${esc(r.person.name)}<small>${esc(r.person.id)}${key==='real'&&!r.bast?' · Tanpa BAST':''}</small></td>
        <td>${p.jobs?esc(r.role):roleSelect(values[i].role,`data-row="${i}" aria-label="Jabatan ${esc(r.person.name)}"`)}</td>
        ${jobs.map((j,c)=>`<td><input class="form-control" type="number" min="0" data-row="${i}" data-col="${c}" ${p.jobs&&!r.tasks.some(t=>t.i===c)?"disabled":""} aria-label="${esc(j.name+' '+r.person.name)}" value="${values[i][key][c]}"></td>`).join('')}
        <td id="pkSum${i}"></td></tr>`).join('')}</tbody></table>`;
      values.forEach((_,i)=>sum(i));
    }
    $('pkMatrix').oninput=e=>{
      const {row,col}=e.target.dataset;
      if(col===undefined)values[row].role=e.target.value;else values[row][key][col]=e.target.valueAsNumber;
      sum(row);touch();
    };
    $('pkMatrix').onpaste=e=>{
      const {row,col}=e.target.dataset;if(col===undefined)return;
      const text=e.clipboardData.getData('text/plain').trimEnd();
      if(!/[\t\n]/.test(text))return;
      e.preventDefault();
      const grid=text.split(/\r?\n/).map(r=>r.split('\t').map(Number));
      if(+row+grid.length>rows.length||grid.some(r=>+col+r.length>jobs.length||r.some(n=>!Number.isSafeInteger(n)||n<0)))return error(Error('Periksa ukuran tabel dan angka yang ditempel.'));
      grid.forEach((r,i)=>r.forEach((v,j)=>values[+row+i][key][+col+j]=v));matrix();touch();
    };
    function draw(){
      $('pkJobs').innerHTML=jobs.map((j,i)=>`<div class="pk-person">${input('job'+i,'Pekerjaan '+(i+1),j.name,'maxlength="120"')}${input('rate'+i,'Tarif satuan (Rp)',j.rate,'type="number" min="0"')}${jobs.length>1?btn('del'+i,'Hapus'):''}</div>`).join('');
      jobs.forEach((j,i)=>{
        act('job'+i,e=>{j.name=e.target.value;touch();},'input');
        act('job'+i,matrix,'change');
        act('rate'+i,e=>{j.rate=e.target.valueAsNumber;values.forEach((_,i)=>sum(i));touch();},'input');
        if(jobs.length>1)act('del'+i,()=>{if(confirm('Hapus pekerjaan ini beserta target dan realisasinya?')){jobs.splice(i,1);values.forEach(v=>{v.vol.splice(i,1);v.real.splice(i,1);});draw();touch();}});
      });matrix();
    }
    draw();
    if(p.jobs){
      $('pkAddJob').hidden=true;
      $('pkJobs').innerHTML=jobs.map((j,i)=>{
        const task=taskList.find(t=>t.i===i);
        return task?`<div class="pk-bar border-bottom pb-2"><span><b>${i+1}. ${esc(task.label)}</b><small>${esc(task.role)} · ${date(task.start)} – ${date(task.end)}</small></span><strong>${money(j.rate)}</strong></div>`:'';
      }).join('');
    }
    act('pkAddJob',()=>{
      if(jobs.length>=30)throw Error('Maksimal 30 pekerjaan.');
      jobs.push({name:'',rate:0});values.forEach(v=>{v.vol.push(0);v.real.push(0);});draw();touch();$('job'+(jobs.length-1)).focus();
    });
    if(key==='real')act('pkCopy',()=>{if(confirm('Ganti seluruh realisasi dengan target?')){values.forEach(v=>v.real=[...v.vol]);matrix();touch();}});
    act('pkExcel',()=>$('pkRecipient').click());
    act('pkRecipient',async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      await importVolume(f,rows,jobs,values,key);matrix();touch();
    },'change');
    async function save(){
      if(!p.jobs&&!checkFields(root,[
        ...[...root.querySelectorAll('select[data-row]')].map(el=>[el,!el.value&&'Pilih jabatan.']),
        ...jobs.flatMap((j,i)=>[[ $('job'+i),!j.name.trim()&&'Isi nama pekerjaan.'],[$('rate'+i),(!Number.isSafeInteger(j.rate)||j.rate<0)&&'Isi tarif yang valid.']])
      ]))return false;
      if(!rows.length)throw Error('Paket belum memiliki SPK aktif.');
      root.inert=true;
      try{
        const saved=await api('paketSave',{packId:p.id,...d});
        d.version=saved.version;dirty=false;$('pkState').textContent='Draf tersimpan · v'+saved.version;
      }finally{root.inert=false;}
    }
    act('pkSave',save);
    act('pkDoc',async()=>{
      if(kind==='BAST'&&!rows.some(r=>r.bast))throw Error('Ambil nomor BAST terlebih dahulu.');
      if((dirty||!d.version)&&await save()===false)return;
      documents(data,kind);
    });
  }
  async function importVolume(file,rows,jobs,values,key){
    if(file.size>5e6)throw Error('Gunakan XLSX maksimal 5 MB.');
    if(!window.XLSX)await new Promise((ok,fail)=>{
      const s=document.createElement('script');s.src='vendor/xlsx.full.min.js';s.onload=ok;s.onerror=()=>fail(Error('Pustaka Excel gagal dimuat.'));document.head.append(s);
    });
    const book=XLSX.read(await file.arrayBuffer(),{sheets:0,sheetRows:5001});
    const [head,...raw]=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,defval:''});
    const names=head.map(norm), cols=jobs.map(j=>names.indexOf(norm(j.name)));
    if(cols.includes(-1)||jobs.some(j=>!norm(j.name)))throw Error('Samakan nama pekerjaan dengan judul kolom Excel, misalnya Updating Susenas, Entri Susenas dan Entri Seruti.');
    const updates=new Map();
    for(const row of raw){
      const read=k=>norm(row[names.indexOf(k)]);
      const id=read('sobat id')||read('id sobat'), mail=read('email'), name=read('nama lengkap');
      if(!id&&!mail&&!name)continue;
      const hits=rows.filter(r=>(!id||norm(r.person.id)===id)&&(!mail||norm(r.person.email)===mail)&&(!name||norm(r.person.name)===name));
      const i=rows.indexOf(hits[0]);
      if(hits.length!==1||updates.has(i))throw Error('Ada mitra ganda atau tidak cocok. Periksa ID Sobat, email atau nama lengkap. Tidak ada volume yang diubah.');
      const nums=cols.map(c=>Number(row[c]));
      if(nums.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Periksa volume di Excel.');
      updates.set(i,nums);
    }
    if(!updates.size)throw Error('Tidak ada mitra yang cocok.');
    if(confirm('Ganti volume '+updates.size+' mitra sesuai urutan pekerjaan? Sel kosong dihitung 0.'))updates.forEach((nums,i)=>values[i][key]=nums);
  }

  function words(n){
    if(n<12)return ['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'][n];
    if(n<20)return words(n-10)+' belas';
    for(const [unit,label] of [[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta'],[1000,'ribu'],[100,'ratus'],[10,'puluh']]){
      if(n<unit)continue;
      const q=Math.floor(n/unit);
      return (q===1&&[100,1000].includes(unit)?'se'+label:words(q)+' '+label)+(n%unit?' '+words(n%unit):'');
    }
  }
  function written(s,full=false){
    const day=new Date(s+'T12:00:00');
    const fmt=opt=>day.toLocaleDateString('id-ID',opt);
    const long=words(day.getDate())+' '+fmt({month:'long'})+' tahun '+words(day.getFullYear());
    return full?fmt({weekday:'long'})+', tanggal '+long+' ('+date(s)+')':long;
  }
  function documents(data,kind){
    const {p,rows,draft:d,access}=data;
    const targets=rows.filter(r=>kind==='SPK'||r.bast), key=kind==='SPK'?'vol':'real';
    const fields={spk:'Nomor SPK',tglspk:'Tanggal SPK',nama:'Nama lengkap',alamat:'Alamat detail',pekerjaan:'Pekerjaan asal',jabatan:'Jabatan kegiatan',sobat:'ID Sobat',email:'Email',ppk:'Nama PPK',kegiatan:'Nama kegiatan',periode:'Periode',mulai:'Mulai kegiatan',akhir:'Selesai kegiatan',rincian:'Rincian pekerjaan',total:'Total honor',instansi:'Instansi'};
    fields.pembuka_spk='Hari dan tanggal SPK lengkap';
    fields.terbilang_spk='Tanggal SPK terbilang';
    if(kind==='BAST')Object.assign(fields,{pembuka_bast:'Hari dan tanggal BAST lengkap',bast:'Nomor BAST',tglbast:'Tanggal BAST'});
    // Volume dan tarif terikat nama pekerjaan, tetap sama bila urutan berubah.
    const keys=d.jobs.map(j=>'volume_'+MergeWord.key(j.name));
    keys.forEach((k,i)=>{fields[k]='Volume · '+d.jobs[i].name;fields['tarif_'+k.slice(7)]='Tarif · '+d.jobs[i].name;fields['rupiah_'+k.slice(7)]='Tarif dan terbilang · '+d.jobs[i].name;});
    const vals=r=>{
      const v=d.items[r.spk.id],u=r.person;
      const map={spk:r.spk.number,tglspk:date(r.spk.date),nama:u.name,alamat:u.address,pekerjaan:u.work,jabatan:v.role,sobat:u.id,email:u.email,ppk:d.ppk,kegiatan:p.name,periode:p.period,mulai:date(p.start),akhir:date(p.end),instansi:'BPS Kabupaten Blora'};
      map.pembuka_spk=written(r.spk.date,true);map.terbilang_spk=written(r.spk.date);
      if(kind==='BAST'){map.pembuka_bast=written(r.bast.date,true);map.bast=r.bast.number;map.tglbast=date(r.bast.date);}
      if(r.tasks?.length)map.kegiatan=[...new Set(r.tasks.map(t=>t.name+' · '+t.period))].join(', ');
      for(const task of r.tasks||[]){
        const raw=MergeWord.key(task.job);
        if(r.tasks.filter(t=>MergeWord.key(t.job)===raw).length===1){
          map['volume_'+raw]=v[key][task.i];
          map['tarif_'+raw]=money(task.rate);
          map['rupiah_'+raw]=money(task.rate)+',00 ('+words(task.rate).replace(/\b\w/g,c=>c.toUpperCase())+' Rupiah)';
        }
      }
      map.total=money(v[key].reduce((n,q,i)=>n+q*d.jobs[i].rate,0));
      map.rincian=d.jobs.map((j,i)=>v[key][i]?(p.jobs?j.name.split(' · ').slice(0,-1).join(' · '):j.name)+' '+v[key][i]+' × '+money(j.rate):'').filter(Boolean).join(', ');
      keys.forEach((k,i)=>{
        const raw=k.slice(7);map[k]=v[key][i];map['tarif_'+raw]=money(d.jobs[i].rate);
        map['rupiah_'+raw]=money(d.jobs[i].rate)+',00 ('+words(d.jobs[i].rate).replace(/\b\w/g,c=>c.toUpperCase())+' Rupiah)';
        if(!Object.hasOwn(fields,raw)&&!Object.hasOwn(map,raw))map[raw]=v[key][i];
      });
      return map;
    };
    root.innerHTML=(p?header(p,rows):btn('pkBack','‹ Semua paket'))+
      panel((p?'2 · Template Word ':'Template resmi · ')+kind,`
      <div class="pk-bar"><div>${btn('pkOfficial','Muat resmi')} ${p?btn('pkOwn','Muat dari paket'):btn('pkChange','Beralih ke '+(kind==='SPK'?'BAST':'SPK'))} ${btn('pkUpload','Unggah DOCX')}<input type="file" id="pkFile" accept=".docx" hidden></div>${p?btn('pkEdit','‹ Rincian pekerjaan'):''}</div>
      <p class="pk-info" id="pkStatus" role="status">Unggah dokumen Word atau muat template tersimpan. Cek kembali teks tetap seperti kegiatan, tanggal, tarif dan nama pejabat.</p>
      <div id="pkWork" hidden>
      <div class="pk-tools">${select('pkField','Kolom pengganti',Object.keys(fields).map(k=>option(k,fields[k])).join(''))}
        ${btn('pkMap','Tandai teks',true)}${btn('pkUndo','Urungkan')}</div>
      <p id="pkSelection" role="status">Sorot teks pada satu paragraf, pilih kolom, lalu tekan Tandai teks.</p>
      <div class="pk-paper" id="pkPaper" tabindex="0"></div>
      <div class="pk-bar">${p?btn('pkSaveDoc','Simpan untuk paket'):''}${access.editor?btn('pkPublish','Simpan sebagai resmi'):''}</div></div>`)+
      (p?panel('3 · Periksa dan unduh',`<div class="pk-bar">${select('pkPerson','Pratinjau penerima',targets.map((r,i)=>option(i,r.person.name+' · '+r[kind.toLowerCase()].number)).join(''))}
      <div>${btn('pkOne','Unduh satu DOCX',targets.length===1)} ${targets.length>1?btn('pkZip','Unduh '+targets.length+' '+kind+' (.zip)',true):''}</div></div>
      <p>Pratinjau menampilkan teks. Periksa tata letak di Word sebelum mencetak. Hanya nomor ${kind} aktif yang disertakan.</p><div id="pkPreview" class="pk-paper"></div>`):'');
    window.scrollTo(0,0);
    let doc,selection;
    act('pkBack',list);
    if(p){
      act('pkEdit',()=>{if(discard())edit(data,kind);});
      act('pkPerson',preview,'change');
      act('pkOwn',()=>load(false));
      act('pkOne',()=>exportRows([targets[+$('pkPerson').value]]));
      if(targets.length>1)act('pkZip',()=>exportRows(targets));
      act('pkSaveDoc',()=>saveDoc(false));
    }else act('pkChange',()=>{if(discard())documents(data,kind==='SPK'?'BAST':'SPK');});
    const status=s=>{$('pkStatus').textContent=s;};
    function preview(){
      if(!doc||!p)return;
      const v=vals(targets[+$('pkPerson').value]);
      $('pkPreview').innerHTML=doc.lines().filter(Boolean).map(s=>'<p>'+esc(s).replace(/\{\{([^{}]+)\}\}/g,(a,k)=>Object.hasOwn(v,k)&&v[k]!==''&&v[k]!=null?'<mark>'+esc(v[k])+'</mark>':'<mark class="pk-missing">'+a+'</mark>')+'</p>').join('');
    }
    function draw(){
      selection=null;
      $('pkSelection').textContent='Sorot teks dalam satu paragraf, pilih kolom, lalu tekan Tandai teks.';
      $('pkWork').hidden=false;
      const paper=$('pkPaper'),top=paper.scrollTop;
      paper.innerHTML=doc.lines().map((s,i)=>s.trim()?`<p data-line="${i}">${esc(s).replace(/\{\{[^{}]+\}\}/g,m=>'<mark>'+m+'</mark>')}</p>`:'').join('');
      paper.scrollTop=top;preview();
    }
    const paper=$('pkPaper');
    function capture(){
      const s=getSelection();if(!s.rangeCount)return;
      const range=s.getRangeAt(0);
      if(!paper.contains(range.startContainer))return;
      const line=range.startContainer.parentElement?.closest('[data-line]');
      selection=null;
      if(!line||!line.contains(range.endContainer)||!range.toString().trim()){$('pkSelection').textContent='Pilih teks dalam satu paragraf.';return;}
      const before=range.cloneRange();before.selectNodeContents(line);before.setEnd(range.startContainer,range.startOffset);
      const a=before.toString().length;
      selection=[Number(line.dataset.line),a,a+range.toString().length];
      $('pkSelection').textContent='Teks terpilih “'+range.toString().slice(0,100)+'”';
    }
    paper.onpointerup=capture;paper.onkeyup=capture;paper.ontouchend=()=>setTimeout(()=>{if(paper.isConnected)capture();},100);
    act('pkMap',()=>{
      if(!selection)throw Error('Sorot teks yang akan diganti di dokumen.');
      doc.map(...selection,$('pkField').value);dirty=true;draw();status('Penanda berubah. Simpan template agar dapat digunakan kembali.');
    });
    act('pkUndo',()=>{doc.undo();dirty=true;draw();});
    const template=(official,extra={})=>api('template',{packId:p?.id,kind,official,...extra});
    async function load(official){
      if(!discard())return;
      const result=await template(official);
      if(!paper.isConnected)return;
      doc=MergeWord.read(Uint8Array.from(atob(result.content),c=>c.charCodeAt(0)),kind);
      draw();status('Template '+(official?'resmi':'paket')+' dimuat. Periksa semua teks tetap sebelum mencetak.');
    }
    async function saveDoc(official){
      if(official&&!confirm('Ganti template resmi '+kind+' untuk semua tim? Pastikan tidak ada data pribadi contoh atau teks yang hanya berlaku untuk satu paket.'))return;
      await template(official,{content:MergeWord.base64(doc.bytes())});
      dirty=false;status('Template '+(official?'resmi':'paket')+' tersimpan.');
    }
    act('pkOfficial',()=>load(true));
    if(access.editor)act('pkPublish',()=>saveDoc(true));
    act('pkUpload',()=>$('pkFile').click());
    act('pkFile',async e=>{
      const f=e.target.files[0];e.target.value='';if(!f||!discard())return;
      doc=MergeWord.read(new Uint8Array(await f.arrayBuffer()),kind);
      dirty=true;draw();status(f.name+' · '+kind+' · Periksa angka dan tanggal yang masih berupa teks biasa.');
    },'change');
    async function exportRows(batch){
      if(!doc)throw Error('Muat atau unggah template Word terlebih dahulu.');
      const tags=doc.lines().flatMap(s=>MergeWord.tokens(s).map(m=>m[1]));
      for(const k of ['nama',kind.toLowerCase()])if(!tags.includes(k))throw Error('Tandai '+fields[k]+' di template sebelum mengunduh.');
      for(const r of batch){
        const v=vals(r),missing=tags.find(k=>!Object.hasOwn(v,k)||v[k]==null||v[k]==='');
        if(missing)throw Error(r.person.name+' · Isi atau petakan kembali {{'+missing+'}}.');
      }
      if(!confirm('Sudah memeriksa tanggal, kegiatan, jabatan, volume dan tarif pada dokumen '+kind+'?'))return;
      root.inert=true;writing=true;
      try{
        const fresh=await api('paketDetail',{packId:p.id});
        if(fresh.draft.version!==d.version||JSON.stringify(fresh.rows)!==JSON.stringify(rows))throw Error('Agenda atau draf berubah. Muat ulang paket.');
        let zip,parts=[];
        if(batch.length>1)zip=new fflate.Zip((err,chunk,final)=>{
          if(err)throw err;parts.push(new Blob([chunk]));
          if(final)MergeWord.download(new Blob(parts),kind+'-'+p.year+'.zip');
        });
        for(const [i,r] of batch.entries()){
          status('Menyiapkan '+(i+1)+' dari '+batch.length+' dokumen…');
          await new Promise(ok=>setTimeout(ok,0));
          const bytes=doc.bytes(vals(r));
          const name=kind+'-'+String(i+1).padStart(3,'0')+'-'+r.person.name.replace(/[^\p{L}\p{N} ._-]/gu,'_')+'.docx';
          if(zip){const entry=new fflate.ZipPassThrough(name);zip.add(entry);entry.push(bytes,true);}
          else MergeWord.download(bytes,name);
        }
        zip?.end();status('Unduhan disiapkan. Buka DOCX di Word untuk memeriksa tata letak dan mencetak.');
      }finally{root.inert=false;writing=false;}
    }
  }
  return {init,category,open,refresh:()=>{indexes.clear();packPromise=null;current='';},clear:()=>{dirty=writing=false;indexes.clear();packPromise=null;form.replaceChildren();root.replaceChildren();}};
})();
