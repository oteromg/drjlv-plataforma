// Envío de los formularios de interés ("Me interesa") y de propuestas ("¿Qué te gustaría aprender?") a /api/interes.
(function(){document.querySelectorAll('form.jlv-interes').forEach(function(f){if(f.dataset.bound)return;f.dataset.bound='1';
    f.addEventListener('submit',function(e){e.preventDefault();
      var em=f.querySelector('input[type=email]'),ok=f.querySelector('input[name=consentimiento]'),fld=em.closest('.jlv-field'),hint=fld.querySelector('.jlv-field__hint');
      var tema=f.querySelector('[name=tema]');
      // Temas marcados (página de guías) + texto libre «Otros». Hace falta al menos uno de los dos.
      var marcados=[].map.call(f.querySelectorAll('input[name=temas]:checked'),function(x){return x.value});
      var libre=tema?tema.value.trim():'';
      var temaTxt=marcados.join(' · ')+(marcados.length&&libre?' · Otros: ':'')+libre;
      if(tema&&temaTxt.length<3){tema.closest('.jlv-field').classList.add('jlv-field--error');tema.focus();return}
      var valid=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value.trim());
      fld.classList.toggle('jlv-field--error',!valid);
      if(!valid){hint.textContent='Error: escribe un email con @ y dominio, por ejemplo carmen@correo.es.';em.focus();return}
      if(!ok.checked){ok.focus();ok.closest('.jlv-check').style.color='var(--critical)';return}
      var btn=f.querySelector('button[type=submit]'),label=btn.textContent;btn.disabled=true;btn.textContent='Enviando…';
      var done=function(){btn.hidden=true;var n=f.querySelector('.ifm__note');if(n)n.hidden=true;f.querySelector('[role=status]').hidden=false};
      var pr=f.querySelector('input[name=precio]:checked'),nov=f.querySelector('input[name=novedades]');
      var data={tipo:f.dataset.tipo,producto:(f.producto&&f.producto.value)||'',perfil:(f.perfil&&f.perfil.value)||(f.querySelector('input[name=perfil]:checked')||{}).value||'',precio:pr?pr.value:'',tema:tema?temaTxt:'',novedades:!!(nov&&nov.checked),email:em.value.trim(),consentimiento:true,ruta:location.pathname,r:window.__r?window.__r():'',o:window.__o?window.__o():'',web:f.web.value};
      var url=f.dataset.endpoint;
      if(!url){setTimeout(done,500);return}
      fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
        .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'');done()})})
        .catch(function(e){btn.disabled=false;btn.textContent=label;hint.textContent='Error: '+(e&&e.message?e.message:'no se ha podido enviar. Prueba de nuevo en un momento.');fld.classList.add('jlv-field--error')});
    });});})();
