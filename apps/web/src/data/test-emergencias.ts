// Test de emergencias (doctor, 18 dic 2026): «¿Sabrías qué hacer en una emergencia?». Textos del archivo Test_emergencias.html.
// 10 casos de adultos, 4 opciones y 1 respuesta correcta. Cada acierto suma 1 punto; 5 casos por guía.
// La puerta de entrada de las guías Primeros auxilios para todos y Emergencias médicas. Las respuestas no salen del navegador.

export type Bloque = "primeros-auxilios" | "emergencias";
export const bloques: Record<Bloque, { corto: string; guia: string; titulo: string }> = {
  "primeros-auxilios": { corto: "Primeros auxilios", guia: "guia-primeros-auxilios", titulo: "Primeros auxilios para todos" },
  emergencias: { corto: "Emergencias médicas", guia: "guia-emergencias", titulo: "Emergencias médicas. Cómo reconocerlas y actuar" },
};

export type Caso = { bloque: Bloque; titulo: string; pregunta: string; opciones: [string, string, string, string]; correcta: number; explicacion: string };
export const casos: Caso[] = [
  {
    "bloque": "primeros-auxilios",
    "titulo": "Atragantamiento",
    "pregunta": "Tu hermano se atraganta con un trozo de carne. Te responde entre toses fuertes y sigue tomando aire. ¿Qué haces en ese momento?",
    "opciones": [
      "Darle cinco golpes en la espalda para ayudarle a expulsarlo.",
      "Animarle a seguir tosiendo y quedarme a su lado.",
      "Ofrecerle pequeños sorbos de agua entre las toses.",
      "Empezar con compresiones abdominales antes de que se canse."
    ],
    "correcta": 1,
    "explicacion": "Mientras la tos sea fuerte, anímale a seguir. Si deja de poder toser con fuerza, hablar o respirar, pide que llamen al 112. Si sigue consciente, da hasta cinco golpes entre los omóplatos. Si no funcionan, alterna hasta cinco compresiones abdominales y hasta cinco golpes. Detente si expulsa el objeto. Si pierde la consciencia, inicia la reanimación cardiopulmonar (RCP) y sigue al 112."
  },
  {
    "bloque": "emergencias",
    "titulo": "Dificultad al hablar",
    "pregunta": "A tu madre se le desvía la boca y le cuesta hablar. Cinco minutos después habla y sonríe como siempre. ¿Cuál es el siguiente paso?",
    "opciones": [
      "Pedir una cita preferente para esta tarde.",
      "Tomarle la tensión y llamar al 112 si sale alta.",
      "Vigilarla de cerca y llamar si vuelve a ocurrir.",
      "Llamar al 112 e indicar a qué hora empezó el episodio."
    ],
    "correcta": 3,
    "explicacion": "Puede tratarse de un ictus o de un episodio transitorio. La mejoría no elimina la urgencia. Indica cuándo empezaron los síntomas o cuándo la viste bien por última vez. No le des comida ni bebida."
  },
  {
    "bloque": "primeros-auxilios",
    "titulo": "Quemadura",
    "pregunta": "Te quemas una pequeña zona del antebrazo con agua hirviendo. Llevas dos minutos con el brazo bajo el grifo y ya duele menos. ¿Cómo sigues?",
    "opciones": [
      "Mantengo el agua fresca hasta completar 20 minutos.",
      "Seco la zona y la cubro en cuanto baja el dolor.",
      "Cambio el agua corriente por hielo envuelto en tela.",
      "Aplico crema para quemaduras y enfrío de nuevo si duele."
    ],
    "correcta": 0,
    "explicacion": "Enfría la quemadura cuanto antes, sin hielo ni cremas. Retira lo que apriete cerca de la lesión, salvo lo que esté pegado a la piel. Si es extensa, profunda o afecta a la respiración, llama al 112."
  },
  {
    "bloque": "emergencias",
    "titulo": "Presión en el pecho",
    "pregunta": "Tu pareja nota una presión intensa en el centro del pecho y empieza a sudar en frío. Está en reposo y cree que le ha sentado mal la cena. ¿Qué haces?",
    "opciones": [
      "Espero diez minutos para ver si el reposo le alivia.",
      "Le llevo en coche al hospital más cercano.",
      "Llamo al 112 y le ayudo a descansar en una postura cómoda.",
      "Le tomo la tensión antes de decidir si pido ayuda."
    ],
    "correcta": 2,
    "explicacion": "Podría ser un infarto. Llama al 112 sin esperar a que ceda y permanece a su lado. Si deja de responder, avisa al operador y comprueba la respiración. Si no respira normalmente, inicia la reanimación."
  },
  {
    "bloque": "primeros-auxilios",
    "titulo": "Sangrado abundante",
    "pregunta": "Un compañero se ha cortado el antebrazo. Sangra mucho y no hay ningún objeto clavado. Otra persona está llamando al 112. ¿Qué haces primero?",
    "opciones": [
      "Lavo la herida para localizar el punto exacto del corte.",
      "Elevo el brazo y observo si así disminuye el sangrado.",
      "Rodeo el brazo con un vendaje flojo para cubrir la herida.",
      "Presiono con firmeza sobre la herida con una tela limpia."
    ],
    "correcta": 3,
    "explicacion": "La prioridad es frenar el sangrado. Si tienes guantes a mano, úsalos. Mantén presión directa y continua, sin levantar la tela para mirar. Si el sangrado persiste, comunícalo al 112 y sigue sus instrucciones."
  },
  {
    "bloque": "emergencias",
    "titulo": "Convulsión",
    "pregunta": "Tu padre está en el suelo con su primera convulsión. Ya han avisado al 112. ¿Qué haces mientras siguen las sacudidas?",
    "opciones": [
      "Sujeto sus brazos y piernas para evitar golpes.",
      "Aparto objetos, protejo su cabeza y miro la hora.",
      "Le abro la boca y coloco un pañuelo entre los dientes.",
      "Intento girarlo de lado a la fuerza mientras convulsiona."
    ],
    "correcta": 1,
    "explicacion": "No lo inmovilices ni introduzcas nada en su boca. Cuando cesen las sacudidas, comprueba la respiración. Si sigue inconsciente y respira normalmente, ponlo de lado si no sospechas traumatismo. Si no respira normalmente, inicia la reanimación cardiopulmonar (RCP). Informa al 112 de cuánto duró."
  },
  {
    "bloque": "primeros-auxilios",
    "titulo": "Respiración anormal",
    "pregunta": "Un adulto se desploma y no responde. Estás en un lugar seguro y tienes al 112 en altavoz. Abre la boca y toma aire a boqueadas aisladas, con largas pausas. ¿Qué haces?",
    "opciones": [
      "Lo coloco de lado porque todavía hace algún movimiento respiratorio.",
      "Le busco el pulso en el cuello durante un minuto antes de actuar.",
      "Inicio compresiones en el centro del pecho y sigo al 112.",
      "Espero a que desaparezcan las boqueadas para iniciar la reanimación."
    ],
    "correcta": 2,
    "explicacion": "Las boqueadas aisladas no son respiración normal. Actúa como ante una parada cardiaca. Comprime fuerte y rápido, de 100 a 120 veces por minuto, unos 5 a 6 cm en un adulto. Deja que el pecho se eleve entre compresiones. Si no sabes dar ventilaciones, sigue con las compresiones."
  },
  {
    "bloque": "emergencias",
    "titulo": "Reacción alérgica",
    "pregunta": "Una amiga ha usado su autoinyector de adrenalina por una reacción alérgica grave. El 112 está en línea. Han pasado cinco minutos, sigue con dificultad para respirar y lleva un segundo autoinyector. ¿Qué procede?",
    "opciones": [
      "Usar ya la segunda dosis e informar al 112.",
      "Esperar otros diez minutos antes de repetir la dosis.",
      "Reservar la segunda dosis por si pierde el conocimiento.",
      "Esperar a la ambulancia porque ya recibió una dosis."
    ],
    "correcta": 0,
    "explicacion": "Si persisten los síntomas graves a los cinco minutos, está indicada una segunda dosis de adrenalina con el autoinyector, en la cara externa del muslo, preferiblemente en la otra pierna. Sigue las instrucciones del 112. Evita que se levante o camine."
  },
  {
    "bloque": "primeros-auxilios",
    "titulo": "Desfibrilador",
    "pregunta": "Durante una reanimación, el desfibrilador automático (DEA) anuncia «descarga no indicada». La persona sigue sin responder y no respira normalmente. ¿Qué hacéis?",
    "opciones": [
      "Esperamos sin tocarla hasta que el DEA vuelva a analizar.",
      "La ponemos de lado porque el corazón ya ha recuperado el ritmo.",
      "Retiramos los parches para comprobar si reacciona al contacto.",
      "Reanudamos las compresiones de inmediato con los parches puestos."
    ],
    "correcta": 3,
    "explicacion": "El DEA indica que en ese momento no corresponde una descarga. Eso no confirma que el corazón se haya recuperado. Reanudad las compresiones enseguida y seguid las instrucciones del equipo y del 112. Nadie debe tocar a la persona durante el análisis o la descarga."
  },
  {
    "bloque": "emergencias",
    "titulo": "Falta de aire",
    "pregunta": "A un familiar le cuesta tanto respirar que apenas puede decir dos palabras seguidas. Está consciente. ¿Qué haces primero?",
    "opciones": [
      "Busco el pulsioxímetro para comprobar el oxígeno antes de llamar.",
      "Llamo al 112 y le ayudo a encontrar la postura en la que respire mejor.",
      "Pido una consulta urgente telefónica en el centro de salud.",
      "Le siento junto a una ventana y espero unos minutos para valorar si mejora."
    ],
    "correcta": 1,
    "explicacion": "No poder hablar por falta de aire es una señal de alarma. No hace falta esperar una cifra del pulsioxímetro. Quédate a su lado, vigila si responde y si respira normalmente y comunica cualquier cambio al 112."
  }
];

/** Un solo mensaje según el total de aciertos (cortes 4/5, 7/8 y 9/10). */
export const mensajes: { hasta: number; rango: string; titulo: string; texto: string }[] = [
  {
    "hasta": 4,
    "rango": "0–4",
    "titulo": "Hay situaciones para las que conviene prepararse mejor.",
    "texto": "Elige uno de los casos que has fallado y repasa qué harías primero. Después, intenta explicárselo a alguien de casa."
  },
  {
    "hasta": 7,
    "rango": "5–7",
    "titulo": "Tienes una buena base. Repasa los detalles que se te han escapado.",
    "texto": "Vuelve a los casos que has fallado. ¿Qué señal te habría hecho actuar antes o cambiar el orden de tus pasos?"
  },
  {
    "hasta": 9,
    "rango": "8–9",
    "titulo": "Tienes buenos conocimientos. Ahora toca consolidarlos.",
    "texto": "Imagina que la persona que necesita ayuda es alguien de tu familia. Sin mirar las opciones, ¿sabrías explicar en voz alta qué harías primero?"
  },
  {
    "hasta": 10,
    "rango": "10",
    "titulo": "Has acertado las diez. ¿Sabrías hacerlo en la vida real?",
    "texto": "Prueba a explicar cómo usarías un desfibrilador sin ver las opciones. Las guías incluirán demostraciones en vídeo y fichas paso a paso para repasar en familia. Para practicar las maniobras, busca formación con supervisión."
  }
];
export const mensaje = (total: number) => mensajes.find((m) => total <= m.hasta)!;
