(function () {
    var NOMBRE_ROL = { dm: "Dungeon Master", player: "Jugador" };
    var LEAD = {
        dm: "Dirige tus campañas sin papeleo.",
        player: "Tu ficha y tus partidas, siempre a mano."
    };

    window.sesionLista.then(function (user) {
        // Quita los bloques de los demás roles (no basta con ocultarlos con CSS)
        document.querySelectorAll("[data-role]").forEach(function (bloque) {
            if (bloque.tagName !== "BODY" && bloque.dataset.role !== user.role) {
                bloque.remove();
            }
        });

        document.getElementById("panel-nombre").textContent = user.name;
        document.getElementById("panel-rol").textContent = NOMBRE_ROL[user.role];
        document.getElementById("panel-lead").textContent = LEAD[user.role];
    });
})();
