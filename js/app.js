/* Valley Fever Exposure Risk: map, year-by-year view, Kern close-up and section menu.
   Data comes from data/*.js, loaded first. All text goes through T(english, spanish) from
   js/i18n.js, and each view redraws when the language changes (the "vf:lang" event). */
var RAST={R:'img/climate-2019-2023.png',H:'img/climate-2001-2023.png'};

var $=function(i){return document.getElementById(i)};
var VW=640,VH=731.1;
if(typeof T!=='function')window.T=function(e){return e};
function fmtRate(v){return v===0?'0':v>=10?Math.round(v).toLocaleString('en-US'):v.toFixed(1)}
function num(v){return v.toLocaleString('en-US')}
function nz(v){return (v===null||v===undefined)?T('not shown','no se muestra'):num(v)}
function cName(n){return T(n+' County','Condado de '+n)}
function aName(k){return T(PD[k].n,(window.PD_ES&&PD_ES[k])||PD[k].n)}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
var BINS=[[1,'#f6f4f0'],[5,'#fbd9c0'],[15,'#f7bd94'],[40,'#f29e68'],[90,'#eb6834'],[200,'#c94e1f'],[1e9,'#6b2609']];
function rateColor(v){for(var i=0;i<BINS.length;i++){if(v<BINS[i][0])return BINS[i][1]}return '#6b2609'}
var KWORK=[[6,'#eef3f9'],[10,'#cde2fb'],[15,'#9ec5f4'],[22,'#5598e7'],[1e9,'#1c5cab']];
function workColor(p){for(var i=0;i<KWORK.length;i++)if(p<KWORK[i][0])return KWORK[i][1]}
var SBASE='#efece6',STEAL=['#7fbdb7','#52a29b','#2a807a','#0f5652'],SBINS=[500,1500,3000,6000];
function sitesColor(v){if(v===null||v===undefined||v<SBINS[0])return SBASE;for(var i=1;i<SBINS.length;i++){if(v<SBINS[i])return STEAL[i-1]}return STEAL[3]}
function LEG(k){return {
 rate:[['#f6f4f0',T('under 1','menos de 1')],['#fbd9c0',T('1 to 5','1 a 5')],['#f7bd94',T('5 to 15','5 a 15')],['#f29e68',T('15 to 40','15 a 40')],['#eb6834',T('40 to 90','40 a 90')],['#c94e1f',T('90 to 200','90 a 200')],['#6b2609',T('200 or more','200 o más')]],
 model:[['#fbd9c0',T('much lower','mucho más baja')],['#f29e68',T('lower','más baja')],['#c94e1f',T('higher','más alta')],['#6b2609',T('much higher','mucho más alta')]],
 work:[['#eef3f9',T('under 6%','menos de 6%')],['#cde2fb',T('6 to 10%','6 a 10%')],['#9ec5f4',T('10 to 15%','10 a 15%')],['#5598e7',T('15 to 22%','15 a 22%')],['#1c5cab',T('22% or more','22% o más')]],
 sites:[['#efece6',T('under 500','menos de 500')],['#7fbdb7',T('500 to 1,500','500 a 1,500')],['#52a29b',T('1,500 to 3,000','1,500 a 3,000')],['#2a807a',T('3,000 to 6,000','3,000 a 6,000')],['#0f5652',T('6,000 or more','6,000 o más')]]}[k]}
function LTITLE(k){return {rate:T('Reported cases a year for every 100,000 people','Casos reportados al año por cada 100,000 habitantes'),
 model:T('Climate match compared with the rest of California','Similitud climática comparada con el resto de California'),
 work:T('Share of working residents in outdoor industries','Porcentaje de residentes que trabajan en industrias al aire libre'),
 sites:T('People at soil-disturbing employer sites','Personas en sitios de empleadores que remueven la tierra')}[k]}
function HINT(k){return {rate:T('Counting per 100,000 people lets big and small counties be compared fairly. Cases are counted where people live.','Contar por cada 100,000 habitantes permite comparar con justicia condados grandes y pequeños. Los casos se cuentan donde vive la gente.'),
 model:T('How much the climate is like places where people already get sick. Like a fire-danger sign, it shows conditions, not the fungus itself. Not a soil test and not a measure of dust.','Qué tanto se parece el clima al de los lugares donde la gente ya se enferma. Como un letrero de riesgo de incendio, muestra condiciones, no el hongo. No es una prueba de suelo ni mide el polvo.'),
 work:T('Farming, construction, mining and oil and gas, from a sample survey. Each area holds about 100,000 people.','Trabajo agrícola, construcción, minería y petróleo y gas, de una encuesta por muestreo. Cada zona tiene unas 100,000 personas.'),
 sites:T('Counted where the employer is based, for sites with five or more employees, from a business directory.','Contados donde tiene su sede el empleador, en sitios con cinco o más empleados, de un directorio de negocios.')}[k]}
var BANDW={'much higher':['Much higher','Mucho más alta'],'higher':['Higher','Más alta'],'lower':['Lower','Más baja'],'much lower':['Much lower','Mucho más baja']};
function band(cb){var b=BANDW[cb]||[cb,cb];return T(b[0],b[1])}
var M={layer:'rate',period:'R',hi:false,sel:'Kern',psel:null,fk:null};
var YBT={MODELED:'#4f3fc0',OBSERVED:'#a8411a',WEATHER:'#1d5aa3'};
function stateRate(){var c=0,p=0;for(var n in CD){c+=(M.period==='R'?CD[n].rateR:CD[n].rateH)*CD[n].pop;p+=CD[n].pop}return c/p}
function vsState(r){var s=stateRate(),x=r/s,st=fmtRate(s);
  if(x>=3)return T('About '+NW(Math.round(x))+' times the California rate of '+st+'.','Unas '+NW(Math.round(x))+' veces la tasa de California, que es de '+st+'.');
  if(x>=1.25)return T('About '+x.toFixed(1)+' times the California rate of '+st+'.','Unas '+x.toFixed(1)+' veces la tasa de California, que es de '+st+'.');
  if(x>=0.8)return T('Close to the California rate of '+st+'.','Cerca de la tasa de California, que es de '+st+'.');
  if(x>=0.2)return T('Below the California rate of '+st+'.','Por debajo de la tasa de California, que es de '+st+'.');
  return T('Far below the California rate of '+st+'.','Muy por debajo de la tasa de California, que es de '+st+'.')}
function fillFind(){var a=isArea(),k=(a?'a':'c')+VFI18N.lang;if(M.fk===k)return;M.fk=k;var o=a?Object.keys(PD).map(function(i){return [i,aName(i)]}):Object.keys(CD).map(function(n){return [n,cName(n)]});
  o.sort(function(x,y){return x[1].localeCompare(y[1],VFI18N.lang)});
  $('mFind').innerHTML='<option value="">'+(a?T('Choose an area','Elija una zona'):T('Choose a county','Elija un condado'))+'</option>'+o.map(function(p){return '<option value="'+p[0]+'">'+esc(p[1])+'</option>'}).join('')}
function span(){return M.period==='R'?T('2019 to 2023','2019 a 2023'):T('2001 to 2023','2001 a 2023')}
function cls(b){var c=Math.floor(b/3)===2,w=b%3===2;return c&&w?'both':c?'clim':w?'work':'none'}
function isArea(){return M.layer==='work'||M.layer==='sites'}
function buildHi(){
  var g=$('hiG'),h='';
  document.querySelectorAll('#pumas .pum').forEach(function(el){var k=el.getAttribute('data-i'),d=el.getAttribute('d');
    h+='<path class="halo" data-k="'+k+'" d="'+d+'"/><path class="ink" data-k="'+k+'" d="'+d+'"/>'});
  g.innerHTML=h}
function nBoth(){var n=0;for(var k in WP){if(cls(WP[k].t1['b'+M.period])==='both')n++}return n}
function paint(){
  var L=M.layer;
  if(isArea()&&!M.hi)M.period='R';   /* the period switch is hidden here, so show 2019 to 2023 */
  fillFind();
  ['Rate','Model','Work','Sites'].forEach(function(b){$('ly'+b).setAttribute('aria-pressed',L===b.toLowerCase()?'true':'false')});
  $('rLayer').style.display=L==='model'?'':'none';
  $('rLayer').setAttribute('href',RAST[M.period]);
  $('counties').style.display=isArea()?'none':'';
  $('pumas').style.display=isArea()?'':'none';
  document.querySelectorAll('#counties .cty').forEach(function(el){var n=el.getAttribute('data-n'),d=CD[n];if(!d)return;var r=M.period==='R'?d.rateR:d.rateH;
    if(L==='model'){el.setAttribute('fill-opacity','0')}else{el.setAttribute('fill-opacity','1');el.setAttribute('fill',rateColor(r))}
    el.setAttribute('aria-label',cName(n)+'. '+(L==='model'?T('Climate match '+d.cb+' than most of California. ','Similitud climática '+band(d.cb).toLowerCase()+' que la mayor parte de California. '):'')+T('Rate of '+fmtRate(r)+' reported cases a year for every 100,000 people, '+span()+'.','Tasa de '+fmtRate(r)+' casos reportados al año por cada 100,000 habitantes, '+span()+'.'));
    var tt=el.querySelector('title');if(tt)tt.textContent=cName(n)});
  document.querySelectorAll('#pumas .pum').forEach(function(el){var k=el.getAttribute('data-i'),d=PD[k],w=WP[k];
    el.setAttribute('fill',L==='work'?(d?workColor(d.pct):SBASE):sitesColor(w?w.t1.e:null));
    if(d)el.setAttribute('aria-label',aName(k)+'. '+T('Outdoor industries employ '+Math.round(d.pct)+' percent of working residents.','Las industrias al aire libre emplean al '+Math.round(d.pct)+' por ciento de los residentes que trabajan.'))});
  $('hiG').style.display=M.hi?'':'none';
  if(M.hi)document.querySelectorAll('#hiG path').forEach(function(p){var w=WP[p.getAttribute('data-k')];p.style.display=(w&&cls(w.t1['b'+M.period])==='both')?'':'none'});
  $('perGroup').style.display=(L==='rate'||L==='model'||M.hi)?'':'none';
  $('perR').setAttribute('aria-pressed',M.period==='R');$('perH').setAttribute('aria-pressed',M.period==='H');
  var lg='<span class="lt">'+LTITLE(L)+(L==='rate'||L==='model'?', '+span():'')+'</span>'+LEG(L).map(function(p){return '<span><i style="background:'+p[0]+'"></i>'+p[1]+'</span>'}).join('');
  if(M.hi)lg+='<span style="width:100%"><i class="sw" style="background:#fff;border:2.3px solid #8b1e5f"></i>'+T('outlined: many soil-disturbing workers and a high climate match ('+nBoth()+' areas)','con contorno: muchos trabajadores que remueven la tierra y alta similitud climática ('+nBoth()+' zonas)')+(isArea()?'':T('. Switch to Outdoor workers or Employer sites to see each outlined area’s numbers','. Cambie a Trabajadores al aire libre o Sitios de empleadores para ver los números de cada zona marcada'))+'</span>';
  $('legendBox').innerHTML=lg;
  $('mapHint').textContent=HINT(L);
  if(isArea())showArea(M.psel);else showCounty(M.sel);
}
function links(county,area){var s='';
  if(county)s+='<a href="#years" data-yb="'+county+'">'+T(county+' year by year',cName(county)+' año por año')+'</a>';
  if(county==='Kern'||(area&&KC.lab[area]))s+=(s?' &middot; ':'')+'<a href="#kernclose" data-kc="'+(area&&KC.lab[area]?area:'192')+'">'+T('Kern close-up','Kern de cerca')+'</a>';
  return s?'<p class="plink">'+s+'</p>':''}
function showCounty(n){
  var d=CD[n];if(!d)return;M.sel=n;
  document.querySelectorAll('#counties .cty').forEach(function(el){el.classList.toggle('sel',el.getAttribute('data-n')===n)});
  var rate=M.period==='R'?d.rateR:d.rateH,cases=M.period==='R'?d.casesR:d.casesH,h='<h3>'+cName(n)+'</h3>';
  if(M.layer==='model'){
    h+='<div class="big" style="font-size:28px">'+band(d.cb)+'<small>'+T('climate match than most of California','similitud climática que la mayor parte de California')+'</small></div>';
    h+='<p class="pexp">'+T('Conditions are '+(d.cb.indexOf('higher')>=0?'more':'less')+' like the places where people already get sick. That says nothing about the soil at any one spot.','Las condiciones se parecen '+(d.cb.indexOf('higher')>=0?'más':'menos')+' a las de los lugares donde la gente ya se enferma. Eso no dice nada del suelo en un punto específico.')+'</p>';
    h+='<dl class="kv"><dt>'+T('Reported cases a year per 100,000 people, ','Casos reportados al año por cada 100,000 habitantes, ')+span()+'</dt><dd>'+fmtRate(rate)+'</dd>';
  } else {
    h+='<div class="big">'+fmtRate(rate)+'<small>'+T('reported cases a year for every 100,000 people, ','casos reportados al año por cada 100,000 habitantes, ')+span()+'</small></div>';
    h+='<p class="pexp">'+vsState(rate)+'</p>';
    h+='<dl class="kv">';
  }
  h+='<dt>'+T('Cases reported, ','Casos reportados, ')+span()+'</dt><dd>'+num(cases)+'</dd>';
  h+='<dt>'+T('Residents','Habitantes')+'</dt><dd>'+num(Math.round(d.pop))+'</dd>';
  var w=WC[n];if(w)h+='<dt>'+T('People at soil-disturbing employer sites','Personas en sitios de empleadores que remueven la tierra')+'</dt><dd>'+nz(w.t1.e)+'</dd>';
  h+='</dl>';
  if(d.end)h+='<span class="tag">'+T('Named in Labor Code 6709, so construction crews here must get Valley Fever training','Nombrado en el Código Laboral, sección 6709: las cuadrillas de construcción aquí deben recibir capacitación sobre la fiebre del valle')+'</span>';
  $('mPanel').innerHTML=h+links(n,null);$('mFind').value=n;
}
function showArea(k){
  document.querySelectorAll('#pumas .pum').forEach(function(el){el.classList.toggle('sel',el.getAttribute('data-i')===k)});
  if(k===null||!PD[k]){$('mPanel').innerHTML='<h3>'+(M.layer==='work'?T('Outdoor workers','Trabajadores al aire libre'):T('Employer sites','Sitios de empleadores'))+'</h3><p class="sub2">'+T('Point at or tap an area on the map.','Señale o toque una zona del mapa.')+'</p>'+
    '<dl class="kv">'+(M.layer==='work'?'<dt>'+T('Outdoor workers statewide','Trabajadores al aire libre en todo el estado')+'</dt><dd>1,648,194</dd><dt>'+T('Farming and forestry','Agricultura y silvicultura')+'</dt><dd>371,890</dd><dt>'+T('Construction','Construcción')+'</dt><dd>1,253,257</dd><dt>'+T('Mining, oil and gas','Minería, petróleo y gas')+'</dt><dd>23,047</dd>'
    :'<dt>'+T('Soil-disturbing employer sites','Sitios de empleadores que remueven la tierra')+'</dt><dd>'+num(WS.t1_s)+'</dd><dt>'+T('People working there','Personas que trabajan ahí')+'</dt><dd>'+num(WS.t1_e)+'</dd><dt>&nbsp;&nbsp;'+T('in high-match climate','en clima de alta similitud')+'</dt><dd>'+num(WS['t1_h'+M.period])+'</dd>')+'</dl>';return}
  M.psel=k;var d=PD[k],w=WP[k]?WP[k].t1:null,h='<h3 style="font-size:16.5px">'+esc(aName(k))+'</h3>';
  if(M.layer==='work'){
    h+='<div class="big">'+d.pct.toFixed(1)+'%<small>'+T('of working people who live here are in farming, construction, mining or oil and gas','de las personas que viven aquí y trabajan están en el campo, la construcción, la minería o el petróleo y gas')+'</small></div>';
    h+='<dl class="kv"><dt>'+T('Outdoor workers','Trabajadores al aire libre')+'</dt><dd>'+num(d.out)+'</dd><dt>'+T('All employed people','Todas las personas empleadas')+'</dt><dd>'+num(d.emp)+'</dd></dl>';
  } else {
    var hv=w?w['h'+M.period]:null,sh=(w&&w.e&&hv!==null&&hv!==undefined)?Math.round(100*hv/w.e)+'%':null;
    h+='<div class="big">'+nz(w?w.e:null)+'<small>'+T('people work at '+nz(w?w.s:null)+' soil-disturbing employer sites based here','personas trabajan en '+nz(w?w.s:null)+' sitios de empleadores con sede aquí que remueven la tierra')+'</small></div>';
    h+='<dl class="kv"><dt>'+T('At sites in high-match climate, ','En sitios con alta similitud climática, ')+span()+'</dt><dd>'+(sh===null?T('not shown','no se muestra'):num(hv)+' ('+sh+')')+'</dd>';
    h+='<dt>'+T('Climate rank where they work, ','Rango climático donde trabajan, ')+span()+'</dt><dd>'+(w&&w['c'+M.period]!==null?Math.round(100*w['c'+M.period])+T(' of 100',' de 100'):T('n/a','n/d'))+'</dd>';
    h+='<dt>'+T('Outdoor workers living here (survey)','Trabajadores al aire libre que viven aquí (encuesta)')+'</dt><dd>'+num(d.out)+'</dd></dl>';
  }
  if(M.hi&&w)h+=cls(w['b'+M.period])==='both'?'<span class="tag both">'+T('High on both: many soil-disturbing workers and a high climate match','Alto en ambos: muchos trabajadores que remueven la tierra y alta similitud climática')+'</span>':'';
  $('mPanel').innerHTML=h+links(null,k);$('mFind').value=k;
}
function setLayer(l){M.layer=l;paint()}
function mapInit(){
  buildHi();
  document.querySelectorAll('#counties .cty').forEach(function(el){var n=el.getAttribute('data-n');
    ['mouseenter','focus','click'].forEach(function(ev){el.addEventListener(ev,function(e){if(e.type==='mouseenter'&&Date.now()<(M.hold||0))return;showCounty(n)})})});
  document.querySelectorAll('#pumas .pum').forEach(function(el){var k=el.getAttribute('data-i');
    ['mouseenter','focus','click'].forEach(function(ev){el.addEventListener(ev,function(){showArea(k)})})});
  $('lyRate').onclick=function(){setLayer('rate')};$('lyModel').onclick=function(){setLayer('model')};
  $('lyWork').onclick=function(){setLayer('work')};$('lySites').onclick=function(){setLayer('sites')};
  $('perR').onclick=function(){M.period='R';paint()};$('perH').onclick=function(){M.period='H';paint()};
  $('hiBoth').onchange=function(){M.hi=this.checked;paint()};
  $('mFind').onchange=function(){var v=this.value;if(!v)return;if(isArea())showArea(v);else showCounty(v)};
  document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('#mPanel [data-yb],#mPanel [data-kc]'):null;if(!t)return;e.preventDefault();
    if(t.getAttribute('data-yb'))ybGo(t.getAttribute('data-yb'));
    else kcGo(t.getAttribute('data-kc'),{work:'work',sites:'sites',model:'clim',rate:'cases'}[M.layer])});
  paint();
}

/* ---------------- Year by year ---------------- */
var YBC={mod:'#6250d6',obs:'#eb6834',wx:'#2a78d6'};
var ybArea='California',ybYear=2023;
function ybR(v){return v===0?'0':fmtRate(v)}
function ybRho(r){return Math.abs(r)<0.005?'0.00':(r<0?'−':'+')+Math.abs(r).toFixed(2)}
function ybNm(a){return a==='California'?'California':cName(a)}
function ybNice(m){if(!(m>0))return 1;var p=Math.pow(10,Math.floor(Math.log(m)/Math.LN10)),f=m/p;
  return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p}
function ybTick(v){return v>=10000?Math.round(v/1000)+'k':v>=1000?num(v):(v%1?v.toFixed(1):String(v))}
var YBG={};
function ybDraw(){
  var host=$('ybChart');if(!host)return;
  var W=Math.max(240,Math.round(host.clientWidth||640)),a=YB.areas[ybArea],Y=YB.years,n=Y.length,sel=Y.indexOf(ybYear);
  var nar=W<520,L=nar?34:46,R=nar?6:12,top=24,tH=nar?32:22,pH=nar?66:78,gap=14,H=top+4*(tH+pH+gap)+10;
  var bw=(W-L-R)/n,X=function(i){return L+(i+.5)*bw},s=[],yb=top-4,ye=top+4*(tH+pH+gap)-gap+4;
  YBG={W:W,L:L,bw:bw,n:n};
  var P=[{k:'model',t:T('Climate score from the model (0 to 100)','Puntaje del clima según el modelo (0 a 100)'),g:'MODELED',gl:T('MODEL','MODELO'),c:YBC.mod,ty:'line',mx:100},
         {k:'rate',t:T('Reported cases per 100,000 people','Casos reportados por cada 100,000 habitantes'),g:'OBSERVED',gl:T('COUNTED','CONTEO'),c:YBC.obs,ty:'line'},
         {k:'cases',t:T('Number of reported cases','Número de casos reportados'),g:'OBSERVED',gl:T('COUNTED','CONTEO'),c:YBC.obs,ty:'bar'},
         {k:'rain_in',t:T('Winter rain, October to March (inches)','Lluvia de invierno, octubre a marzo (pulgadas)'),g:'WEATHER',gl:T('RAIN','LLUVIA'),c:YBC.wx,ty:'bar'}];
  s.push('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true" style="font-family:inherit">');
  YB.droughts.forEach(function(d){var x0=X(d[0]-Y[0])-bw/2,x1=X(d[1]-Y[0])+bw/2;
    s.push('<rect x="'+x0.toFixed(1)+'" y="'+yb+'" width="'+(x1-x0).toFixed(1)+'" height="'+(ye-yb)+'" fill="#f1ebdd"/>');
    s.push('<text x="'+((x0+x1)/2).toFixed(1)+'" y="'+(yb-6)+'" text-anchor="middle" font-size="11" font-weight="650" fill="#6e5c2e">'+T('Drought','Sequía')+'</text>')});
  if(sel>=0)s.push('<rect x="'+(X(sel)-bw/2).toFixed(1)+'" y="'+yb+'" width="'+bw.toFixed(1)+'" height="'+(ye-yb)+'" fill="#25408f" fill-opacity=".1"/>');
  P.forEach(function(p,j){
    var y0=top+j*(tH+pH+gap),py0=y0+tH,py1=py0+pH,v=a[p.k],mx=p.mx||ybNice(Math.max.apply(null,v.concat([p.k==='rain_in'?a.rain_avg_in:0]))*1.04);
    var sy=function(x){return py1-(x/mx)*pH},zero=(p.k==='rate'||p.k==='cases')&&Math.max.apply(null,v)===0;
    s.push('<text x="'+L+'" y="'+(y0+13)+'" font-size="'+(nar?12:13)+'" font-weight="700" fill="#1a1a1a">'+p.t+'</text>');
    s.push('<text x="'+(nar?L:W-R)+'" y="'+(nar?y0+27:y0+13)+'" font-size="10.5" font-weight="750" letter-spacing=".06em" text-anchor="'+(nar?'start':'end')+'" fill="'+(YBT[p.g]||p.c)+'">'+p.gl+'</text>');
    if(zero)s.push('<text x="'+((L+W-R)/2).toFixed(1)+'" y="'+(py1-pH/2+4).toFixed(1)+'" text-anchor="middle" font-size="12.5" fill="#5a5a5a">'+T('No cases reported in any year','No se reportaron casos en ningún año')+'</text>');
    (zero?[0]:[0,mx/2,mx]).forEach(function(t){var yy=sy(t);
      s.push('<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'" stroke="'+(t?'#e4e2dc':'#9a9992')+'" stroke-width="1"/>');
      s.push('<text x="'+(L-6)+'" y="'+(yy+3.5).toFixed(1)+'" font-size="10.5" text-anchor="end" fill="#5a5a5a">'+ybTick(t)+'</text>')});
    if(p.ty==='bar'){var w=Math.max(2,bw*.64);
      v.forEach(function(x,i){var h=Math.max(0,py1-sy(x));
        s.push('<rect x="'+(X(i)-w/2).toFixed(1)+'" y="'+(py1-h).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" fill="'+p.c+'"'+(i===sel?' stroke="#1a1a1a" stroke-width="1.6"':'')+'/>')});
      if(p.k==='rain_in'){var ay=sy(a.rain_avg_in).toFixed(1);
        s.push('<line x1="'+L+'" x2="'+(W-R)+'" y1="'+ay+'" y2="'+ay+'" stroke="#1a1a1a" stroke-width="1.3" stroke-dasharray="4 3"/>')}
    } else {
      var d='';v.forEach(function(x,i){d+=(i?'L':'M')+X(i).toFixed(1)+' '+sy(x).toFixed(1)});
      s.push('<path d="'+d+'" fill="none" stroke="'+p.c+'" stroke-width="2.2" stroke-linejoin="round"/>');
      v.forEach(function(x,i){var hol=p.k==='rate'&&a.cases[i]>0&&a.cases[i]<20,on=i===sel,r=on?5:(nar?2.6:3.3);
        s.push('<circle cx="'+X(i).toFixed(1)+'" cy="'+sy(x).toFixed(1)+'" r="'+r+'" fill="'+(hol?'#fff':p.c)+'" stroke="'+(on?'#1a1a1a':p.c)+'" stroke-width="'+(on?1.7:1.5)+'"/>')});
    }
  });
  var step=Math.ceil(34/bw);
  Y.forEach(function(y,i){if(i%step&&i!==sel)return;if(i!==sel&&sel>=0&&Math.abs(i-sel)<step&&i%step)return;
    var on=i===sel;if(!on&&sel>=0&&Math.abs(i-sel)*bw<30)return;
    s.push('<text x="'+X(i).toFixed(1)+'" y="'+(H-4)+'" font-size="'+(on?11.5:10.5)+'" text-anchor="middle" fill="'+(on?'#1a1a1a':'#5a5a5a')+'" font-weight="'+(on?750:400)+'">'+y+'</text>')});
  s.push('</svg>');
  host.innerHTML=s.join('');
  host.setAttribute('aria-label',T(ybNm(ybArea)+', 2001 to 2023, four charts on one timeline: the climate score, reported cases per 100,000 people, the number of reported cases, and winter rain. The year menu and the table view give exact values.',ybNm(ybArea)+', 2001 a 2023, cuatro gráficas en la misma línea de tiempo: el puntaje del clima, los casos reportados por cada 100,000 habitantes, el número de casos reportados y la lluvia de invierno. El menú de años y la tabla dan los valores exactos.'));
}
function ybIdx(e){var sv=$('ybChart').querySelector('svg');if(!sv)return -1;var r=sv.getBoundingClientRect();
  var x=(e.clientX-r.left)*(YBG.W/r.width),i=Math.floor((x-YBG.L)/YBG.bw);return Math.max(0,Math.min(YBG.n-1,i))}
function ybRow(icon,k,v,sub){return '<div class="ybv">'+icon+'<span class="k">'+k+'</span><b>'+v+'</b><span class="s">'+sub+'</span></div>'}
function ybIcon(c,bar){return bar?'<svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true"><rect x="2" y="3" width="5" height="9" fill="'+c+'"/><rect x="10" y="0" width="5" height="12" fill="'+c+'"/></svg>'
  :'<svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true"><line x1="1" y1="6" x2="19" y2="6" stroke="'+c+'" stroke-width="2.2"/><circle cx="10" cy="6" r="3.4" fill="'+c+'"/></svg>'}
function ybReadout(){
  var a=YB.areas[ybArea],i=YB.years.indexOf(ybYear),y=ybYear;
  var dr=YB.droughts.some(function(d){return y>=d[0]&&y<=d[1]});
  var h='<h3>'+ybNm(ybArea)+', '+y+'</h3><div class="ybtag'+(dr?'':' ghost')+'">'+T('Drought year','Año de sequía')+'</div>';
  h+='<div class="ybvs">';
  h+=ybRow(ybIcon(YBC.mod),T('Climate score (0 to 100)','Puntaje del clima (0 a 100)'),a.model[i],T('From the model. How this year’s climate ranks against every county and year since 2001. Not a count of cases.','Del modelo. Cómo se compara el clima de este año con cada condado y año desde 2001. No es un conteo de casos.'));
  h+=ybRow(ybIcon(YBC.obs),T('Reported cases per 100,000 people','Casos reportados por cada 100,000 habitantes'),ybR(a.rate[i]),T('Counted.','Conteo.')+(a.cases[i]>0&&a.cases[i]<20?T(' Fewer than 20 cases, so the rate jumps around a lot.',' Menos de 20 casos, así que la tasa cambia mucho.'):''));
  h+=ybRow(ybIcon(YBC.obs,1),T('Number of reported cases','Número de casos reportados'),num(a.cases[i]),T('Counted. '+num(a.pop[i])+' residents.','Conteo. '+num(a.pop[i])+' habitantes.'));
  h+=ybRow(ybIcon(YBC.wx,1),T('Winter rain, Oct '+(y-1)+' to Mar '+y,'Lluvia de invierno, oct. '+(y-1)+' a mar. '+y),a.rain_in[i].toFixed(1)+T(' in',' pulg.'),T('Rain. '+a.rain_pct[i]+'% of the 2001 to 2023 average here.','Lluvia. '+a.rain_pct[i]+'% del promedio de 2001 a 2023 en este lugar.'));
  $('ybRead').innerHTML=h+'</div>';
}
function ybTimes(n,of){return n===1?T('about once in '+of,'alrededor de una vez de cada '+of):T('about '+NW(n)+' times in '+of,'unas '+NW(n,true)+' veces de cada '+of)}
function ybChance(p){if(p<0.001)return T('less than once in 1,000 tries','menos de una vez en 1,000 intentos');
  if(p<0.0095)return ybTimes(Math.round(p*1000),'1,000');
  if(p<0.095)return ybTimes(Math.max(1,Math.round(p*100)),'100');
  return ybTimes(Math.round(p*10),'10')}
function ybTable(){
  var a=YB.areas[ybArea],h='<table><caption class="sr">'+T(ybNm(ybArea)+' year by year',ybNm(ybArea)+' año por año')+'</caption><tr><th>'+T('Year','Año')+'</th><th class="n">'+T('Climate score (0 to 100)','Puntaje del clima (0 a 100)')+'</th><th class="n">'+T('Cases per 100,000 people','Casos por cada 100,000 habitantes')+'</th><th class="n">'+T('Number of cases','Número de casos')+'</th><th class="n">'+T('Winter rain (inches)','Lluvia de invierno (pulgadas)')+'</th><th class="n">'+T('Percent of average','Porcentaje del promedio')+'</th><th>'+T('Drought','Sequía')+'</th></tr>';
  YB.years.forEach(function(y,i){var dr=YB.droughts.some(function(d){return y>=d[0]&&y<=d[1]});
    h+='<tr'+(y===ybYear?' class="on"':'')+'><td>'+y+'</td><td class="n">'+a.model[i]+'</td><td class="n">'+ybR(a.rate[i])+(a.cases[i]>0&&a.cases[i]<20?'*':'')+'</td><td class="n">'+num(a.cases[i])+'</td><td class="n">'+a.rain_in[i].toFixed(1)+'</td><td class="n">'+a.rain_pct[i]+'%</td><td>'+(dr?T('yes','sí'):'')+'</td></tr>'});
  $('ybTable').innerHTML=h+'</table><p class="hint">'+T('* Fewer than 20 cases.','* Menos de 20 casos.')+'</p>';
}
function ybOptions(){var sa=$('ybArea'),names=Object.keys(YB.areas).filter(function(k){return k!=='California'}).sort();
  sa.innerHTML='<option value="California">'+T('California (statewide)','California (todo el estado)')+'</option>'+names.map(function(k){return '<option value="'+k+'">'+cName(k)+'</option>'}).join('');sa.value=ybArea}
function ybSync(full){$('ybYear').value=String(ybYear);$('ybArea').value=ybArea;ybDraw();ybReadout();if(full){ybFind()}ybTable()}
/* open the page that holds this section (js/pages.js), or just scroll to it */
function vfGo(id){if(window.VFGo)VFGo(id);else $(id).scrollIntoView({behavior:'smooth',block:'start'})}
function ybGo(n){if(!YB.areas[n])return;ybArea=n;ybSync(1);vfGo('years')}
function ybInit(){
  var sa=$('ybArea');if(!sa)return;ybOptions();
  $('ybYear').innerHTML=YB.years.map(function(y){return '<option>'+y+'</option>'}).join('');
  sa.onchange=function(){ybArea=sa.value;ybSync(1)};
  $('ybYear').onchange=function(){ybYear=+$('ybYear').value;ybSync()};
  var c=$('ybChart');
  c.addEventListener('mousemove',function(e){var i=ybIdx(e);if(i>=0&&YB.years[i]!==ybYear){ybYear=YB.years[i];ybSync()}});
  c.addEventListener('click',function(e){var i=ybIdx(e);if(i>=0){ybYear=YB.years[i];ybSync()}});
  var t=null;window.addEventListener('resize',function(){clearTimeout(t);t=setTimeout(ybDraw,120)});
  ybSync(1);
}

/* What the record shows for a place, in plain words first. The statistics sit under "Show the numbers". */
function ybFind(){
  var a=YB.areas[ybArea],nm=ybNm(ybArea),l=a.lag,ok=a.median_cases>=20,mn=Math.min.apply(null,a.model),mx=Math.max.apply(null,a.model);
  var h='<h3>'+T('What the record shows for '+nm,'Lo que muestran los datos de '+nm)+'</h3>';
  if(Math.max.apply(null,a.cases)===0){$('ybFind').innerHTML=h+'<ul class="finds"><li><b>'+T('Rain and cases.','Lluvia y casos.')+'</b> '+T('No cases were reported here in any year from 2001 to 2023, so there is nothing to compare with the weather.','No se reportaron casos aquí en ningún año de 2001 a 2023, así que no hay nada que comparar con el clima.')+'</li><li><b>'+T('Climate score.','Puntaje del clima.')+'</b> '+T('It stayed between '+mn+' and '+mx+' out of 100.','Se mantuvo entre '+mn+' y '+mx+' de 100.')+'</li></ul><p class="reading"><b>'+T('Bottom line.','En resumen.')+'</b> '+T('No cases to judge.','No hay casos para evaluar.')+'</p>';return}
  var s=l.same_winter,x=l.same_winter_excl_reporting,sp=!!(s&&s.p<.05&&s.rho>0),xp=!!(x&&x.p<.05&&x.rho>0),b1,nums=[];
  if(s)nums.push(T('Rain in the winter just before vs. the change in cases: ','Lluvia del invierno anterior frente al cambio en los casos: ')+ybRho(s.rho)+T(' (chance alone would give this '+ybChance(s.p)+')',' (el puro azar daría esto '+ybChance(s.p)+')'));
  if(x)nums.push(T('The same without 2010, 2011 and 2019: ','Lo mismo sin 2010, 2011 y 2019: ')+ybRho(x.rho));
  if(!ok){var mc=Math.round(a.median_cases),few=mc<1?T('fewer than one','menos de uno'):mc===1?T('about one','alrededor de uno'):T('about ','unos ')+NW(mc);
    b1=T('Too few cases here ('+few+' a year) to tell whether rain makes a difference. The statewide view says more.','Hay muy pocos casos aquí ('+few+' al año) para saber si la lluvia influye. La vista de todo el estado dice más.')}
  else{
    b1=sp?T('Cases usually went up after a wetter winter. That is unlikely to be chance.','Los casos casi siempre subieron después de un invierno más lluvioso. Es poco probable que sea por azar.')
      :(s&&s.p<.05)?T('Cases usually went down after a wetter winter, the opposite of what studies found.','Los casos casi siempre bajaron después de un invierno más lluvioso, lo contrario de lo que encontraron los estudios.')
      :T('There is no clear link between winter rain and the ups and downs in cases.','No hay una relación clara entre la lluvia de invierno y las subidas y bajadas de casos.');
    if(x)b1+=(sp===xp)?(sp?T(' It still holds without the years when reporting rules changed.',' Se mantiene aun sin los años en que cambiaron las reglas de reporte.'):'')
      :(sp?T(' But it fades when we leave out the years when reporting rules changed (2010, 2011 and 2019).',' Pero se debilita cuando quitamos los años en que cambiaron las reglas de reporte (2010, 2011 y 2019).'):T(' It shows up only when we leave out the years when reporting rules changed, so the picture is mixed.',' Solo aparece cuando quitamos los años en que cambiaron las reglas de reporte, así que el panorama es mixto.'));
    [['one_winter_before',T('one winter earlier','un invierno antes')],['two_winters_before',T('two winters earlier','dos inviernos antes')]].forEach(function(q){var v=l[q[0]];if(v&&v.p<.05){
      b1+=T(' Rain '+q[1]+' also went with a '+(v.rho>0?'rise':'fall')+'.',' La lluvia de '+q[1]+' también coincidió con una '+(v.rho>0?'subida':'bajada')+'.');
      nums.push(T('Rain '+q[1]+': ','Lluvia de '+q[1]+': ')+ybRho(v.rho))}});}
  var d=a.periods,up=d[0].rate_after>d[0].rate_during&&d[1].rate_after>d[1].rate_during;
  var b2=T('Cases per 100,000 people a year: '+ybR(d[0].rate_during)+' during the 2007 to 2009 drought, then '+ybR(d[0].rate_after)+' in 2010 and 2011. '+ybR(d[1].rate_during)+' during 2012 to 2016, then '+ybR(d[1].rate_after)+' in 2017 and 2018.',
    'Casos por cada 100,000 habitantes al año: '+ybR(d[0].rate_during)+' durante la sequía de 2007 a 2009 y luego '+ybR(d[0].rate_after)+' en 2010 y 2011. '+ybR(d[1].rate_during)+' durante 2012 a 2016 y luego '+ybR(d[1].rate_after)+' en 2017 y 2018.')+
    (!ok?T(' With so few cases, these averages jump around.',' Con tan pocos casos, estos promedios cambian mucho.'):up?T(' Cases rose after both droughts, as studies predict, though 2010 also brought new reporting rules that added cases on paper.',' Los casos subieron después de las dos sequías, como predicen los estudios, aunque en 2010 también llegaron nuevas reglas de reporte que sumaron casos en papel.'):T(' Cases did not rise after both droughts.',' Los casos no subieron después de las dos sequías.'));
  var m=a.model_vs_rate.changes,tracks=!!(m&&m.p<.05&&m.rho>0);
  if(m)nums.push(T('Yearly change in the climate score vs. the change in cases: ','Cambio anual del puntaje del clima frente al cambio en los casos: ')+ybRho(m.rho));
  var b3=T('The climate score here stayed between '+mn+' and '+mx+' out of 100. ','El puntaje del clima aquí se mantuvo entre '+mn+' y '+mx+' de 100. ')+(tracks
    ?T('Its small changes from year to year went along with the ups and downs in cases.','Sus pequeños cambios de un año a otro coincidieron con las subidas y bajadas de casos.')
    :T('It changes a little each year, but those changes did not match the ups and downs in cases. That is expected: the score is built to show which places are riskier, not which years will be worse. A flood map works the same way. It shows which neighborhoods flood, not which year the big storm comes.','Cambia un poco cada año, pero esos cambios no coincidieron con las subidas y bajadas de casos. Eso es lo esperado: el puntaje sirve para mostrar qué lugares tienen más riesgo, no qué años serán peores. Un mapa de inundaciones funciona igual: muestra qué colonias se inundan, no en qué año llega la tormenta grande.'));
  var r=!ok?T('Too few cases here to judge.','Hay muy pocos casos aquí para evaluar.'):(sp&&xp)?T('This fits what studies found, more cases after a wet winter, though two droughts are not enough to be sure.','Esto coincide con lo que encontraron los estudios, más casos después de un invierno lluvioso, aunque dos sequías no bastan para estar seguros.'):(sp||xp)?T('There may be a link with rain, but it depends on which years are counted.','Puede haber una relación con la lluvia, pero depende de qué años se cuenten.'):T('No clear pattern here.','No hay un patrón claro aquí.');
  h+='<ul class="finds"><li><b>'+T('Rain and cases.','Lluvia y casos.')+'</b> '+b1+'</li><li><b>'+T('Droughts.','Sequías.')+'</b> '+b2+'</li><li><b>'+T('Climate score.','Puntaje del clima.')+'</b> '+b3+'</li></ul>';
  h+='<p class="reading"><b>'+T('Bottom line.','En resumen.')+'</b> '+r+' '+T('We don’t use this to predict future years.','No usamos esto para predecir años futuros.')+'</p>';
  if(nums.length)h+='<details class="nums"><summary>'+T('Show the numbers','Ver los números')+'</summary><ul>'+nums.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul><p class="hint">'+T('Scores are rank agreement, from −1 to +1. Near 0 means no link.','Los puntajes son concordancia de rangos, de −1 a +1. Cerca de 0 significa que no hay relación.')+'</p></details>';
  $('ybFind').innerHTML=h;
}

/* ---------------- Kern close-up ---------------- */
var KC={ids:['192','26','45','213','114','267'],layer:'work',sel:'192',
  shortEN:{'192':'West (Delano, Wasco, Shafter)','26':'East (Ridgecrest, Arvin, Tehachapi, California City)','45':'Bakersfield northeast','213':'Bakersfield northwest and Rosedale','114':'Bakersfield southeast','267':'Bakersfield southwest'},
  shortES:{'192':'Oeste (Delano, Wasco, Shafter)','26':'Este (Ridgecrest, Arvin, Tehachapi, California City)','45':'Bakersfield noreste','213':'Bakersfield noroeste y Rosedale','114':'Bakersfield sureste','267':'Bakersfield suroeste'},
  labEN:{'192':'West','26':'East','45':'NE','213':'NW','114':'SE','267':'SW'},
  labES:{'192':'Oeste','26':'Este','45':'NE','213':'NO','114':'SE','267':'SO'},
  lab:{'192':1,'26':1,'45':1,'213':1,'114':1,'267':1}};
function kShort(k){return T(KC.shortEN[k],KC.shortES[k])}
function kLab(k){return T(KC.labEN[k],KC.labES[k])}
var NAICS_ES={'113':'Silvicultura y tala','541':'Servicios profesionales, científicos y técnicos','212':'Minería (excepto petróleo y gas)','562':'Manejo de residuos y servicios de remediación','211':'Extracción de petróleo y gas','561':'Servicios administrativos y de apoyo','112':'Producción animal y acuicultura','237':'Construcción de obras de ingeniería civil','115':'Actividades de apoyo a la agricultura y la silvicultura','213':'Actividades de apoyo a la minería','236':'Construcción de edificios','111':'Producción agrícola','238':'Contratistas de oficios especializados','327':'Fabricación de productos minerales no metálicos','423':'Comercio al por mayor de bienes duraderos','713':'Industrias de entretenimiento, juegos de azar y recreación','221':'Servicios públicos','484':'Transporte de carga por camión'};
function kcN(v){return (v===null||v===undefined)?T('n/a','n/d'):num(v)}
function kcFill(k){var d=PD[k],w=WP[k];
  if(KC.layer==='work'){for(var i=0;i<KWORK.length;i++)if(d.pct<KWORK[i][0])return KWORK[i][1]}
  if(KC.layer==='sites')return w?sitesColor(w.t1.e):SBASE;
  return 'transparent'}
function kcPaint(){
  var L=KC.layer,B={work:'Work',sites:'Sites',clim:'Clim',cases:'Cases'};$('kcR').style.display=L==='clim'?'':'none';
  $('kcCounty').setAttribute('fill',L==='cases'?rateColor(CD.Kern.rateR):'#efece6');
  KC.ids.forEach(function(k){$('kcp_'+k).setAttribute('fill',kcFill(k))});
  Object.keys(B).forEach(function(x){$('kc'+B[x]).setAttribute('aria-pressed',L===x?'true':'false')});
  var lg={work:LEG('work'),sites:LEG('sites'),clim:LEG('model'),cases:[[rateColor(CD.Kern.rateR),T('Kern County as a whole','Todo el condado de Kern')]]}[L];
  var t={work:T('Share of working residents in outdoor industries, by area (survey)','Porcentaje de residentes que trabajan en industrias al aire libre, por zona (encuesta)'),sites:T('People employed at soil-disturbing sites, by area (directory)','Personas empleadas en sitios que remueven la tierra, por zona (directorio)'),clim:T('Climate match, 2019 to 2023','Similitud climática, 2019 a 2023'),cases:T('Reported illness','Casos reportados')}[L];
  $('kcLegend').className='legend';
  $('kcLegend').innerHTML='<span class="lt">'+t+'</span>'+lg.map(function(p){return '<span><i style="background:'+p[0]+'"></i>'+p[1]+'</span>'}).join('');
  $('kcHint').textContent={work:T('Where outdoor workers live, from a sample survey. Not where they work, and not illness.','Dónde viven los trabajadores al aire libre, según una encuesta por muestreo. No es dónde trabajan ni la enfermedad.'),
    sites:T('Where employers in soil-disturbing industries are based, from a business directory. Crews often work elsewhere, and farm labor is undercounted.','Dónde tienen su sede los empleadores de industrias que remueven la tierra, según un directorio de negocios. Las cuadrillas muchas veces trabajan en otro lugar, y el trabajo agrícola está subcontado.'),
    clim:T('How much the climate is like places where people already get sick. Not a soil test and not a count of anything.','Qué tanto se parece el clima al de los lugares donde la gente ya se enferma. No es una prueba de suelo ni un conteo.'),
    cases:T('California publishes Valley Fever counts by county only, so the six areas can’t be told apart on this layer.','California publica los casos de fiebre del valle solo por condado, así que en esta capa no se pueden distinguir las seis zonas.')}[L];
  kcShow(KC.sel);
}
function kcSetLayer(l){KC.layer=l;kcPaint()}
function kcGo(k,l){if(l)KC.layer=l;kcPaint();if(k)kcShow(k);vfGo('kernclose')}
function kcText(){
  KC.ids.forEach(function(k,j){var p=$('kcp_'+k);if(p)p.setAttribute('aria-label',kShort(k));var b=$('kcb_'+k);if(b)b.textContent=kShort(k);
    var t=$('kcLabels')&&$('kcLabels').children[j];if(t)t.textContent=kLab(k)})}
function kcBuild(){
  var svg=$('kcmap'),bb=CD.Kern.bb,p=3;if(!svg)return;
  svg.setAttribute('viewBox',(bb[0]-p).toFixed(1)+' '+(bb[1]-p).toFixed(1)+' '+(bb[2]-bb[0]+2*p).toFixed(1)+' '+(bb[3]-bb[1]+2*p).toFixed(1));
  var kd=$('c_Kern').getAttribute('d'),h='<defs><clipPath id="kcClip"><path d="'+kd+'"/></clipPath></defs>';
  h+='<path id="kcCounty" d="'+kd+'" fill="#efece6"/>';
  h+='<image id="kcR" href="'+RAST.R+'" x="0" y="0" width="'+VW+'" height="'+VH+'" preserveAspectRatio="none" clip-path="url(#kcClip)" style="display:none"/>';
  KC.ids.forEach(function(k){h+='<path class="kcp" id="kcp_'+k+'" data-k="'+k+'" d="'+$('p_'+k).getAttribute('d')+'" tabindex="0" role="button" aria-label="'+kShort(k)+'"/>'});
  h+='<path d="'+kd+'" fill="none" stroke="#3d3d3d" stroke-width="1.3px" vector-effect="non-scaling-stroke" pointer-events="none"/><g id="kcLabels" pointer-events="none"></g>';
  svg.innerHTML=h;
  var g=$('kcLabels'),fs=((bb[2]-bb[0])/38).toFixed(2),fsS=((bb[2]-bb[0])/56).toFixed(2),lb='';
  KC.ids.forEach(function(k){var b=$('kcp_'+k).getBBox(),big=k==='192'||k==='26';
    lb+='<text class="lbl" x="'+(b.x+b.width/2).toFixed(1)+'" y="'+(b.y+b.height/2+(big?1:.8)).toFixed(1)+'" text-anchor="middle" font-size="'+(big?fs:fsS)+'">'+kLab(k)+'</text>'});
  g.innerHTML=lb;kcLabels();
  var tk=null;window.addEventListener('resize',function(){clearTimeout(tk);tk=setTimeout(kcLabels,120)});
  KC.ids.forEach(function(k){var e=$('kcp_'+k);['mouseenter','focus','click'].forEach(function(ev){e.addEventListener(ev,function(){kcShow(k)})})});
  $('kcBtns').innerHTML=KC.ids.map(function(k){return '<button id="kcb_'+k+'" aria-pressed="false" data-k="'+k+'">'+kShort(k)+'</button>'}).join('');
  KC.ids.forEach(function(k){$('kcb_'+k).onclick=function(){kcShow(k)}});
  $('kcWork').onclick=function(){kcSetLayer('work')};$('kcSites').onclick=function(){kcSetLayer('sites')};
  $('kcClim').onclick=function(){kcSetLayer('clim')};$('kcCases').onclick=function(){kcSetLayer('cases')};
}
/* label size in screen pixels, whatever the map's width; small areas lose their label when too narrow */
function kcLabels(){var svg=$('kcmap'),vb=svg.viewBox.baseVal;if(!vb||!vb.width||!svg.clientWidth)return;var sc=svg.clientWidth/vb.width;
  KC.ids.forEach(function(k,j){var t=$('kcLabels').children[j],big=k==='192'||k==='26',b=$('kcp_'+k).getBBox();
    t.setAttribute('font-size',((big?13:10.5)/sc).toFixed(2));t.style.strokeWidth=(3/sc).toFixed(2)+'px';
    t.style.display=(!big&&b.width*sc<30)?'none':''})}
function kcLocCard(){
  var m=KA.conf3,t=KA.t12,cols=['#0f5652','#52a29b','#d0602c'];
  var parts=[['high',T('placed with high confidence','ubicados con confianza alta')],['medium',T('medium','media')],['low_or_unresolved',T('low or unresolved','baja o sin resolver')]];
  var h='<h4>'+T('How well each site could be placed','Qué tan bien se pudo ubicar cada sitio')+'</h4><p class="sub2">'+T('The '+num(t)+' soil-disturbing and other outdoor employer sites in Kern, by match confidence','Los '+num(t)+' sitios de empleadores en Kern que remueven la tierra o trabajan al aire libre, según la confianza de ubicación')+'</p><div class="stackbar" role="img" aria-label="'+parts.map(function(p){return num(m[p[0]])+' '+p[1]}).join(', ')+'">';
  parts.forEach(function(p,i){var v=m[p[0]];if(v)h+='<span style="width:'+(100*v/t).toFixed(2)+'%;background:'+cols[i]+'" title="'+v+' '+p[1]+'"></span>'});
  h+='</div><div class="keyrow" style="flex-wrap:wrap;gap:6px 14px">'+parts.map(function(p,i){return '<span><i style="background:'+cols[i]+'"></i>'+p[1]+' <b>'+num(m[p[0]])+'</b></span>'}).join('')+'</div><ul>';
  h+='<li>'+T('<b>'+num(KA.shared_all)+'</b> Kern sites, '+num(KA.shared_t12)+' of them in these industries, are at an address shared by five or more businesses, often an accountant or registered agent rather than a work site.','<b>'+num(KA.shared_all)+'</b> sitios de Kern, '+num(KA.shared_t12)+' de ellos en estas industrias, están en una dirección que comparten cinco o más negocios, muchas veces un contador o un agente registrado y no un lugar de trabajo.')+'</li>';
  h+='<li>'+T('<b>'+num(KA.label_outside)+'</b> sites listed under Kern in the directory are located outside it, most of them near Delano on the Tulare County side. Like every site on this page, they are counted where they sit.','<b>'+num(KA.label_outside)+'</b> sitios que el directorio pone en Kern están fuera del condado, la mayoría cerca de Delano, del lado del condado de Tulare. Como todos los sitios de esta página, se cuentan donde están.')+'</li>';
  h+='<li>'+T('<b>'+num(KA.zip_moved_all)+'</b> Kern sites had a directory coordinate in the wrong county and were moved to the center of their ZIP code, so their area may be wrong.','<b>'+num(KA.zip_moved_all)+'</b> sitios de Kern tenían una coordenada del directorio en el condado equivocado y se movieron al centro de su código postal, así que su zona puede estar mal.')+'</li></ul>';
  $('kcLoc').innerHTML=h;
}
function kcInit(){if(!$('kcmap'))return;kcBuild();kcLocCard();kcIndCounty();kcPaint()}
function kcShow(k){
  if(!PD[k])return;KC.sel=k;var d=PD[k],W=WP[k]||null,w=W?W.t1:null,w2=W?W.t12:null,L=KC.layer;
  KC.ids.forEach(function(j){$('kcp_'+j).classList.toggle('sel',j===k);var b=$('kcb_'+j);if(b)b.setAttribute('aria-pressed',j===k?'true':'false')});
  var cr=(w&&w.cR!==null&&w.cR!==undefined)?Math.round(100*w.cR):null,big,sm;
  if(L==='work'){big=d.pct.toFixed(1)+'%';sm=T('of working people who live here are in farming, construction, mining or oil and gas (survey)','de las personas que viven aquí y trabajan están en el campo, la construcción, la minería o el petróleo y gas (encuesta)')}
  else if(L==='sites'){big=kcN(w&&w.e);sm=T('people employed at '+kcN(w&&w.s)+' soil-disturbing employer sites based here (directory)','personas empleadas en '+kcN(w&&w.s)+' sitios de empleadores con sede aquí que remueven la tierra (directorio)')}
  else if(L==='clim'){big=(cr===null?T('n/a','n/d'):cr)+'<span style="font-size:19px;font-weight:700">'+T(' of 100',' de 100')+'</span>';sm=T('climate rank where this area’s soil-disturbing sites sit, 2019 to 2023','rango climático donde están los sitios que remueven la tierra en esta zona, 2019 a 2023')}
  else{big=fmtRate(CD.Kern.rateR);sm=T('reported cases a year for every 100,000 people in Kern County as a whole, 2019 to 2023. Not published for smaller areas.','casos reportados al año por cada 100,000 habitantes en todo el condado de Kern, 2019 a 2023. No se publican para zonas más pequeñas.')}
  var h='<h3 style="margin:0;font-size:16.5px">'+kShort(k)+'</h3><div style="font-size:13px;color:var(--muted)">'+esc(aName(k))+'</div>';
  h+='<div class="big" style="margin-top:10px">'+big+'<small>'+sm+'</small></div><dl class="kv">';
  h+='<dt>'+T('Outdoor workers living here (survey)','Trabajadores al aire libre que viven aquí (encuesta)')+'</dt><dd>'+kcN(d.out)+'</dd>';
  h+='<dt>'+T('People at soil-disturbing sites','Personas en sitios que remueven la tierra')+'</dt><dd>'+kcN(w&&w.e)+'<small>'+kcN(w&&w.s)+T(' sites',' sitios')+'</small></dd>';
  h+='<dt>'+T('Adding other outdoor work','Sumando otro trabajo al aire libre')+'</dt><dd>'+kcN(w2&&w2.e)+'<small>'+kcN(w2&&w2.s)+T(' sites',' sitios')+'</small></dd>';
  h+='<dt>'+T('Climate rank at these sites','Rango climático en estos sitios')+'</dt><dd>'+(cr===null?T('n/a','n/d'):cr+T(' of 100',' de 100'))+'</dd>';
  h+='<dt>'+T('Reported cases a year per 100,000 people, whole county','Casos reportados al año por cada 100,000 habitantes, todo el condado')+'</dt><dd>'+fmtRate(CD.Kern.rateR)+'</dd></dl>';
  h+='<p class="hint">'+T('Cases are for 2019 to 2023 and are published for the county as a whole, not for these six areas.','Los casos son de 2019 a 2023 y se publican para el condado completo, no para estas seis zonas.')+'</p>';
  h+='<p class="plink"><a href="#years" data-kyb="Kern">'+T('Kern year by year','Kern año por año')+'</a></p>';
  $('kcPanel').innerHTML=h;
  var rows=[[T('Farming and forestry','Agricultura y silvicultura'),d.ag],[T('Construction','Construcción'),d.con],[T('Mining, oil and gas','Minería, petróleo y gas'),d.min]],mx=Math.max(d.ag,d.con,d.min)||1;
  $('kcIndS').textContent=kShort(k)+'. '+T('People who live here and work in each industry, from the American Community Survey, 2018 to 2022. Counted where they live, not where they work.','Personas que viven aquí y trabajan en cada industria, según la Encuesta sobre la Comunidad Estadounidense, 2018 a 2022. Contadas donde viven, no donde trabajan.');
  $('kcInd').innerHTML=rows.map(function(r){return '<div class="nm">'+r[0]+'</div><div class="bar"><i style="width:'+(100*r[1]/mx).toFixed(1)+'%;background:#1c5cab"></i></div><div class="v"><b>'+num(r[1])+'</b></div>'}).join('');
}
/* county industries, with the group named when a code appears in both */
function kcIndCounty(){
  var rows=KA.d3.slice().sort(function(a,b){return b.people-a.people}),mx=rows.length?rows[0].people:1,seen={};
  rows.forEach(function(r){seen[r.code]=(seen[r.code]||0)+1});
  $('kcIndC').innerHTML=rows.map(function(r){var g=seen[r.code]>1?' <span style="color:var(--muted)">('+(r.tier===1?T('soil-disturbing','remueven la tierra'):T('other outdoor','otro trabajo al aire libre'))+')</span>':'';
    return '<div class="nm">'+r.code+' '+T(r.title,NAICS_ES[r.code]||r.title)+g+'</div><div class="bar"><i style="width:'+(100*r.people/mx).toFixed(1)+'%;background:'+(r.tier===1?'#2a807a':'#7fbdb7')+'"></i></div><div class="v"><b>'+num(r.people)+'</b> '+T('at','en')+' '+num(r.sites)+T(' sites',' sitios')+'</div>'}).join('');
}
/* home page: the five largest soil-disturbing industries in Kern County */
function homeInd(){var h=$('homeInd');if(!h)return;
  var rows=KA.d3.filter(function(r){return r.tier===1}).sort(function(a,b){return b.people-a.people}).slice(0,5),mx=rows.length?rows[0].people:1;
  h.innerHTML=rows.map(function(r){return '<div class="nm">'+T(r.title,NAICS_ES[r.code]||r.title)+'</div><div class="bar"><i style="width:'+(100*r.people/mx).toFixed(1)+'%;background:#2a807a"></i></div><div class="v"><b>'+num(r.people)+'</b></div>'}).join('')}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('#kcPanel [data-kyb]'):null;if(!t)return;e.preventDefault();ybGo(t.getAttribute('data-kyb'))});
function tabsInit(){var t=['tab1','tab2','tab3'];
  function pick(i,focus){t.forEach(function(j,k){var b=$(j);b.setAttribute('aria-selected',k===i?'true':'false');b.tabIndex=k===i?0:-1;$('pane'+(k+1)).hidden=k!==i});if(focus)$(t[i]).focus()}
  t.forEach(function(id,i){var b=$(id);$('pane'+(i+1)).setAttribute('aria-labelledby',id);b.onclick=function(){pick(i)};
    b.onkeydown=function(e){var n=e.key==='ArrowRight'?(i+1)%3:e.key==='ArrowLeft'?(i+2)%3:e.key==='Home'?0:e.key==='End'?2:-1;if(n>=0){e.preventDefault();pick(n,true)}}});
  pick(0)}
function navInit(){var as=document.querySelectorAll('.nav a');if(!('IntersectionObserver' in window)||document.querySelector('.nav[data-pages]'))return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){as.forEach(function(a){var on=a.getAttribute('href')==='#'+e.target.id;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}})},{rootMargin:'-45% 0px -50% 0px'});
  ['lookup','symptoms','how','protect','map','years','kernclose','who','checked','tech'].forEach(function(id){var el=$(id);if(el)io.observe(el)})}

/* redraw everything built by script when the language changes */
document.addEventListener('vf:lang',function(){
  M.fk=null;paint();
  if($('ybArea')){ybOptions();ybSync(1)}
  if($('kcmap')){kcText();kcLocCard();kcIndCounty();kcPaint()}
  homeInd();
});
document.addEventListener('DOMContentLoaded',function(){mapInit();ybInit();kcInit();tabsInit();navInit();homeInd();});
