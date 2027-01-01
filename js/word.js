/* Editor DOCX. Pertahankan bagian OOXML, gaya, tabel, dan format run asli. */
window.MergeWord=(()=>{
  'use strict';
  const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const nodes=(el,tag)=>Array.from(el.getElementsByTagNameNS(NS,tag));
  const paragraphs=doc=>nodes(doc,'p');
  const text=p=>nodes(p,'t').map(n=>n.textContent).join('');
  const serialize=doc=>fflate.strToU8(new XMLSerializer().serializeToString(doc));
  const xml=bytes=>{
    const s=fflate.strFromU8(bytes);
    if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('XML tidak didukung.');
    const doc=new DOMParser().parseFromString(s,'application/xml');
    if(doc.querySelector('parsererror'))throw Error('XML Word tidak dapat dibaca.');
    return doc;
  };
  const aliases={nama_lengkap:'nama',nama_mitra:'nama',alamat_detail:'alamat',nomor_spk:'spk',nomor_bast:'bast',id_sobat:'sobat',sobat_id:'sobat'};
  const key=v=>v.trim().toLowerCase().replace(/\s+/g,'_');
  const field=v=>'{{'+(aliases[key(v)]||key(v))+'}}';
  const tokens=s=>[...s.matchAll(/\{\{([^{}]+)\}\}/g)];
  // Rentang karakter satu paragraf dapat melintasi beberapa run Word.
  function replace(p,start,end,value){
    let off=0;
    for(const node of nodes(p,'t')){
      const s=node.textContent, stop=off+s.length;
      if(stop>start&&off<end&&s.length){
        node.textContent=s.slice(0,Math.max(0,start-off))+(off<=start?value:'')+s.slice(Math.max(0,end-off));
        node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
      }
      off=stop;
    }
  }
  function convert(doc){
    const makeRun=(el,name)=>{
      const run=doc.createElementNS(NS,'w:r'),t=doc.createElementNS(NS,'w:t');
      const style=nodes(el,'rPr')[0];
      if(style)run.append(style.cloneNode(true));
      t.textContent=field(name);run.append(t);return run;
    };
    const merge=/^\s*MERGEFIELD\s+(?:"([^"]+)"|([^\s\\]+))/i;
    for(const simple of nodes(doc,'fldSimple')){
      const m=merge.exec(simple.getAttributeNS(NS,'instr')||'');
      if(m)simple.replaceWith(makeRun(simple,m[1]||m[2]));
    }
    for(const p of paragraphs(doc)){
      let group=null;
      for(const run of [...p.children].filter(e=>e.localName==='r')){
        const type=nodes(run,'fldChar')[0]?.getAttributeNS(NS,'fldCharType');
        if(type==='begin')group=[];
        if(!group)continue;
        group.push(run);
        if(type==='end'){
          const m=merge.exec(group.flatMap(g=>nodes(g,'instrText')).map(x=>x.textContent).join(''));
          if(m){
            group[0].before(makeRun(group.find(r=>nodes(r,'t').length)||group[0],m[1]||m[2]));
            group.forEach(x=>x.remove());
          }
          group=null;
        }
      }
      for(const m of [...text(p).matchAll(/«([^»]+)»/g)].reverse())replace(p,m.index,m.index+m[0].length,field(m[1]));
    }
    if(nodes(doc,'instrText').some(t=>/MERGEFIELD/i.test(t.textContent)))throw Error('Ada field bertingkat. Ubah menjadi teks {{nama}} di Word.');
  }
  // A4 dengan margin 1,27 cm. Word mengulang judul tabel pada halaman berikutnya.
  function workTable(doc,grid){
    const table=doc.createElementNS(NS,'w:tbl');
    function add(parent,tag,attrs={}){
      const el=doc.createElementNS(NS,'w:'+tag);
      for(const [key,value] of Object.entries(attrs))el.setAttributeNS(NS,'w:'+key,String(value));
      parent.appendChild(el);return el;
    }
    const widths=grid[0].length===4?[3060,2820,1650,2930]:[4330,3910,2220];
    const props=add(table,'tblPr');
    add(props,'tblW',{w:5000,type:'pct'});
    const borders=add(props,'tblBorders');
    for(const side of ['top','left','bottom','right','insideH','insideV'])
      add(borders,side,{val:'single',sz:4,color:'707070'});
    add(props,'tblLayout',{type:'fixed'});
    const columns=add(table,'tblGrid');
    widths.forEach(w=>add(columns,'gridCol',{w}));
    grid.forEach((row,i)=>{
      const tr=add(table,'tr'),prop=add(tr,'trPr');
      add(prop,'cantSplit');
      if(!i)add(prop,'tblHeader');
      row.forEach((value,j)=>{
        const cell=add(tr,'tc'),cp=add(cell,'tcPr');
        add(cp,'tcW',{type:'dxa',w:widths[j]});
        if(!i)add(cp,'shd',{fill:'EEEEEE'});
        add(cp,'vAlign',{val:'center'});
        const p=add(cell,'p'),pr=add(p,'pPr');
        if(!i)add(pr,'keepNext');
        add(pr,'spacing',{before:40,after:40,line:240,lineRule:'auto'});
        add(pr,'jc',{val:!i||j===2?'center':'left'});
        value.split('\n').forEach((line,k)=>{
          const run=add(p,'r'),style=add(run,'rPr');
          add(style,'rFonts',{ascii:'Times New Roman',hAnsi:'Times New Roman'});
          if(!i)add(style,'b');
          add(style,'sz',{val:k?18:20});
          if(k)add(run,'br');
          add(run,'t').textContent=line;
        });
      });
    });
    return table;
  }

  function read(bytes,kind){
    if(bytes.length>10e6)throw Error('Batas ukuran DOCX 10 MB.');
    let size=0;
    const parts=fflate.unzipSync(bytes,{filter:f=>{
      size+=f.originalSize;
      if(size>35e6||/vbaProject|embeddings\/|activeX|(^|\/)\.\.\/|^\/|\\/i.test(f.name))throw Error('Gunakan DOCX tanpa objek tertanam atau makro, maksimal 35 MB setelah diekstrak.');
      return true;
    }});
    const path='word/document.xml';
    if(!parts[path])throw Error('Unggah dokumen Microsoft Word .docx.');
    for(const name of Object.keys(parts)){
      if(/\.rels$/.test(name)){
        const rel=xml(parts[name]);
        for(const link of [...rel.documentElement.children]){
          if(/mailMerge|recipientData/i.test(link.getAttribute('Type')))link.remove();
          else if(link.getAttribute('TargetMode')==='External'&&!link.getAttribute('Type').endsWith('/hyperlink'))throw Error('Hapus tautan data atau gambar eksternal dari DOCX.');
        }
        parts[name]=serialize(rel);
      }
      if(name==='word/settings.xml'){
        const settings=xml(parts[name]);
        nodes(settings,'mailMerge').forEach(x=>x.remove());parts[name]=serialize(settings);
      }
    }
    let doc=xml(parts[path]);
    if(nodes(doc,'instrText').some(n=>/\b(DDEAUTO|DDE|INCLUDETEXT|INCLUDEPICTURE|LINK)\b/i.test(n.textContent)))throw Error('Hapus field eksternal dari dokumen.');
    const body=nodes(doc,'body')[0],children=[...body.children];
    const cut=children.findIndex(n=>/^BERITA ACARA SERAH TERIMA PEKERJAAN/i.test(text(n).trim()));
    if(cut>0&&children.slice(0,cut).some(n=>/PERJANJIAN KERJA|SURAT PERINTAH KERJA|SPK/i.test(text(n)))){
      children.forEach((n,i)=>{if(n.localName!=='sectPr'&&(kind==='SPK'?i>=cut:i<cut))n.remove();});
    }
    convert(doc);
    const history=[];
    return {
      lines:()=>paragraphs(doc).map(text),
      map(i,a,b,k){
        const p=paragraphs(doc)[i];
        if(!p||a>=b||!text(p).slice(a,b).trim())throw Error('Sorot teks di satu paragraf.');
        if(tokens(text(p)).some(m=>a<m.index+m[0].length&&b>m.index&&(a>m.index||b<m.index+m[0].length)))throw Error('Sorot seluruh penanda yang ingin diganti.');
        history.push(serialize(doc));if(history.length>25)history.shift();
        replace(p,a,b,field(k));
      },
      undo(){if(history.length)doc=xml(history.pop());},
      bytes(values,grid){
        const out=doc.cloneNode(true);
        if(values)for(const p of paragraphs(out)){
          if(grid&&text(p).trim()==='{{tabel_pekerjaan}}'&&p.parentNode.localName==='body'){
            p.replaceWith(workTable(out,grid));
            continue;
          }
          for(const m of tokens(text(p)).reverse()){
            const v=values[m[1]];
            if(!Object.hasOwn(values,m[1])||v==null||v==='')throw Error('Isi atau petakan kembali '+m[0]+'.');
            replace(p,m.index,m.index+m[0].length,String(v));
          }
        }
        return fflate.zipSync({...parts,[path]:serialize(out)},{level:4});
      }
    };
  }
  function base64(bytes){
    let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);
  }
  function download(bytes,name){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  return {read,key,tokens,base64,download};
})();
