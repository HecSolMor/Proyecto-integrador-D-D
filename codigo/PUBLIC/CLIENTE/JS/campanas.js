/* =========================================
   MIS CAMPAÑAS del jugador (wireframe 10)
   - Campañas en las que juega, invitaciones pendientes (aceptar / rechazar)
     y campañas de las que ha salido (en gris).
   - "Ver campaña" abre campana.html?id=N (información, partidas y salir).
========================================= */

(function () {
    const lista = document.getElementById("listaCampanas");
    const mensajeVacio = document.getElementById("sinCampanas");

    let filtroActual = "todas";
    let ocultarTerminadas = false;
    let usuario = null;
    let datos = null; // { campaigns, characters, invitations, sessions }

    window.sesionLista
        .then(function (user) {
            usuario = user;
            return leerMocks(["campaigns", "characters", "invitations", "sessions"]);
        })
        .then(function (respuesta) {
            datos = respuesta;
            conectarFiltros();
            mostrarCampanas();
        })
        .catch(function (error) {
            console.error("Error al cargar campañas:", error);
            lista.innerHTML = '<p class="campanas__cargando">No se pudieron cargar las campañas.</p>';
        });

    /* Relación del jugador con la campaña (null si no tiene ninguna) */
    function estadoDe(campana) {
        const idCamp = Number(campana.id_campaign);
        const idUser = Number(usuario.id);
    
        const personaje = miPersonajeEn(datos.characters, idUser, idCamp);
        if (personaje) {
            return { tipo: "juega", personaje: personaje };
        }

        const invitacion = (datos.invitations || []).find(inv =>
            Number(inv.user_id) === idUser && Number(inv.campaign_id) === idCamp
        );
        if (invitacion && invitacion.status === "left") {
            return { tipo: "salio" };
        }

        const haSalido = (datos.characters || []).some(pj =>
            Number(pj.user_id) === idUser &&
            (pj.left_campaigns || []).some(c => c && Number(c.id) === idCamp)
        );
        if (haSalido) {
            return { tipo: "salio" };
        }

        if (invitacion && invitacion.status === "accepted") {
            return { tipo: "aceptada" };
        }
        if (invitacion && invitacion.status === "pending") {
            return { tipo: "pendiente", invitacion: invitacion };
        }
        return null;
    }

    function conectarFiltros() {
        const botones = {
            todas: document.getElementById("filtroTodas"),
            activas: document.getElementById("filtroActivas"),
            terminadas: document.getElementById("filtroTerminadas")
        };

        Object.keys(botones).forEach(filtro => {
            botones[filtro].addEventListener("click", () => {
                filtroActual = filtro;
                Object.values(botones).forEach(b => b.classList.toggle("activo", b === botones[filtro]));
                mostrarCampanas();
            });
        });

        document.getElementById("ocultarTerminadas").addEventListener("change", evento => {
            ocultarTerminadas = evento.target.checked;
            mostrarCampanas();
        });
    }

    function mostrarCampanas() {
        const mias = datos.campaigns
            .map(campana => ({ campana: campana, estado: estadoDe(campana) }))
            .filter(item => item.estado !== null);

        const esTerminada = item => item.campana.status === "finished";
        const activas = mias.filter(item => !esTerminada(item) && item.estado.tipo !== "salio");
        const terminadas = mias.filter(esTerminada);

        document.getElementById("contadorTodas").textContent = mias.length;
        document.getElementById("contadorActivas").textContent = activas.length;
        document.getElementById("contadorTerminadas").textContent = terminadas.length;

        let resultado = mias;
        if (filtroActual === "activas") {
            resultado = activas;
        } else if (filtroActual === "terminadas") {
            resultado = terminadas;
        }
        if (ocultarTerminadas) {
            resultado = resultado.filter(item => !esTerminada(item));
        }

        lista.innerHTML = "";
        mensajeVacio.hidden = resultado.length > 0;
        resultado.forEach(item => lista.appendChild(crearTarjeta(item.campana, item.estado)));
    }

    /* Próxima partida sin jugar de la campaña (o la última jugada si no hay) */
    function textoPartida(campana) {
        const partidas = datos.sessions
            .filter(s => s.campaign_id === campana.id_campaign)
            .sort((a, b) => a.session_date.localeCompare(b.session_date));
        const proxima = partidas.find(s => s.status === "planned");
        if (proxima) {
            return "Próxima partida: " + formatearFecha(proxima.session_date).fecha;
        }
        const ultima = partidas[partidas.length - 1];
        return ultima ? "Última partida: " + formatearFecha(ultima.session_date).fecha : "Sin partidas todavía";
    }

    function crearTarjeta(campana, estado) {
        const terminada = campana.status === "finished";
        const tarjeta = crearEl("article", "campana-card" + (estado.tipo === "salio" ? " campana-card--deshabilitada" : ""));

        const cabecera = crearEl("div", "campana-card__cabecera");
        const titulo = crearEl("div", "campana-card__titulo");
        const h2 = crearEl("h2");
        if (estado.tipo === "juega" || estado.tipo === "aceptada") {
            const enlace = crearEl("a", "", campana.title);
            enlace.href = "campana.html?id=" + campana.id_campaign;
            h2.appendChild(enlace);
        } else {
            h2.textContent = campana.title;
        }

        const TEXTO_ESTADO = { salio: "HAS SALIDO", pendiente: "INVITACIÓN" };
        const etiqueta = crearEl("span",
            "campana-card__estado " + (terminada || estado.tipo === "salio"
                ? "campana-card__estado--terminada"
                : estado.tipo === "pendiente" ? "campana-card__estado--invitacion" : "campana-card__estado--activa"),
            TEXTO_ESTADO[estado.tipo] || (terminada ? "TERMINADA" : "ACTIVA"));
        titulo.append(h2, etiqueta);
        cabecera.appendChild(titulo);

        const contenido = crearEl("div", "campana-card__contenido");
        contenido.appendChild(crearEl("p", "campana-card__dato",
            campana.system + " · " + campana.theme + " · DM: " + campana.dm_name));

        const TEXTO_PERSONAJE = {
            juega: estado.personaje ? "Juegas con " + estado.personaje.name : "",
            aceptada: "Aún no has elegido personaje",
            pendiente: campana.dm_name + " te invita a unirte a la campaña",
            salio: "Has salido de esta campaña"
        };
        contenido.appendChild(crearEl("p", "campana-card__dato", TEXTO_PERSONAJE[estado.tipo]));
        contenido.appendChild(crearEl("p", "campana-card__dato", textoPartida(campana)));

        const acciones = crearEl("div", "campana-card__acciones");
        if (estado.tipo === "juega" || estado.tipo === "aceptada") {
            const ver = crearEl("a", "btn btn--gold btn--sm", "Ver campaña");
            ver.href = "campana.html?id=" + campana.id_campaign;
            acciones.appendChild(ver);
        } else if (estado.tipo === "pendiente") {
            const aceptar = crearEl("button", "btn btn--gold btn--sm", "Aceptar");
            aceptar.type = "button";
            aceptar.addEventListener("click", () => responder(estado.invitacion, "accepted"));
            const rechazar = crearEl("button", "btn btn--linea btn--sm", "Rechazar");
            rechazar.type = "button";
            rechazar.addEventListener("click", () => responder(estado.invitacion, "rejected"));
            acciones.append(aceptar, rechazar);
        }
        contenido.appendChild(acciones);

        tarjeta.append(cabecera, contenido);
        return tarjeta;
    }

    /* Aceptar: la campaña se queda en la lista. Rechazar: desaparece. */
    function responder(invitacion, estado) {
        showJSON({ invitation_id: invitacion.id_invitation, status: estado });

        invitacion.status = estado;
        invitacion.responded_at = new Date().toISOString().slice(0, 19).replace("T", " ");
        guardarMock("invitations", datos.invitations);
        actualizarAvisos();
        mostrarCampanas();
    }
})();
