/* Test «¿Qué marca encaja en tu tienda?» de la portada (sección #test-marca).
   Preguntas, puntuaciones y desempates: tal cual el test original de MCarmen. No cambiarlos sin que ella lo pida.
   Regla de MCarmen (17/12/2026): si en las respuestas sale el descanso, Essenzia Dormire se recomienda siempre.
   Tapizados Mayor solo se representa en Ourense y Pontevedra: se pregunta la provincia antes y en A Coruña y Lugo no sale.
   Pestañas "Solo descanso" y "Solo tapicería": van directas a sus fabricantes (tapicería pregunta antes la provincia).
   La pantalla de inicio está en index.html (mcsTest); aquí van las preguntas y el resultado. En /gl/ sale en gallego. */
(function(){
  "use strict";
  var GL = /^\/gl(\/|$)/.test(location.pathname);

  var BRANDS = {
    treku:   { name:"Treku", origin:"Zarautz · Diseño contemporáneo en chapa natural",
               why:"Es diseño contemporáneo en chapa natural para salón y dormitorio: la pieza que eleva el escaparate y que un cliente que busca diseño reconoce al momento." },
    baix:    { name:"Baixmoduls", origin:"Barcelona · Salón, dormitorio y armarios modulares",
               why:"Su sistema modular de salón, dormitorio y armarios se adapta a casi cualquier medida y presupuesto medio-alto, así que resuelve muchos proyectos sin complicarte la exposición." },
    tobisa:  { name:"Tobisa", origin:"La Sénia · Salón, dormitorio y vestidor a medida",
               why:"Trabaja salón, dormitorio y vestidor a medida: ideal cuando tu cliente pide soluciones ajustadas a su casa y tú vendes por proyecto, no solo lo que se ve en tienda." },
    essenzia:{ name:"Essenzia Dormire", origin:"Murcia · Descanso premium",
               why:"Es descanso premium: si quieres que tu zona de descanso se perciba como una apuesta de calidad y no como un rincón más, esta es la marca que lo sostiene." },
    sweet:   { name:"SweetBedding", origin:"Fabricación suiza · Látex natural, somieres y almohadas",
               why:"Colchones de látex natural de fabricación suiza, con somieres y almohadas: un argumento de materiales naturales y diferenciación clara frente a la oferta habitual de descanso." },
    mayor:   { name:"Tapizados Mayor", origin:"Yecla · Sofás relax, deslizantes y sofá cama",
               why:"Sofás relax, deslizantes y sofá cama de inspiración italiana: confort que se demuestra sentándose, que es justo como se vende un sofá en tienda." },
    king:    { name:"KingSofá", origin:"Yecla · Sofá contemporáneo",
               why:"Sofá contemporáneo con presencia: renueva tu zona de tapicería con un diseño actual que entra por los ojos y encaja en salones de hoy." }
  };

  var QUESTIONS = [
    {
      id:"tienda",
      title:"¿Qué tipo de tienda tienes?",
      sub:"Elige la opción que más se parezca a tu negocio hoy.",
      options:[
        { label:"Tienda de muebles generalista", desc:"Salón, dormitorio, descanso… un poco de todo para el hogar.",
          chip:"Tienda generalista", scores:{baix:2,tobisa:2,treku:1,king:1,mayor:1} },
        { label:"Estudio de interiorismo", desc:"Trabajo por proyectos y prescribo para clientes finales.",
          chip:"Estudio de interiorismo", scores:{treku:3,tobisa:2,baix:2} },
        { label:"Especialista en descanso", desc:"Colchones y descanso son el centro de mi tienda.",
          chip:"Especialista en descanso", scores:{essenzia:3,sweet:3} },
        { label:"Especialista en sofás", desc:"La tapicería y el sofá mandan en mi exposición.",
          chip:"Especialista en sofás", scores:{mayor:3,king:3} }
      ]
    },
    {
      id:"cliente",
      title:"¿Cómo es tu cliente habitual?",
      sub:"Piensa en quien más entra por tu puerta, no en el cliente ideal.",
      options:[
        { label:"Busca diseño y paga por él", desc:"Ticket alto, valora la estética y los materiales nobles.",
          chip:"Cliente de diseño, ticket alto", scores:{treku:3,essenzia:2,sweet:2} },
        { label:"Calidad a precio medio-alto", desc:"Quiere que dure y se vea bien, sin irse al lujo.",
          chip:"Calidad medio-alta", scores:{baix:2,tobisa:2,king:2,essenzia:1} },
        { label:"Práctico y funcional", desc:"Mide, compara y busca que todo encaje en su casa.",
          chip:"Cliente práctico", scores:{baix:3,tobisa:2,mayor:1} },
        { label:"Confort para la familia", desc:"Sofá grande, relax y descanso para el día a día.",
          chip:"Confort familiar", scores:{mayor:3,king:2,sweet:1} }
      ]
    },
    {
      id:"espacio",
      title:"¿Cuánto espacio de exposición puedes dedicarle?",
      sub:"Sé realista: la recomendación cambia según lo que puedas enseñar.",
      options:[
        { label:"Ambientes completos", desc:"Puedo montar un salón o un dormitorio entero.",
          chip:"Ambientes completos", scores:{treku:2,baix:2,tobisa:1} },
        { label:"Una pared o una composición", desc:"Un frente de salón, un armario o una cama bien puesta.",
          chip:"Una composición", scores:{baix:2,king:2,mayor:1,essenzia:1} },
        { label:"Un rincón pequeño", desc:"Una pieza protagonista y catálogos para el resto.",
          chip:"Rincón pequeño", scores:{king:2,mayor:2,sweet:1} },
        { label:"Casi sin exposición", desc:"Vendo por proyecto, muestras y catálogo.",
          chip:"Venta por proyecto", scores:{tobisa:3,treku:2,baix:1} }
      ]
    },
    {
      id:"reforzar",
      title:"¿Qué quieres reforzar o diferenciar?",
      sub:"La última: dónde notas que tu oferta se queda corta.",
      options:[
        { label:"El salón", desc:"Mueble de salón con más diseño y personalidad.",
          chip:"Reforzar el salón", scores:{treku:3,baix:2} },
        { label:"Dormitorio y armarios a medida", desc:"Vestidores y soluciones que se ajusten al centímetro.",
          chip:"Dormitorio a medida", scores:{tobisa:3,baix:2,treku:1} },
        { label:"El descanso", desc:"Colchones y descanso con un argumento más fuerte.",
          chip:"Reforzar el descanso", scores:{essenzia:3,sweet:3} },
        { label:"Los sofás", desc:"Tapicería que se venda sentándose en ella.",
          chip:"Reforzar los sofás", scores:{mayor:3,king:3} }
      ]
    }
  ];

  // Textos en gallego, en el mismo orden que QUESTIONS.
  if (GL) {
    var bg = {
      treku:["Zarautz · Deseño contemporáneo en chapa natural","É deseño contemporáneo en chapa natural para salón e dormitorio: a peza que eleva o escaparate e que un cliente que busca deseño recoñece ao momento."],
      baix:["Barcelona · Salón, dormitorio e armarios modulares","O seu sistema modular de salón, dormitorio e armarios adáptase a case calquera medida e orzamento medio-alto, así que resolve moitos proxectos sen complicarche a exposición."],
      tobisa:["La Sénia · Salón, dormitorio e vestidor a medida","Traballa salón, dormitorio e vestidor a medida: ideal cando o teu cliente pide solucións axustadas á súa casa e ti vendes por proxecto, non só o que se ve na tenda."],
      essenzia:["Murcia · Descanso premium","É descanso premium: se queres que a túa zona de descanso se perciba como unha aposta de calidade e non como un recuncho máis, esta é a marca que o sostén."],
      sweet:["Fabricación suíza · Látex natural, somieres e almofadas","Colchóns de látex natural de fabricación suíza, con somieres e almofadas: un argumento de materiais naturais e diferenciación clara fronte á oferta habitual de descanso."],
      mayor:["Yecla · Sofás relax, deslizantes e sofá cama","Sofás relax, deslizantes e sofá cama de inspiración italiana: confort que se demostra sentando, que é xusto como se vende un sofá na tenda."],
      king:["Yecla · Sofá contemporáneo","Sofá contemporáneo con presenza: renova a túa zona de tapicería cun deseño actual que entra polos ollos e encaixa en salóns de hoxe."]
    };
    Object.keys(bg).forEach(function(k){ BRANDS[k].origin = bg[k][0]; BRANDS[k].why = bg[k][1]; });
    var qg = [
      ["Que tipo de tenda tes?","Elixe a opción que máis se pareza ao teu negocio hoxe.",[
        ["Tenda de mobles xeralista","Salón, dormitorio, descanso… un pouco de todo para o fogar.","Tenda xeralista"],
        ["Estudo de interiorismo","Traballo por proxectos e prescribo para clientes finais.","Estudo de interiorismo"],
        ["Especialista en descanso","Colchóns e descanso son o centro da miña tenda.","Especialista en descanso"],
        ["Especialista en sofás","A tapicería e o sofá mandan na miña exposición.","Especialista en sofás"]]],
      ["Como é o teu cliente habitual?","Pensa en quen máis entra pola túa porta, non no cliente ideal.",[
        ["Busca deseño e paga por el","Tícket alto, valora a estética e os materiais nobres.","Cliente de deseño, tícket alto"],
        ["Calidade a prezo medio-alto","Quere que dure e se vexa ben, sen irse ao luxo.","Calidade medio-alta"],
        ["Práctico e funcional","Mide, compara e busca que todo encaixe na súa casa.","Cliente práctico"],
        ["Confort para a familia","Sofá grande, relax e descanso para o día a día.","Confort familiar"]]],
      ["Canto espazo de exposición podes dedicarlle?","Sé realista: a recomendación cambia segundo o que poidas ensinar.",[
        ["Ambientes completos","Podo montar un salón ou un dormitorio enteiro.","Ambientes completos"],
        ["Unha parede ou unha composición","Unha fronte de salón, un armario ou unha cama ben posta.","Unha composición"],
        ["Un recuncho pequeno","Unha peza protagonista e catálogos para o resto.","Recuncho pequeno"],
        ["Case sen exposición","Vendo por proxecto, mostras e catálogo.","Venda por proxecto"]]],
      ["Que queres reforzar ou diferenciar?","A última: onde notas que a túa oferta queda curta.",[
        ["O salón","Moble de salón con máis deseño e personalidade.","Reforzar o salón"],
        ["Dormitorio e armarios a medida","Vestidores e solucións que se axusten ao centímetro.","Dormitorio a medida"],
        ["O descanso","Colchóns e descanso cun argumento máis forte.","Reforzar o descanso"],
        ["Os sofás","Tapicería que se venda sentando nela.","Reforzar os sofás"]]]
    ];
    QUESTIONS.forEach(function(q, i){
      q.title = qg[i][0]; q.sub = qg[i][1];
      q.options.forEach(function(o, j){ o.label = qg[i][2][j][0]; o.desc = qg[i][2][j][1]; o.chip = qg[i][2][j][2]; });
    });
  }
  var T = GL ? {
    step:["Pregunta "," de "], bar:"Progreso do test", back:"Atrás", kicker:"A túa recomendación", main:"Marca principal", alt:"E como alternativa",
    by:"Segundo as túas respostas", cta:"Pedir tarifa por WhatsApp", again:"Repetir o test",
    note:"A mensaxe xa leva a marca recomendada e as túas respostas, así respóndoche co que precisas sen dar voltas. Se o prefires, escríbeme a ",
    why:["Segundo as túas respostas —"," e ","— é a que mellor encaixa contigo. "], cmp:" Tena en conta se queres comparar antes de decidir: ensínoche as dúas e elixes con calma.",
    plus:"E para o descanso, tamén", plusMsg:"Tamén para descanso: ",
    see:"Ver ", cat:"Ver catálogos", and:" e ", ask:"Pedir información por WhatsApp",
    rest:["Se só buscas descanso, estas son as miñas dúas marcas","Colchóns, somieres e almofadas. Ensínoche as dúas e elixes a que mellor encaixa coa túa tenda.","Ola MCarmen, veño da túa web. Na miña tenda busco só descanso. Pódesme enviar información e tarifas de "],
    sofa:["Se só buscas tapicería, estas son as miñas dúas marcas","Sofás relax, sofás cama e sofá contemporáneo. Ensínoche as dúas e elixes a que mellor encaixa coa túa tenda.","Ola MCarmen, veño da túa web. Na miña tenda busco só tapicería. Pódesme enviar información e tarifas de "],
    prov:["Antes de empezar","En que provincia está a túa tenda?","Así recoméndoche só marcas que podo ofrecerche na túa zona."], provMsg:"Provincia: ", change:"Cambiar provincia",
    sofa1:["Se só buscas tapicería, esta é a miña marca na túa zona","Sofá contemporáneo. Ensínocho e ves como encaixa na túa tenda."],
    msg:["Ola MCarmen, fixen o test da túa web.","Marca recomendada: ","alternativa: ","A miña tenda: ","O meu cliente: ","Espazo de exposición: ","Quero reforzar: ","Pódesme enviar a tarifa de "]
  } : {
    step:["Pregunta "," de "], bar:"Progreso del test", back:"Atrás", kicker:"Tu recomendación", main:"Marca principal", alt:"Y como alternativa",
    by:"Según tus respuestas", cta:"Pedir tarifa por WhatsApp", again:"Repetir el test",
    note:"El mensaje ya lleva la marca recomendada y tus respuestas, así te respondo con lo que necesitas sin dar vueltas. Si prefieres, escríbeme a ",
    why:["Según tus respuestas —"," y ","— es la que mejor encaja contigo. "], cmp:" Tenla en cuenta si quieres comparar antes de decidir: te enseño las dos y eliges con calma.",
    plus:"Y para el descanso, también", plusMsg:"También para descanso: ",
    see:"Ver ", cat:"Ver catálogos", and:" y ", ask:"Pedir información por WhatsApp",
    rest:["Si solo buscas descanso, estas son mis dos marcas","Colchones, somieres y almohadas. Te enseño las dos y eliges la que mejor encaja con tu tienda.","Hola MCarmen, vengo de tu web. En mi tienda busco solo descanso. ¿Me puedes enviar información y tarifas de "],
    sofa:["Si solo buscas tapicería, estas son mis dos marcas","Sofás relax, sofás cama y sofá contemporáneo. Te enseño las dos y eliges la que mejor encaja con tu tienda.","Hola MCarmen, vengo de tu web. En mi tienda busco solo tapicería. ¿Me puedes enviar información y tarifas de "],
    prov:["Antes de empezar","¿En qué provincia está tu tienda?","Así te recomiendo solo marcas que puedo ofrecerte en tu zona."], provMsg:"Provincia: ", change:"Cambiar provincia",
    sofa1:["Si solo buscas tapicería, esta es mi marca en tu zona","Sofá contemporáneo. Te lo enseño y ves cómo encaja en tu tienda."],
    msg:["Hola MCarmen, he hecho el test de tu web.","Marca recomendada: ","alternativa: ","Mi tienda: ","Mi cliente: ","Espacio de exposición: ","Quiero reforzar: ","¿Me puedes enviar la tarifa de "]
  };

  var answers = [];   // índice elegido por pregunta
  var current = 0;
  var PROV = ["A Coruña", "Lugo", "Ourense", "Pontevedra"];
  var MAYOR_EN = ["Ourense", "Pontevedra"];
  var prov = "";        // provincia de la tienda
  var provNext = "";    // qué se abre tras elegirla: "quiz" o "sofa"
  function available(k){ return k !== "mayor" || MAYOR_EN.indexOf(prov) > -1; }
  var timer = 0;
  var busy = false;   // evita que un doble toque se salte una pregunta
  var $ = function(id){ return document.getElementById(id); };

  function computeRanking(){
    var total = {}, lastQ = {}, firstQ = {};
    Object.keys(BRANDS).forEach(function(k){ total[k] = 0; lastQ[k] = 0; firstQ[k] = 0; });
    QUESTIONS.forEach(function(q, qi){
      var opt = q.options[answers[qi]];
      Object.keys(opt.scores).forEach(function(k){
        total[k] += opt.scores[k];
        if (qi === QUESTIONS.length - 1) lastQ[k] += opt.scores[k];
        if (qi === 0) firstQ[k] += opt.scores[k];
      });
    });
    return Object.keys(BRANDS).sort(function(a, b){
      if (total[b] !== total[a]) return total[b] - total[a];
      if (lastQ[b] !== lastQ[a]) return lastQ[b] - lastQ[a];
      return firstQ[b] - firstQ[a];
    });
  }

  // Marca principal, alternativa y, si sale el descanso y no está ya, Essenzia Dormire como tercera.
  function recommend(){
    var r = computeRanking().filter(available).slice(0, 2);
    var descanso = answers[0] === 2 || answers[3] === 2 || r.indexOf("sweet") > -1;
    if (descanso && r.indexOf("essenzia") < 0) r.push("essenzia");
    return r;
  }

  function chosen(qi){ return QUESTIONS[qi].options[answers[qi]]; }
  function lowerFirst(s){ return s.charAt(0).toLowerCase() + s.slice(1); }

  // Tras cambiar de pantalla: si el principio del test quedó fuera de la vista, se sube hasta él.
  function enter(focusId){
    var p = $("mt-panel"), f = $(focusId);
    p.classList.remove("mt-fade"); void p.offsetWidth; p.classList.add("mt-fade");
    if (f) f.focus({ preventScroll: true });
    var top = p.getBoundingClientRect().top, cab = document.querySelector("header");
    var min = (cab ? cab.offsetHeight : 72) + 8;
    if (top < min || top > innerHeight * 0.5) window.scrollTo({ top: scrollY + top - min - 8, behavior: "smooth" });
  }

  // En móvil, los botones flotantes se apartan mientras taparían el test.
  var io = null;
  function watch(){
    if (io || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(function(es){
      document.documentElement.classList.toggle("mt-on", es[es.length - 1].isIntersecting);
    }, { rootMargin: "-72px 0px -" + Math.max(0, innerHeight - 240) + "px 0px" });
    io.observe($("mt-panel"));
  }

  function renderProv(next){
    watch(); busy = false; provNext = next;
    if (intro === null) intro = $("mt-body").innerHTML;
    $("mt-body").innerHTML = '<div class="mt-row"><span class="mt-step">' + T.prov[0] + '</span></div>' +
      '<h3 class="mt-q" id="mt-q" tabindex="-1">' + T.prov[1] + '</h3><p class="mt-sub">' + T.prov[2] + '</p><div class="mt-opts mt-prov">' +
      PROV.map(function(p){ return '<button type="button" class="mt-opt' + (p === prov ? ' is-on' : '') + '" data-prov="' + p + '"><span class="mt-ot">' + p + '</span></button>'; }).join("") + '</div>';
    enter("mt-q");
  }
  function chooseProv(b){
    if (busy) return;
    busy = true; prov = b.getAttribute("data-prov");
    [].forEach.call(b.parentElement.children, function(x){ x.classList.toggle("is-on", x === b); });
    timer = setTimeout(function(){ if (provNext === "sofa") openTab("sofa"); else renderQuestion(); }, 260);
  }

  function renderQuestion(){
    watch();
    var q = QUESTIONS[current], n = QUESTIONS.length;
    busy = false;
    $("mt-body").innerHTML =
      '<div class="mt-row"><span class="mt-step">' + T.step[0] + (current + 1) + T.step[1] + n + '</span>' +
      '<button type="button" class="mt-back" data-mt="back"><span aria-hidden="true">←</span> ' + T.back + '</button></div>' +
      '<div class="mt-bar" role="progressbar" aria-label="' + T.bar + '" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + current + '"><div id="mt-fill" style="width:' + (current / n * 100) + '%"></div></div>' +
      '<h3 class="mt-q" id="mt-q" tabindex="-1">' + q.title + '</h3><p class="mt-sub">' + q.sub + '</p><div class="mt-opts">' +
      q.options.map(function(o, i){
        return '<button type="button" class="mt-opt' + (answers[current] === i ? ' is-on' : '') + '" data-mt="' + i + '"><span class="mt-ot">' + o.label + '</span><span class="mt-od">' + o.desc + '</span></button>';
      }).join("") + '</div>';
    enter("mt-q");
  }

  function choose(i, btn){
    if (busy) return;
    busy = true;
    answers[current] = i;
    [].forEach.call(btn.parentElement.children, function(b){ b.classList.toggle("is-on", b === btn); });
    $("mt-fill").style.width = ((current + 1) / QUESTIONS.length * 100) + "%";
    timer = setTimeout(function(){
      if (current < QUESTIONS.length - 1) { current++; renderQuestion(); } else showResult();
    }, 260);
  }

  function showResult(){
    busy = false;
    var r = recommend(), main = BRANDS[r[0]], alt = BRANDS[r[1]], plus = r[2] && BRANDS[r[2]], m = T.msg, mail = ["mcsrepresentaciones", "gmail.com"].join("@");
    var why = T.why[0] + lowerFirst(chosen(0).chip) + ", " + lowerFirst(chosen(1).chip) + T.why[1] + lowerFirst(chosen(2).chip) + T.why[2] + main.why;
    var msg =
      m[0] + "\n" +
      m[1] + main.name + " (" + m[2] + alt.name + ").\n" +
      (plus ? T.plusMsg + plus.name + ".\n" : "") +
      T.provMsg + prov + ".\n" +
      m[3] + chosen(0).label + ".\n" +
      m[4] + chosen(1).label + ".\n" +
      m[5] + chosen(2).label + ".\n" +
      m[6] + chosen(3).label + ".\n" +
      m[7] + main.name + "?";
    $("mt-body").innerHTML =
      '<div class="mt-res"><p class="mt-kick">' + T.kicker + ' · ' + T.main + '</p><h3 class="mt-brand" id="mt-r" tabindex="-1">' + main.name + '</h3>' +
      '<p class="mt-orig">' + main.origin + '</p><p class="mt-why">' + why + '</p></div>' +
      '<div class="mt-alt"><p class="mt-kick">' + T.alt + '</p><h4 class="mt-brand2">' + alt.name + '</h4><p class="mt-orig">' + alt.origin + '</p><p class="mt-why">' + alt.why + T.cmp + '</p></div>' +
      (plus ? '<div class="mt-alt mt-plus"><p class="mt-kick">' + T.plus + '</p><h4 class="mt-brand2">' + plus.name + '</h4><p class="mt-orig">' + plus.origin + '</p><p class="mt-why">' + plus.why + '</p></div>' : '') +
      '<p class="mt-by">' + T.by + '</p><ul class="mt-chips">' + QUESTIONS.map(function(q, i){ return '<li>' + chosen(i).chip + '</li>'; }).join("") + '</ul>' +
      '<div class="mt-cta"><a class="mt-btn mt-gold" id="mt-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/34619620363?text=' + encodeURIComponent(msg) + '">' + WA + T.cta + '</a>' +
      '<button type="button" class="mt-btn mt-line" data-mt="start">' + T.again + '</button></div>' +
      '<p class="mt-note">' + T.note + '<a href="mailto:' + mail + '">' + mail + '</a>.</p>';
    enter("mt-r");
  }

  // Pestañas: test completo, solo descanso, solo tapicería.
  var LINKS = {
    essenzia:["essenzia-dormire-galicia.html","essenzia"], sweet:["sweetbedding-galicia.html","sweetbedding"],
    mayor:["tapizados-mayor-galicia.html","mayor"], king:["kingsofa-galicia.html","kingsofa"]
  };
  var intro = null;
  function openTab(name){
    clearTimeout(timer); busy = false; watch();
    if (intro === null) intro = $("mt-body").innerHTML;
    [].forEach.call(document.querySelectorAll("#mt-panel .mt-tab"), function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-tab") === name)); });
    if (name === "test") { answers = []; current = 0; $("mt-body").innerHTML = intro; return enter(""); }
    if (name === "sofa" && !prov) return renderProv("sofa");
    var x = T[name], keys = name === "rest" ? ["essenzia", "sweet"] : ["mayor", "king"].filter(available), one = keys.length === 1;
    var ask = x[2] + keys.map(function(k){ return BRANDS[k].name; }).join(T.and) + "?" + (name === "sofa" ? " " + T.provMsg + prov + "." : "");
    if (one) x = T.sofa1;
    $("mt-body").innerHTML =
      '<h3 class="mt-q" id="mt-q" tabindex="-1">' + x[0] + '</h3><p class="mt-sub">' + x[1] + (name === "sofa" ? ' <button type="button" class="mt-change" data-mt="prov">' + prov + ' · ' + T.change + '</button>' : '') + '</p><div class="mt-two' + (one ? ' mt-one' : '') + '">' +
      keys.map(function(k){
        var b = BRANDS[k], l = LINKS[k];
        return '<div class="mt-alt"><h4 class="mt-brand2">' + b.name + '</h4><p class="mt-orig">' + b.origin + '</p><p class="mt-why">' + b.why + '</p>' +
          '<p class="mt-links"><a href="' + (GL ? "/gl/" : "/") + l[0] + '">' + T.see + b.name + '</a><a href="#marca-' + l[1] + '">' + T.cat + '</a></p></div>';
      }).join("") + '</div><div class="mt-cta"><a class="mt-btn mt-gold" id="mt-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/34619620363?text=' +
      encodeURIComponent(ask) + '">' + WA + T.ask + '</a></div>';
    enter("mt-q");
  }
  var WA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.13a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.25 8.24Zm4.52-6.16c-.25-.13-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.13-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.6.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.28Z"/></svg>';

  document.addEventListener("click", function(e){
    var tab = e.target.closest && e.target.closest("#mt-panel [data-tab]");
    if (tab) return openTab(tab.getAttribute("data-tab"));
    var pv = e.target.closest && e.target.closest("#mt-panel [data-prov]");
    if (pv) return chooseProv(pv);
    var b = e.target.closest && e.target.closest("#mt-panel [data-mt]");
    if (!b) return;
    var a = b.getAttribute("data-mt");
    if (a === "start") { answers = []; current = 0; renderProv("quiz"); }
    else if (a === "prov") renderProv("sofa");
    else if (a === "back") { if (!busy) { if (current > 0) { current--; renderQuestion(); } else renderProv("quiz"); } }
    else choose(Number(a), b);
  });
})();
